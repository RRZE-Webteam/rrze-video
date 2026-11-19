import { ContextEvent } from '@videojs/element/context';
import { extensionContext, type TimeRangeLike } from '@videojs/html';
import type { HlsJsVideoElement } from '@videojs/html/media/hlsjs-video';
import type { PlayerConfig, PlayerTime } from './types';

export type PlayerMedia = HTMLMediaElement | HlsJsVideoElement;

/** Limit a time to the playable interval. */
const clamp = (time: number, start: number, end: number): number =>
  Math.max(start, Math.min(time, end));

/** Project native buffered/seekable ranges into the clip's coordinate system. */
function clipRanges(source: TimeRangeLike | undefined, start: number, end: number): TimeRangeLike {
  const ranges: [number, number][] = [];
  for (let i = 0; source && i < source.length; i++) {
    const from = Math.max(start, source.start(i));
    const to = Math.min(end, source.end(i));
    if (to > from) {
      ranges.push([from - start, to - start]);
    }
  }
  return {
    length: ranges.length,
    start: (index) => ranges[index][0],
    end: (index) => ranges[index][1],
  };
}

/** Own clip playback and translate the Video.js controls' time to the original media time. */
export class ClipTimeline {
  private timer?: number;
  private release?: () => void;
  private finished = false;
  private resume?: { time: number; playing: boolean };
  private readonly listeners = new AbortController();

  /** Connect one media instance. Source time stays available directly on the media and in editor events. */
  constructor(
    private readonly media: PlayerMedia,
    private readonly host: HTMLElement,
    private config: PlayerConfig,
  ) {
    const { signal } = this.listeners;
    const self = this;
    // Video.js applies extension overrides to its store only. Subtitles still use native source time.
    const projection = {
      /** Position shown by the skin, measured from the clip start. */
      get currentTime() { return clamp(media.currentTime, self.start, self.end) - self.start; },
      /** Convert a slider or keyboard seek back to native source time. */
      set currentTime(value: number) { media.currentTime = clamp(self.start + value, self.start, self.end); },
      /** Length of the visible selection. */
      get duration() { return self.end - self.start; },
      /** Buffered portion visible inside this clip. */
      get buffered() { return clipRanges(media.buffered, self.start, self.end); },
      /** Seekable portion visible inside this clip. */
      get seekable() { return clipRanges(media.seekable, self.start, self.end); },
      /** Let the skin render its replay state at a logical clip end. */
      get ended() { return self.finished || media.ended; },
    };
    const extension = {
      /** Use unmodified media properties for full-length playback. */
      get mediaOverride() { return self.clipped ? projection : null; },
    };
    media.dispatchEvent(new ContextEvent(extensionContext, media, ({ registerExtension }) => {
      this.release = registerExtension(extension);
    }));
    media.addEventListener('loadedmetadata', this.onMetadata, { signal });
    media.addEventListener('play', this.onPlay, { signal });
    media.addEventListener('ended', this.onEnd, { signal });
    for (const event of ['timeupdate', 'seeked', 'playing', 'pause', 'ratechange', 'durationchange']) {
      media.addEventListener(event, this.sync, { signal });
    }
    media.addEventListener('seeking', this.onSeek, { signal });
    this.update(config);
  }

  /** Full media duration. Zero means the metadata is still loading. */
  get duration(): number {
    return Number.isFinite(this.media.duration) ? this.media.duration : 0;
  }

  /** Effective source start, ignoring an invalid interval or start beyond the media duration. */
  get start(): number {
    const value = Math.max(0, this.config.clipStart || 0);
    const end = this.config.clipEnd || this.duration;
    return (end > 0 && value >= end) || (this.duration > 0 && value >= this.duration) ? 0 : value;
  }

  /** Effective source end, bounded by known media duration. */
  get end(): number {
    const value = this.config.clipEnd || 0;
    const requested = value > Math.max(0, this.config.clipStart || 0) ? value : 0;
    return Math.max(this.start, requested && this.duration ? Math.min(requested, this.duration) : requested || this.duration);
  }

  /** Whether clip times must project the native timeline onto the visible time slider. */
  get clipped(): boolean {
    return this.start > 0 || this.end > 0 && this.end < this.duration;
  }

  /** Apply a changed loop flag or clip bounds without reloading the media. */
  update(config: PlayerConfig): void {
    const boundsChanged = config.clipStart !== this.config.clipStart || config.clipEnd !== this.config.clipEnd;
    this.config = config;
    if (boundsChanged) {
      this.finished = false;
      if (this.media.readyState >= 1 && (this.media.currentTime < this.start || this.media.currentTime >= this.end)) {
        this.media.currentTime = this.start;
      }
      // Notify the store even when the native source and its duration stayed the same.
      this.media.dispatchEvent(new Event('durationchange'));
      this.media.dispatchEvent(new Event('progress'));
    }
    this.sync();
  }

  /** Keep playback position and intent across one or more successive MP4 quality switches. */
  preservePosition(): void {
    this.resume ??= { time: this.media.currentTime, playing: !this.media.paused };
  }

  /** Restore the selected source position once seeking is possible. */
  private onMetadata = (): void => {
    const time = this.resume?.time ?? (this.config.start || this.start);
    const shouldPlay = this.resume?.playing;
    this.resume = undefined;
    this.finished = false;
    const target = clamp(time, this.start, this.end || Infinity);
    if (this.media.currentTime !== target) {
      this.media.currentTime = target;
    }
    if (shouldPlay) {
      this.play();
    }
    this.sync();
  };

  /** Start fresh after finishing a non-looping clip. */
  private onPlay = (): void => {
    if (this.clipped && (this.finished || this.media.currentTime < this.start || this.media.currentTime >= this.end)) {
      this.finished = false;
      this.media.currentTime = this.start;
    }
    this.sync();
  };

  /** Keep external seeks and keyboard jumps inside the selected clip. */
  private onSeek = (): void => {
    if (this.media.readyState < 1 || !this.clipped) {
      return;
    }
    const value = clamp(this.media.currentTime, this.start, this.end);
    if (value < this.end) {
      this.finished = false;
    }
    if (value !== this.media.currentTime) {
      this.media.currentTime = value;
    }
  };

  /** Handle a clip boundary that coincides with the native end of media. */
  private onEnd = (): void => {
    if (this.clipped && this.config.loop) {
      this.media.currentTime = this.start;
      this.play();
    }
    this.sync();
  };

  /** Resume only when previously requested, allowing native autoplay policy to reject playback. */
  private play(): void {
    void this.media.play().catch(() => this.sync());
  }

  /** Enforce the clip end and publish the source-relative position for chapter editing. */
  private sync = (): void => {
    window.clearTimeout(this.timer);
    const { media } = this;
    // Once metadata arrives a requested end may cover the full file. Native looping handles that case.
    media.toggleAttribute('loop', Boolean(this.config.loop) && !this.clipped);
    if (this.clipped && !media.paused && !media.seeking && this.duration > 0) {
      const remaining = this.end - media.currentTime;
      if (remaining <= 0) {
        if (this.config.loop) {
          media.currentTime = this.start;
        } else {
          this.finished = true;
          media.pause();
          if (media.currentTime !== this.end) {
            media.currentTime = this.end;
          }
        }
      } else if (media.playbackRate > 0) {
        this.timer = window.setTimeout(this.sync, Math.max(20, Math.min(remaining * 1000 / media.playbackRate, 30000)));
      }
    }
    this.host.dispatchEvent(new CustomEvent<PlayerTime>('rrze-video-time', {
      bubbles: true,
      detail: { currentTime: media.currentTime, duration: this.duration, clipStart: this.start, clipEnd: this.end },
    }));
  };

  /** Release the Video.js extension, native listeners and pending clip timer. */
  destroy(): void {
    this.listeners.abort();
    window.clearTimeout(this.timer);
    this.release?.();
  }
}
