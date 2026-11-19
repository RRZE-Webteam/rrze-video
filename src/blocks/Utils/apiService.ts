import apiFetch from "@wordpress/api-fetch";
import type { ApiResponse } from "./types";

/**
 * Resolve the public preview through the same provider endpoints used by the library.
 *
 * @param url    Direct source URL, preferred over a library selection.
 * @param id     Library post ID, preferred over a random category.
 * @param rand   Category slug for a random library entry.
 * @param signal Cancels the request when the user changes sources.
 * @returns Provider metadata and the public FAU player configuration, when available.
 */
export function sendUrlToApi(url: string, id: string, rand: string, signal: AbortSignal): Promise<ApiResponse> {
  const library = id ? { id } : { rand };
  return apiFetch<ApiResponse>({
    path: url ? "/rrze-video/v1/process-url" : "/rrze-video/v1/process-id",
    method: "POST",
    data: url ? { url } : library,
    signal,
  });
}
