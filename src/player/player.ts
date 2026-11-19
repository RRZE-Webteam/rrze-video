import type { TextTrackHandle } from '@videojs/html';
import type { AudioPlayerElement } from '@videojs/html/audio';
import type { VideoPlayerElement } from '@videojs/html/video';
import '@videojs/html/audio/player';
import '@videojs/html/audio/skin';
import '@videojs/html/video/player';
import '@videojs/html/video/skin';
import '@videojs/html/i18n';
import { isHls } from './config';
import { ClipTimeline, type PlayerMedia } from './timeline';
import type { PlayerConfig } from './types';

/** Localized controls supplied by the registered WordPress script. */
interface PlayerLabels {
  audio: string;
  video: string;
  chapters: string;
}

/** Render the real plugin media inside the Video.js skin, with clip-aware controls. */
export class FauPlayer {
  private readonly wrapper = document.createElement('media-i18n');
  private readonly player: VideoPlayerElement | AudioPlayerElement;
  private readonly media: PlayerMedia;
  private readonly timeline: ClipTimeline;
  private readonly skin: HTMLElement;
  private readonly fallback: ChildNode[];
  private readonly portalLink?: HTMLParagraphElement;
  private readonly listeners = new AbortController();
  private chapterTrack?: TextTrackHandle;
  private chapterSignature?: string;
  private selectedSource = 0;

  /** Mount a fully loaded video/audio adapter in the current document's custom element registry. */
  constructor(private readonly host: HTMLElement, private config: PlayerConfig, private readonly labels: PlayerLabels) {
    const doc = host.ownerDocument;
    const audio = config.viewType === 'audio';
    this.player = audio ? doc.createElement('audio-player') : doc.createElement('video-player');
    this.skin = doc.createElement(audio ? 'audio-skin' : 'video-skin');
    this.media = isHls(config.sources[0]) ? doc.createElement('hlsjs-video') : doc.createElement(audio ? 'audio' : 'video');
    this.media.setAttribute('preload', 'metadata');
    this.media.setAttribute('playsinline', '');
    // Cross-origin text tracks require CORS. Plain audio also works with media hosts that do not expose CORS.
    if (!audio || config.tracks?.length) {
      this.media.setAttribute('crossorigin', 'anonymous');
    }
    for (const track of config.tracks ?? []) {
      const node = doc.createElement('track');
      node.kind = 'subtitles';
      node.src = track.src;
      node.srclang = track.language;
      node.label = track.label;
      node.default = Boolean(track.default);
      this.media.append(node);
    }
    this.skin.append(this.media);
    this.player.append(this.skin);
    this.wrapper.append(this.player);
    this.fallback = Array.from(host.childNodes);
    if (host.querySelector(':scope > a[href]')) {
      // Keep the server-authorized portal destination and its translated label. The editor supplies no link.
      this.portalLink = doc.createElement('p');
      this.portalLink.hidden = true;
      this.portalLink.append(...this.fallback);
    }
    host.replaceChildren(this.wrapper);
    if (this.portalLink) {
      host.append(this.portalLink);
      this.media.addEventListener('canplay', this.hidePortalLink, { signal: this.listeners.signal });
    }
    this.timeline = new ClipTimeline(this.media, host, config);
    this.media.addEventListener('error', this.onMediaError, { signal: this.listeners.signal });
    this.media.addEventListener('durationchange', this.updateChapters, { signal: this.listeners.signal });
    this.setSource(0);
    this.update(config);
  }

  /** Try each available MP4 once on failure, then expose the original PHP portal link. */
  private onMediaError = (): void => {
    if (!this.media.error || this.media.error.code === 1) {
      return;
    }
    const next = this.selectedSource + 1;
    if (this.media instanceof HTMLMediaElement && next < this.config.sources.length && !isHls(this.config.sources[next])) {
      this.timeline.preservePosition();
      this.setSource(next);
      return;
    }
    if (this.portalLink) {
      this.portalLink.hidden = false;
    }
  };

  /** Hide the fallback again once the same player successfully recovers or loads another quality. */
  private hidePortalLink = (): void => {
    if (this.portalLink) {
      this.portalLink.hidden = true;
    }
  };

  /** Change the current file. The HLS adapter recognizes signed playlist URLs via the explicit MIME type. */
  private setSource(index: number): void {
    const source = this.config.sources[index];
    if (!source) {
      return;
    }
    this.selectedSource = index;
    if ('source' in this.media) {
      this.media.source = { src: source.src, type: 'application/vnd.apple.mpegurl' };
    } else {
      this.media.src = source.src;
    }
  }

  /** Update editable properties in place, including cue-only changes from the block inspector. */
  update(config: PlayerConfig): void {
    this.config = config;
    this.player.setAttribute('content-title', config.title);
    this.player.setAttribute('poster', config.poster || '');
    this.media.setAttribute('aria-label', config.title || (config.viewType === 'audio' ? this.labels.audio : this.labels.video));
    this.skin.style.aspectRatio = config.viewType === 'video' ? config.aspectRatio || '16/9' : '';
    this.host.classList.toggle('rrze-player-portrait', config.viewType === 'video' && config.aspectRatio === '9/16');
    this.timeline.update(config);
    this.updateChapters();
  }

  /** Supply clip-relative cues for the packaged skin's segmented timeline and chapter titles. */
  private updateChapters = (): void => {
    const { start, end } = this.timeline;
    const { config } = this;
    const signature = JSON.stringify([start, end, config.chapters]);
    if (this.chapterSignature === signature) {
      return;
    }
    this.chapterSignature = signature;
    this.chapterTrack?.remove();
    this.chapterTrack = undefined;
    const cues = (config.chapters ?? []).map((chapter) => ({
      ...chapter,
      startTime: Math.max(chapter.startTime, start) - start,
      endTime: Math.min(chapter.endTime, end || Infinity) - start,
    })).filter((chapter) => chapter.endTime > chapter.startTime);
    if (cues.length) {
      this.chapterTrack = this.player.store.addTextTrack({ kind: 'chapters', label: this.labels.chapters, cues });
    }
  };

  /** Restore the PHP fallback and release subscriptions when the block unmounts or changes source. */
  destroy(): void {
    this.listeners.abort();
    this.timeline.destroy();
    this.chapterTrack?.remove();
    this.media.pause();
    this.host.replaceChildren(...this.fallback);
    if ('source' in this.media) {
      this.media.source = null;
    } else {
      this.media.removeAttribute('src');
      this.media.load();
    }
    this.host.classList.remove('rrze-player-portrait');
  }
}
