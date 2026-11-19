export interface ChapterMarker {
  id: string;
  startTime: number;
  endTime: number;
  text: string;
}

/** Generate an opaque chapter ID, including for editors running on plain HTTP. */
export function newChapterId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Read chapter data saved by earlier plugin versions without updating the block.
 * Legacy cues may lack IDs. Assign those cues temporary IDs until the next explicit edit.
 *
 * @param serialized Original block attribute in JSON format.
 * @returns Well-formed cues in the original source timebase and order.
 */
export function readChapters(serialized?: string): ChapterMarker[] {
  if (!serialized) {
    return [];
  }
  try {
    const entries: unknown = JSON.parse(serialized);
    if (!Array.isArray(entries)) {
      return [];
    }
    return entries.flatMap((cue) => {
      if (!cue || typeof cue.text !== "string" || !Number.isFinite(cue.startTime) ||
          !Number.isFinite(cue.endTime) || cue.startTime < 0 || cue.endTime <= cue.startTime) {
        return [];
      }
      return [{ ...cue, id: typeof cue.id === "string" && cue.id ? cue.id : newChapterId() }];
    });
  } catch {
    return [];
  }
}
