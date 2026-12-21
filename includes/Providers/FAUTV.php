<?php

namespace RRZE\Video\Providers;

defined('ABSPATH') || exit;

use RRZE\Video\Player\StructuredMeta;
use RRZE\Video\Utils;

/**
 * Functions to handle and generate required FAU TV video embeds and html
 */
class FAUTV
{

    /**
     * Generates HTML for FAU video or audio players based on the provided data.
     *
     * This function dynamically creates the HTML structure for either an audio or video player,
     * depending on the type of media specified in the `$data` array. It handles various media properties
     * including poster images, multiple video quality sources, transcripts, and playback options like looping
     * and clipping (start and end times). Additionally, the function supports advanced accessibility features
     * and media controls, such as closed captions and screen orientation.
     *
     * The function now also includes the following enhancements:
     * 1. Accessibility: Adds `aria-label`, `role`, `tabindex`, and other ARIA attributes for better accessibility.
     * 2. Layout and Orientation: Dynamically determines and applies media player orientation and layout.
     * 3. Multiple Quality Sources: Supports adding multiple video source URLs for different resolutions.
     * 4. Advanced Media Controls: Includes controls for playback, captions, volume, fullscreen, and PiP (Picture-in-Picture).
     *
     * @param array $data Contains information required for generating the HTML, which can include:
     *      - 'video': array {
     *            'type': 'audio'|'video',
     *            'file': string 'URL of the media',
     *            'width': int 'Width of the video',
     *            'height': int 'Height of the video',
     *            'title': string 'Title of the media',
     *            'poster': string 'URL of the poster image',
     *            'alternative_Video_size_large_url': string 'URL of the large video source',
     *            'alternative_Video_size_large_width': int 'Width of the large video source',
     *            'alternative_Video_size_large_height': int 'Height of the large video source',
     *            'alternative_Video_size_small_url': string 'URL of the small video source',
     *            'alternative_Video_size_small_width': int 'Width of the small video source',
     *            'alternative_Video_size_small_height': int 'Height of the small video source',
     *            'transcript': string 'URL of the transcript file',
     *            ... (other video-related keys)
     *        }
     *      - 'loop': bool Whether the media should loop,
     *      - 'clipstart': int Start time for the video clip (in seconds),
     *      - 'clipend': int End time for the video clip (in seconds),
     *      - 'language': string 'Language of the media, e.g., "en-US"',
     *      - 'aspect_ratio': string 'Aspect ratio class for the video, e.g., "ar-16-9"',
     *      ... (other potential keys)
     *
     * @param int|string $id Unique identifier for the media data. Used for creating specific class names and HTML attributes.
     *
     * @return string Returns the generated HTML for the FAU video or audio player.
     */
    public static function generate_fau_html($data, $id)
    {
        $has_clip = ($data['clipstart'] !== 0 || $data['clipend'] !== 0);

        $loop_attr = ($data['loop'] == 1 && !$has_clip) ? 'loop' : '';
        $poster = Utils\Utils::evaluatePoster($data, $id);

        $res = [];

        if (isset($data['video']['type']) && $data['video']['type'] == 'audio' && isset($data['video']['file'])) {
            $res[] = '<audio-player content-title="' . esc_attr($data['video']['title']) .
                '">';
            $res[] = '<audio-skin>';
            $res[] = '<audio src="' . esc_url($data['video']['file']) . '" crossorigin></audio>';
            $res[] = '</audio-skin>';
            $res[] = '</audio-player>';
        } else {
            $res[] = '<div itemscope itemtype="http://schema.org/VideoObject" class="rrze-video rrze-video-container-' . $id . '">';
            $res[] = '<div class="video-meta">';
            $res[] = StructuredMeta::get_html_structuredmeta($data);
            $res[] = '</div>';

            $res[] = '<video-player content-title="' .
                esc_attr($data['video']['title']) . '" poster="' . esc_url($poster) . '">';
            $res[] = '<video-skin class="' .
                esc_attr(Utils\Utils::get_aspectratio_class($data)) . '">';

            // Media element: <rrze-clipped-video> for clips, <video> otherwise
            $media_attrs = 'playsinline crossorigin';
            if ($loop_attr) {
                $media_attrs .= ' loop';
            }

            if ($has_clip) {
                $clip_attrs = '';
                if ($data['clipstart'] !== 0) {
                    $clip_attrs .= ' clip-start="' . (int)$data['clipstart'] . '"';
                }
                if ($data['clipend'] !== 0) {
                    $clip_attrs .= ' clip-end="' . (int)$data['clipend'] . '"';
                }
                $res[] = '<rrze-clipped-video ' . $media_attrs . $clip_attrs . '>';
            } else {
                $res[] = '<video ' . $media_attrs . '>';
            }

            // Primary video source
            $res[] = '<source itemprop="contentUrl" src="' .
                esc_url($data['video']['file']) . '" type="video/mp4">';

            // Additional quality sources
            if (!empty($data['video']['alternative_Video_size_large_url'])) {
                $res[] = '<source itemprop="contentUrl" src="' .
                    esc_url($data['video']['alternative_Video_size_large_url']) . '" type="video/mp4">';
            }
            if (!empty($data['video']['alternative_Video_size_small_url'])) {
                $res[] = '<source itemprop="contentUrl" src="' .
                    esc_url($data['video']['alternative_Video_size_small_url']) . '" type="video/mp4">';
            }

            // Transcript tracks
            if (!empty($data['video']['transcript'])) {
                $res[] = Utils\Utils::get_fauvideo_transcript_tracks($data);
            }

            // Close media element
            if ($has_clip) {
                $res[] = '</rrze-clipped-video>';
            } else {
                $res[] = '</video>';
            }

            $res[] = '</video-skin>';
            $res[] = '</video-player>';
            $res[] = '</div>';
        }

        return implode("\n", $res);
    }


    /**
     * Generates HTML for FAU video or audio players based on the provided data.
         *
         * This function dynamically creates either an audio or video player's HTML.
         * It checks the type of media ('audio' or 'video') from the provided `$data` and structures
         * the HTML accordingly. The function also handles various video properties like poster images,
         * multiple video sources, and transcripts. If the video or audio is not supported by the browser,
         * a fallback message is provided.
         *
         * @param array $data Contains information required for generating the HTML, which can include:
         *      - 'video': {
         *            'type': 'audio'|'video',
         *            'file': 'URL of the media',
         *            'width': 'Width of the video',
         *            'height': 'Height of the video',
         *            'title': 'Title of the media',
         *            ... (other video-related keys)
         *        }
         *      - 'url': 'Direct URL of the video or audio',
         *      - 'inLanguage' or 'language': 'Language of the media, e.g., "en-US"',
         *      ... (other potential keys)
         *
         * @param int|string $id Unique identifier for the media data. Used for creating specific class names and HTML attributes.
         *
         * @return string Returns the generated HTML for the FAU video or audio player.
         */
    public static function generate_fauApi_html($data, $id)
    {
        $poster = Utils\Utils::evaluatePoster($data, $id);
        $aspect_class = Utils\Utils::get_aspectratio_class($data);
        $res = [];

        $res[] = '<div class="rrze-video rrze-video-container-' . $id . '">';
        $res[] = '<video-player content-title="' . esc_attr($data['video']['title']) .
            '" poster="' . esc_url($poster) . '">';
        $res[] = '<video-skin class="' . esc_attr($aspect_class) . '">';
        $res[] = '<hlsjs-video src="' . esc_url($data['url']) . '" crossorigin playsinline>';

        if (!empty($data['vtt'])) {
            $res[] = '<track kind="captions" src="' . esc_url($data['vtt']) . '" srclang="' . esc_attr($data['language']) . '" label="' .
                esc_attr(__('Subtitles', 'rrze-video')) . '" default>';
        }

        $res[] = '</hlsjs-video>';
        $res[] = '</video-skin>';
        $res[] = '</video-player>';
        $res[] = '</div>';

        return implode("\n", $res);
    }
}
