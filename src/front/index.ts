import { __ } from '@wordpress/i18n';
import './styles.scss';
import { isHls, readConfig, upgradeCachedPlayer } from '../player/config';
import type { FauPlayer } from '../player/player';

const selector = '.rrze-video-player[data-rrze-player]';
const cached = '.rrze-video media-player, .rrze-video-container[data-video-id] media-player';
const mounted = new Map<HTMLElement, { identity: string; player?: FauPlayer }>();

/** Apply rendering updates in place and cancel stale asynchronous HLS loads when a source changes. */
async function update(host: HTMLElement): Promise<void> {
  const config = readConfig(host);
  const existing = mounted.get(host);
  if (!config) {
    existing?.player?.destroy();
    mounted.delete(host);
    return;
  }
  const identity = JSON.stringify([config.viewType, config.sources, config.tracks]);
  if (existing?.identity === identity && existing.player) {
    existing.player.update(config);
    return;
  }
  existing?.player?.destroy();
  const state: { identity: string; player?: FauPlayer } = { identity };
  mounted.set(host, state);
  try {
    const [{ FauPlayer: Player }] = await Promise.all([
      import(/* webpackChunkName: "rrze-player" */ '../player/player'),
      isHls(config.sources[0]) ? import(/* webpackChunkName: "rrze-hls" */ '@videojs/html/media/hlsjs-video') : undefined,
    ]);
    if (mounted.get(host) === state && host.isConnected) {
      // WordPress loads translations for the registered front.js entry point.
      state.player = new Player(host, config, {
        audio: __('Audio', 'rrze-video'),
        video: __('Video', 'rrze-video'),
        chapters: __('Chapters', 'rrze-video'),
      });
    }
  } catch (error) {
    if (mounted.get(host) === state) {
      mounted.delete(host);
    }
    console.error('RRZE Video', error);
  }
}

/** Find RRZE players, including PHP-rendered caches from the preceding release. */
function discover(root: Element | Document): void {
  if (root instanceof HTMLElement && root.matches(cached)) {
    upgradeCachedPlayer(root);
  }
  root.querySelectorAll<HTMLElement>(cached).forEach(upgradeCachedPlayer);
  if (root instanceof HTMLElement && root.matches(selector)) {
    void update(root);
  }
  root.querySelectorAll<HTMLElement>(selector).forEach((host) => void update(host));
}

/** Observe Gutenberg mounts and PHP block updates in the document that registered the player components. */
const observer = new MutationObserver((records) => {
  for (const record of records) {
    if (record.type === 'attributes' && record.target instanceof HTMLElement) {
      if (record.attributeName === 'data-rrze-player' && (record.target.matches(selector) || mounted.has(record.target))) {
        void update(record.target);
      } else if (record.attributeName === 'data-chapter-markers') {
        discover(record.target);
      }
    } else {
      record.addedNodes.forEach((node) => {
        if (node instanceof Element) {
          discover(node);
        }
      });
    }
  }
  for (const [host, state] of mounted) {
    if (host.isConnected && host.ownerDocument === document) {
      continue;
    }
    state.player?.destroy();
    mounted.delete(host);
  }
});

observer.observe(document.documentElement, {
  subtree: true, childList: true, attributes: true,
  attributeFilter: ['data-rrze-player', 'data-chapter-markers'],
});
discover(document);
