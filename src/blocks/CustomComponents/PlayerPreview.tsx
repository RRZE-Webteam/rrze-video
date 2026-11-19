import { useEffect, useRef } from "@wordpress/element";
import type { PlayerConfig, PlayerTime } from "../../player/types";

interface PreviewProps {
  config: PlayerConfig;
  onTime: (time: PlayerTime) => void;
}

/**
 * Render the same player host as PHP inside the editor's own document.
 * The player reports absolute source times so editing a clipped video preserves cue positions.
 *
 * @param props Public media configuration and the chapter editor's time listener.
 * @returns The element managed by the shared player runtime.
 */
export default function PlayerPreview({ config, onTime }: PreviewProps) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = host.current;
    if (!element) {
      return;
    }
    /** Deliver only the media-time event dispatched by this preview instance. */
    function handleTime(event: Event) {
      if (event.target === element) {
        onTime((event as CustomEvent<PlayerTime>).detail);
      }
    }
    element.addEventListener("rrze-video-time", handleTime);
    return () => element.removeEventListener("rrze-video-time", handleTime);
  }, [onTime]);
  return <div ref={host} className="rrze-video-player" data-rrze-player={JSON.stringify(config)} />;
}
