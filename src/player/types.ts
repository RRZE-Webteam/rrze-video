/** A media file or HLS playlist returned by the FAU video portal. */
export interface PlayerSource {
  src: string;
  type: string;
  width?: number;
  height?: number;
}

/** An external WebVTT subtitle track. */
export interface PlayerTrack {
  src: string;
  language: string;
  label: string;
  default?: boolean;
}

/** A chapter on the original media timeline, in seconds. */
export interface PlayerChapter {
  id?: string;
  startTime: number;
  endTime: number;
  text: string;
}

/** Configuration shared by the block preview and the PHP renderer. */
export interface PlayerConfig {
  title: string;
  viewType: 'video' | 'audio';
  sources: PlayerSource[];
  poster?: string;
  aspectRatio?: string;
  tracks?: PlayerTrack[];
  chapters?: PlayerChapter[];
  clipStart?: number;
  clipEnd?: number;
  start?: number;
  loop?: boolean;
}

/** Source-relative playback position and effective clip bounds, in seconds. */
export interface PlayerTime {
  currentTime: number;
  duration: number;
  clipStart: number;
  clipEnd: number;
}
