// Video.js 10 Web Components
import '@videojs/html/video/player';
import '@videojs/html/video/skin';
import '@videojs/html/audio/player';
import '@videojs/html/audio/skin';
import '@videojs/html/media/hlsjs-video';

// Custom clip element
import './clipped-video';

// Styles
import '@videojs/html/video/skin.css';
import '@videojs/html/audio/skin.css';
import './styles.scss';

interface ChapterMarker {
  startTime: number;
  endTime: number;
  text: string;
}

interface ChapterMarkerData {
  chapterMarkers?: ChapterMarker[];
}

interface RRZEVideoWindow extends Window {
  rrzeVideoData?: Record<string, ChapterMarkerData>;
}

/**
 * Parse chapter markers from a container's data attribute
 * or the legacy window.rrzeVideoData object.
 */
const parseChapterMarkers = (
  container: HTMLElement | null
): ChapterMarker[] => {
  if (!container) {
    return [];
  }

  const serializedMarkers = container.dataset.chapterMarkers;

  if (serializedMarkers) {
    try {
      const markers = JSON.parse(serializedMarkers);
      return Array.isArray(markers) ? markers : [];
    } catch (error) {
      console.error('Invalid chapter marker data.', error);
      return [];
    }
  }

  // Backward compatibility for cached markup rendered by older plugin versions.
  const videoId = container.dataset.videoId;
  return videoId
    ? (window as RRZEVideoWindow).rrzeVideoData?.[videoId]?.chapterMarkers ?? []
    : [];
};

/**
 * Format seconds as a WebVTT timestamp (HH:MM:SS.mmm).
 */
function formatVTTTime(seconds: number): string {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 1000);
    return (
        String(h).padStart(2, '0') + ':' +
        String(m).padStart(2, '0') + ':' +
        String(s).padStart(2, '0') + '.' +
        String(ms).padStart(3, '0')
    );
}

/**
 * Convert chapter markers to a WebVTT string.
 */
function markersToWebVTT(markers: ChapterMarker[]): string {
    let vtt = 'WEBVTT\n\n';
    for (const marker of markers) {
        vtt +=
            formatVTTTime(marker.startTime) + ' --> ' +
            formatVTTTime(marker.endTime) + '\n' +
            marker.text + '\n\n';
    }
    return vtt;
}

/**
 * Find containers with chapter markers and add them
 * as WebVTT <track> elements to the media element.
 */
const initializeChapterMarkers = () => {
    const containers = document.querySelectorAll<HTMLElement>(
        '.rrze-video-container[data-video-id]'
    );

    containers.forEach(function (container) {
        if (container.dataset.rrzeChaptersInitialized === 'true') {
            return;
        }

        const markers = parseChapterMarkers(container);
        if (markers.length === 0) {
            return;
        }

        const media = container.querySelector('video, rrze-clipped-video');
        if (!media) {
            return;
        }

        container.dataset.rrzeChaptersInitialized = 'true';

        const vtt = markersToWebVTT(markers);
        const blob = new Blob([vtt], { type: 'text/vtt' });
        const url = URL.createObjectURL(blob);

        const track = document.createElement('track');
        track.kind = 'chapters';
        track.default = true;
        track.src = url;

        media.appendChild(track);
    });
};

initializeChapterMarkers();

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeChapterMarkers, {
        once: true,
    });
}

