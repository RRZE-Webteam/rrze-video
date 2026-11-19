import type { PlayerChapter, PlayerConfig, PlayerSource, PlayerTrack } from './types';

/** Return a JSON object without trusting data attributes from older cached pages. */
function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

/** Decode a data attribute without interrupting other players when the markup is incomplete. */
function decode(value?: string): unknown {
  try {
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}

/** Coerce serialized seconds and dimensions to finite nonnegative values. */
function number(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
}

/** Keep only valid, actually available chapter cues without changing their stored timestamps. */
function chapters(value: unknown): PlayerChapter[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((entry) => {
    const { id, startTime, endTime, text } = record(entry);
    if (typeof text !== 'string' || !text.trim() || number(endTime) <= number(startTime)) {
      return [];
    }
    return [{ id: typeof id === 'string' ? id : undefined, text, startTime: number(startTime), endTime: number(endTime) }];
  });
}

/** Retrieve chapter markers from the outer dynamic block, including pre-data-attribute caches. */
function blockChapters(host: HTMLElement): unknown {
  const wrapper = host.closest<HTMLElement>('[data-chapter-markers], .rrze-video-container[data-video-id]');
  if (wrapper?.dataset.chapterMarkers) {
    return decode(wrapper.dataset.chapterMarkers);
  }
  const legacy = (window as Window & { rrzeVideoData?: Record<string, { chapterMarkers?: unknown }> }).rrzeVideoData;
  return wrapper?.dataset.videoId ? legacy?.[wrapper.dataset.videoId]?.chapterMarkers : undefined;
}

/** Decode the version-independent configuration sent by PHP or the Gutenberg preview. */
export function readConfig(host: HTMLElement): PlayerConfig | null {
  const data = record(decode(host.dataset.rrzePlayer));
  const sources: PlayerSource[] = [];
  const tracks: PlayerTrack[] = [];
  for (const source of Array.isArray(data.sources) ? data.sources : []) {
    const { src, type, width, height } = record(source);
    if (typeof src === 'string' && src && !sources.some((item) => item.src === src)) {
      sources.push({ src, type: typeof type === 'string' ? type : '', width: number(width), height: number(height) });
    }
  }
  if (!sources.length) {
    return null;
  }
  for (const track of Array.isArray(data.tracks) ? data.tracks : []) {
    const { src, language, label, default: isDefault } = record(track);
    if (typeof src === 'string' && src && typeof language === 'string' && typeof label === 'string') {
      tracks.push({ src, language, label, default: isDefault === true });
    }
  }
  return {
    title: typeof data.title === 'string' ? data.title : '',
    viewType: data.viewType === 'audio' ? 'audio' : 'video',
    aspectRatio: typeof data.aspectRatio === 'string' && /^\d+(\.\d+)?\s*\/\s*\d+(\.\d+)?$/.test(data.aspectRatio) ? data.aspectRatio : '16/9',
    sources, tracks, poster: typeof data.poster === 'string' ? data.poster : '',
    loop: data.loop === true, clipStart: number(data.clipStart), clipEnd: number(data.clipEnd), start: number(data.start),
    chapters: chapters(data.chapters ?? blockChapters(host)),
  };
}

/** Recognize both typed portal playlists and old untyped m3u8 sources with signed URL parameters. */
export function isHls(source: PlayerSource): boolean {
  return /mpegurl/i.test(source.type) || /\.m3u8(?:[?#]|$)/i.test(source.src);
}

/** Upgrade cached FAU markup only within an RRZE embed, before creating the modern player. */
export function upgradeCachedPlayer(old: HTMLElement): void {
  const sources: PlayerSource[] = Array.from(old.querySelectorAll('source'), (source) => ({
    src: source.src, type: source.type, width: number(source.dataset.width), height: number(source.dataset.height),
  }));
  const src = old.getAttribute('src');
  if (!sources.length && src) {
    sources.push({ src, type: '' });
  }
  if (!sources.length) {
    return;
  }
  const aspectClass = Array.from(old.classList).find((value) => /^ar-/.test(value));
  const aspectRatios: Record<string, string> = {
    'ar-9-16': '9/16', 'ar-4-3': '4/3', 'ar-1-1': '1/1', 'ar-234-1': '2.35/1', 'ar-235-1': '2.35/1', 'ar-240-1': '2.40/1',
  };
  const config: PlayerConfig = {
    title: old.getAttribute('title') || '',
    viewType: old.getAttribute('view-type') === 'audio' ? 'audio' : 'video',
    aspectRatio: aspectRatios[aspectClass ?? ''] || '16/9',
    poster: old.querySelector('media-poster')?.getAttribute('src') || '',
    sources,
    tracks: Array.from(old.querySelectorAll<HTMLTrackElement>('track[src]'), (track) => ({
      src: track.src, language: track.srclang, label: track.label, default: track.default,
    })),
    clipStart: number(old.getAttribute('clip-start-time')), clipEnd: number(old.getAttribute('clip-end-time')),
    loop: old.hasAttribute('loop'),
  };
  const host = old.ownerDocument.createElement('div');
  host.className = 'rrze-video-player';
  host.dataset.rrzePlayer = JSON.stringify(config);
  old.replaceWith(host);
}
