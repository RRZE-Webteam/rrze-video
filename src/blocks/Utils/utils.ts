/**
 * Check whether the shortcode's show attribute enables the requested field.
 *
 * @param text                 Field name, matched case-insensitively.
 * @param commaSeparatedString Saved list of fields.
 * @returns Whether the field is enabled.
 */
export const isTextInString = (text: string, commaSeparatedString = ""): boolean => {
  return commaSeparatedString.toLowerCase().split(",").some((field) => field.trim() === text.toLowerCase());
};

/** Parse a saved or newly entered HTTP media URL without interrupting editing on invalid input. */
function parseMediaUrl(input: string): URL | undefined {
  try {
    const url = new URL(input);
    return ["http:", "https:"].includes(url.protocol) ? url : undefined;
  } catch {
    return undefined;
  }
}

/** Determine whether WordPress can request the public FAU metadata for this source. */
export function isFauVideoUrl(input: string): boolean {
  const host = parseMediaUrl(input)?.hostname.replace(/^www\./, "");
  return host === "video.uni-erlangen.de" || host === "video.fau.de" || host === "fau.tv";
}

/** Identify YouTube sources that require the full page preview. */
export function isYouTubeUrl(input: string): boolean {
  const host = parseMediaUrl(input)?.hostname.replace(/^www\./, "");
  return host === "youtube.com" || host === "youtu.be";
}

/** Derive the same saved attributes when entering a URL in the placeholder or inspector. */
export function getSourceAttributes(input: string) {
  const url = parseMediaUrl(input);
  if (!url) {
    return undefined;
  }
  url.searchParams.delete("si");
  const host = url.hostname.replace(/^www\./, "");
  let provider = "fauvideo";
  let portrait = false;
  if (isYouTubeUrl(input)) {
    provider = "youtube";
    portrait = url.pathname.startsWith("/shorts/");
    let videoId;
    if (portrait) {
      videoId = url.pathname.split("/")[2];
    } else if (url.pathname === "/watch") {
      videoId = url.searchParams.get("v");
    }
    if (videoId) {
      url.pathname = "/embed/" + encodeURIComponent(videoId);
      url.searchParams.delete("v");
    }
  } else if (host === "vimeo.com" || host === "player.vimeo.com") {
    provider = "vimeo";
  } else if (host === "ardmediathek.de" || host === "ard.de") {
    provider = "ard";
  } else if (host === "br.de") {
    provider = "br";
  }
  return { url: url.href, provider, aspectratio: portrait ? "9/16" : "16/9", orientation: portrait ? "vertical" : "landscape" };
}
