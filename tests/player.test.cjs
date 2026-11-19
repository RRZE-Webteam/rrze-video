/**
 * Run after npm ci and npm run build with: node --test tests/player.test.cjs
 * Requires FFmpeg and Playwright Chromium (npx playwright install chromium).
 * Set RRZE_TEST_BROWSER_CHANNEL=chrome to use an installed Google Chrome.
 */
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { chromium } = require('playwright');

/** Generate a seekable 24-second video and remove its temporary directory. */
function fixtureVideo() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'rrze-video-test-'));
  const file = path.join(directory, 'fixture.webm');
  try {
    execFileSync('ffmpeg', [
      '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=navy:s=80x48:r=5',
      '-t', '24', '-c:v', 'libvpx', file,
    ]);
    return 'data:video/webm;base64,' + fs.readFileSync(file).toString('base64');
  } finally {
    fs.rmSync(directory, { recursive: true });
  }
}

/** Serve the actual webpack output and a synthetic WordPress player host inside the browser. */
async function openFixture(page) {
  const config = {
    title: 'Clip', viewType: 'video', clipStart: 10, clipEnd: 20,
    sources: [{ src: fixtureVideo(), type: 'video/webm' }],
    chapters: [{ startTime: 14, endTime: 16, text: 'First chapter' }],
  };
  const build = path.resolve(__dirname, '../build');
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><link rel="stylesheet" href="/front.css">
    <main style="width:600px"><div id="clip" class="rrze-video-player"></div></main>
    <script>window.wp = { i18n: { __: text => text } };
    document.querySelector('#clip').dataset.rrzePlayer = ${JSON.stringify(JSON.stringify(config))};
    document.addEventListener('rrze-video-time', event => { window.sourceTime = event.detail; });</script>
    <script src="/front.js"></script></html>`;
  await page.route('http://localhost/**', (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname === '/') {
      return route.fulfill({ contentType: 'text/html', body: html });
    }
    return route.fulfill({ path: path.join(build, path.basename(pathname)) });
  });
  await page.goto('http://localhost/');
}

/** Verify the packaged skin, original chapter timestamps, end stop, replay and loop. */
test('the shared player keeps a 10–20 second clip and its chapters in sync', { timeout: 45000 }, async () => {
  const browser = await chromium.launch({ channel: process.env.RRZE_TEST_BROWSER_CHANNEL });
  try {
    const page = await browser.newPage();
    await openFixture(page);
    await page.waitForFunction(() => window.sourceTime?.currentTime === 10 && window.sourceTime.duration === 24);
    const player = page.locator('video-player');
    assert.equal(await page.locator('#clip select').count(), 0);
    assert.deepEqual(await player.evaluate(({ store }) => ({
      duration: store.duration,
      chapters: store.chaptersCues.map(({ startTime, endTime }) => [startTime, endTime]),
    })), { duration: 10, chapters: [[4, 6]] });
    await player.evaluate(({ store }) => store.seek(4));
    await page.waitForFunction(() => window.sourceTime.currentTime === 14);

    const play = player.locator('media-play-button').last();
    await play.press('Enter');
    await player.evaluate(({ store }) => store.seek(9.6));
    await page.waitForFunction(() => document.querySelector('video-player').store.ended);
    assert.deepEqual(await player.evaluate(({ store }) => [store.paused, store.currentTime]), [true, 10]);

    await play.press('Enter');
    await page.waitForFunction(() => !document.querySelector('video').paused && window.sourceTime.currentTime < 11);
    await page.locator('#clip').evaluate((host) => {
      const config = JSON.parse(host.dataset.rrzePlayer);
      host.dataset.rrzePlayer = JSON.stringify({ ...config, loop: true });
    });
    await player.evaluate(({ store }) => store.seek(9.6));
    await page.waitForFunction(() => {
      const video = document.querySelector('video');
      return !video.paused && video.currentTime >= 10 && video.currentTime < 11;
    });
  } finally {
    await browser.close();
  }
});
