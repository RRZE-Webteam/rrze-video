<?php

namespace RRZE\Video\Providers;

defined('ABSPATH') || exit;

use RRZE\Video\Player\StructuredMeta;
use RRZE\Video\Utils\Utils;

/** Builds the FAU media configuration shared by WordPress and the editor preview. */
class FAUTV
{
    /**
     * Describe the playable sources and subtitles from an oEmbed record.
     *
     * @param array $video Sanitized video-portal metadata.
     * @return array Player configuration before per-embed overrides.
     */
    public static function playerConfig(array $video): array
    {
        $viewType = ($video['type'] ?? '') === 'audio' ? 'audio' : 'video';
        $files = [['', $video['file'] ?? '']];
        if ($viewType === 'video') {
            foreach (['large', 'medium', 'small'] as $size) {
                $prefix = 'alternative_Video_size_' . $size;
                $files[] = [$prefix . '_', $video[$prefix . '_url'] ?? ''];
            }
        }

        $sources = [];
        foreach ($files as [$prefix, $url]) {
            $url = esc_url_raw($url, ['http', 'https']);
            if ($url === '' || isset($sources[$url])) {
                continue;
            }
            $path = (string) wp_parse_url($url, PHP_URL_PATH);
            $type = wp_check_filetype($path)['type'];
            if (strtolower(pathinfo($path, PATHINFO_EXTENSION)) === 'm3u8') {
                $type = 'application/vnd.apple.mpegurl';
            }
            $source = ['src' => $url, 'type' => $type ?: ($viewType === 'audio' ? 'audio/mpeg' : 'video/mp4')];
            foreach (['width', 'height'] as $dimension) {
                $value = (int) ($video[$prefix . $dimension] ?? 0);
                if ($value > 0) {
                    $source[$dimension] = $value;
                }
            }
            $sources[$url] = $source;
        }

        $poster = !empty($video['preview_image']) ? $video['preview_image'] : ($video['thumbnail_url'] ?? '');
        return [
            'title' => (string) ($video['title'] ?? ''),
            'viewType' => $viewType,
            'sources' => array_values($sources),
            'poster' => esc_url_raw($poster, ['http', 'https']),
            'tracks' => Utils::getSubtitleTracks($video),
        ];
    }

    /**
     * Render public FAU audio or video using the current shortcode, widget or block settings.
     *
     * @param array      $data Validated embed options and public oEmbed metadata.
     * @param int|string $id   Unique render ID.
     * @return string Accessible player markup.
     */
    public static function generate_fau_html($data, $id)
    {
        return self::renderPlayer(self::playerConfig($data['video']), $data, $id);
    }

    /**
     * Render a stream returned by the video portal for an authorized viewer.
     *
     * @param array      $data Authorized API response and embed options.
     * @param int|string $id   Unique render ID.
     * @return string Accessible player markup.
     */
    public static function generate_fauApi_html($data, $id)
    {
        $config = self::playerConfig($data['video']);
        $config['sources'] = [[
            'src' => esc_url_raw($data['streamUrl'] ?? $data['url'], ['http', 'https']),
            'type' => 'application/vnd.apple.mpegurl',
        ]];
        if (!empty($data['vtt'])) {
            $url = esc_url_raw($data['vtt'], ['http', 'https']);
            if ($url !== '') {
                $config['tracks'][] = [
                    'src' => $url,
                    'language' => !empty($data['language']) ? (string) $data['language'] : 'und',
                    'label' => __('Subtitles', 'rrze-video'),
                    'default' => true,
                ];
            }
        }
        $data['url'] = 'https://www.fau.tv/clip/id/' . absint($data['secureclipid']);
        return self::renderPlayer($config, $data, $id);
    }

    /**
     * Serialize settings on the individual player and provide a portal link during loading.
     *
     * @param array      $config Media configuration with playable sources.
     * @param array      $data   Embed options and source metadata.
     * @param int|string $id     Unique render ID.
     * @return string Player container and optional structured metadata.
     */
    private static function renderPlayer(array $config, array $data, $id): string
    {
        if (!empty($data['poster'])) {
            $config['poster'] = esc_url_raw($data['poster'], ['http', 'https']);
        }
        $config['aspectRatio'] = $data['aspectratio'] ?? '16/9';
        $config['clipStart'] = max(0, (int) ($data['clipstart'] ?? 0));
        $config['clipEnd'] = max(0, (int) ($data['clipend'] ?? 0));
        $config['start'] = max(0, (int) ($data['start'] ?? 0));
        $config['loop'] = !empty($data['loop']);

        $link = sprintf(
            '<a href="%s">%s</a>',
            esc_url($data['url'] ?? ''),
            esc_html__('Watch the video on the video portal', 'rrze-video')
        );
        $json = wp_json_encode($config, JSON_HEX_AMP | JSON_HEX_QUOT | JSON_HEX_TAG | JSON_HEX_APOS);
        if (empty($config['sources'][0]['src']) || $json === false) {
            return $link;
        }

        $player = sprintf('<div class="rrze-video-player" data-rrze-player="%s">%s</div>', esc_attr($json), $link);
        if ($config['viewType'] === 'audio') {
            return $player;
        }
        $data['poster'] = $config['poster'];
        $metadata = StructuredMeta::get_html_structuredmeta($data);
        if (empty($data['secureclipid'])) {
            foreach ($config['sources'] as $source) {
                $metadata .= sprintf('<link itemprop="contentUrl" href="%s">', esc_url($source['src']));
            }
        }
        return sprintf(
            '<div class="rrze-video rrze-video-container-%s" itemscope itemtype="https://schema.org/VideoObject"><div class="video-meta">%s</div>%s</div>',
            esc_attr($id),
            $metadata,
            $player
        );
    }
}
