<?php

use RRZE\Video\Providers\FAUTV;
use RRZE\Video\UI\Gutenberg;
use RRZE\Video\UI\RESTAPI;
use RRZE\Video\UI\Widget;
use RRZE\Video\Utils\Utils;
use RRZE\Video\Utils\FSD_Data_Encryption;

/** End-to-end renderer contracts for FAU entries, tracks and video-library visibility. */
class TestPlayer extends WP_UnitTestCase
{
    private const VIDEO_URL = 'https://www.fau.tv/clip/id/654321';

    /**
     * Return the per-instance configuration from real server-rendered HTML.
     *
     * @param string $html WordPress renderer output.
     * @return array Decoded player data.
     */
    private function configFrom(string $html): array
    {
        $tags = new WP_HTML_Tag_Processor($html);
        $this->assertTrue($tags->next_tag(['class_name' => 'rrze-video-player']));
        $config = json_decode($tags->get_attribute('data-rrze-player'), true);
        $this->assertIsArray($config);
        return $config;
    }

    /** A German or English track alone is selectable and the first available track is the default. */
    public function test_single_language_subtitles(): void
    {
        foreach (['en', 'de'] as $language) {
            $url = 'https://example.org/' . $language . '.vtt?lang=' . $language;
            $tracks = Utils::getSubtitleTracks(['transcript_' . $language => $url]);
            $this->assertCount(1, $tracks);
            $this->assertSame($language, $tracks[0]['language']);
            $this->assertSame($url, $tracks[0]['src']);
            $this->assertTrue($tracks[0]['default']);
        }
    }

    /** A primary VTT file listed twice produces one track, and non-VTT files are skipped. */
    public function test_transcript_deduplication(): void
    {
        $tracks = Utils::getSubtitleTracks([
            'inLanguage' => 'de-DE',
            'transcript' => 'https://example.org/de.vtt',
            'transcript_de' => 'https://example.org/de.vtt',
            'transcript_en' => 'https://example.org/en.vtt',
        ]);
        $this->assertSame(['de', 'en'], array_column($tracks, 'language'));
        $this->assertSame([true, false], array_column($tracks, 'default'));
        $unnamed = Utils::getSubtitleTracks([
            'transcript' => 'https://example.org/de.vtt',
            'transcript_de' => 'https://example.org/de.vtt',
        ]);
        $this->assertSame(['de'], array_column($unnamed, 'language'));
        $this->assertSame([], Utils::getSubtitleTracks(['transcript' => 'https://example.org/file.txt']));
    }

    /** Check a stored block and its editor REST response against the same FAU metadata. */
    public function test_block_and_preview_sources(): void
    {
        $video = [
            'title' => 'Ein "Zitat" & zwei Spuren',
            'type' => 'video',
            'provider_name' => 'FAU',
            'file' => 'https://example.org/primary.mp4?a=1&b=2',
            'width' => 1280,
            'height' => 720,
            'preview_image' => '',
            'thumbnail_url' => 'https://example.org/cover.jpg',
            'alternative_Video_size_small_url' => 'https://example.org/small.mp4',
            'alternative_Video_size_small_height' => 360,
            'transcript_de' => 'https://example.org/de.vtt',
        ];
        set_transient('rrze_video_fau_' . md5(self::VIDEO_URL), $video, 60);

        $html = Gutenberg::rrze_video_render_block([
            'url' => self::VIDEO_URL, 'clipstart' => 10, 'clipend' => 20, 'loop' => true,
            'chapterMarkers' => '[{"id":"ch1","text":"Ein Kapitel","startTime":12,"endTime":14}]',
        ]);
        $config = $this->configFrom($html);
        $this->assertSame($video['title'], $config['title']);
        $this->assertSame($video['file'], $config['sources'][0]['src']);
        $this->assertSame($video['thumbnail_url'], $config['poster']);
        $this->assertSame(360, $config['sources'][1]['height']);
        $this->assertSame('de', $config['tracks'][0]['language']);
        $this->assertTrue($config['loop']);
        $this->assertSame(10, $config['clipStart']);
        $this->assertSame(20, $config['clipEnd']);

        $tags = new WP_HTML_Tag_Processor($html);
        $this->assertTrue($tags->next_tag(['class_name' => 'rrze-video-container']));
        $this->assertSame('ch1', json_decode($tags->get_attribute('data-chapter-markers'), true)[0]['id']);

        $request = new WP_REST_Request('POST');
        $request->set_param('url', self::VIDEO_URL);
        $preview = (new RESTAPI())->process_url_callback($request)->get_data();
        $this->assertSame($config['sources'], $preview['player']['sources']);
        $this->assertSame($config['tracks'], $preview['player']['tracks']);
    }

    /** The widget and both published shortcode aliases use the same FAU player configuration. */
    public function test_legacy_entry_points(): void
    {
        set_transient('rrze_video_fau_' . md5(self::VIDEO_URL), [
            'type' => 'video', 'file' => 'https://example.org/video.mp4', 'title' => 'An example',
        ], 60);
        $config = $this->configFrom(do_shortcode('[fauvideo url="' . self::VIDEO_URL . '"]'));
        $this->assertSame($config, $this->configFrom(do_shortcode('[rrzevideo url="' . self::VIDEO_URL . '"]')));

        ob_start();
        (new Widget())->widget(['before_widget' => '', 'after_widget' => ''], ['url' => self::VIDEO_URL]);
        $this->assertSame($config, $this->configFrom(ob_get_clean()));
    }

    /** A protected shortcode without a site key renders an access notice and no playable source. */
    public function test_protected_embed_requires_key(): void
    {
        delete_option('rrze_video_api_key');
        $html = do_shortcode('[fauvideo secureclipid="12"]');
        $this->assertStringContainsString('alert-danger', $html);
        $this->assertStringNotContainsString('data-rrze-player', $html);
    }

    /** A successful portal response is required before protected playback data is rendered. */
    public function test_protected_embed_requires_portal_authorization(): void
    {
        $previousAddress = $_SERVER['REMOTE_ADDR'] ?? null;
        $_SERVER['REMOTE_ADDR'] = '127.0.0.1';
        $status = 403;
        $stream = 'https://example.org/protected-stream';
        update_option('rrze_video_api_key', (new FSD_Data_Encryption())->encrypt('test-only'));
        /**
         * Model the portal response without using a production key or making a network request.
         *
         * @return array WordPress HTTP response fixture.
         */
        $portalResponse = static function () use (&$status, $stream): array {
            return [
                'response' => ['code' => $status],
                'body' => wp_json_encode(['data' => ['files' => ['video' => $stream]]]),
            ];
        };
        add_filter('pre_http_request', $portalResponse);
        try {
            $args = '[fauvideo secureclipid="12" show="link"]';
            $denied = do_shortcode($args);
            $this->assertStringContainsString('https://www.fau.tv/clip/id/12', $denied);
            $this->assertStringNotContainsString('data-rrze-player', $denied);
            $status = 200;
            $allowed = do_shortcode($args);
            $config = $this->configFrom($allowed);
            $this->assertSame($stream, $config['sources'][0]['src']);
            $this->assertSame([], $config['tracks']);
            $this->assertStringNotContainsString('href="' . $stream, $allowed);
        } finally {
            remove_filter('pre_http_request', $portalResponse);
            if ($previousAddress === null) {
                unset($_SERVER['REMOTE_ADDR']);
            } else {
                $_SERVER['REMOTE_ADDR'] = $previousAddress;
            }
        }
    }

    /** Check the loop option for audio and the authorized HLS type even for extensionless streams. */
    public function test_audio_loop_and_protected_hls(): void
    {
        $data = ['loop' => true, 'url' => self::VIDEO_URL, 'video' => [
            'type' => 'audio', 'title' => 'Audio', 'file' => 'https://example.org/audio.mp3',
        ]];
        $audio = $this->configFrom(FAUTV::generate_fau_html($data, 1));
        $this->assertSame('audio', $audio['viewType']);
        $this->assertTrue($audio['loop']);

        $data = ['secureclipid' => 12, 'video' => ['title' => 'HLS'], 'url' => 'https://example.org/stream',
            'vtt' => 'https://example.org/track', 'language' => 'de'];
        $stream = $this->configFrom(FAUTV::generate_fauApi_html($data, 2));
        $this->assertSame('application/vnd.apple.mpegurl', $stream['sources'][0]['type']);
        $this->assertSame('https://example.org/track', $stream['tracks'][0]['src']);
    }

    /** A local library entry is eligible by ID or random category only after publication. */
    public function test_library_visibility(): void
    {
        $term = self::factory()->term->create(['taxonomy' => 'genre', 'slug' => 'tests']);
        set_transient('rrze_video_fau_' . md5(self::VIDEO_URL), [
            'type' => 'video', 'file' => 'https://example.org/video.mp4',
        ], 60);
        foreach ([['draft', ''], ['private', ''], ['publish', 'secret'], ['publish', '']] as [$status, $password]) {
            $postId = self::factory()->post->create([
                'post_type' => 'video', 'post_status' => $status, 'post_password' => $password,
            ]);
            update_post_meta($postId, 'url', self::VIDEO_URL);
            wp_set_object_terms($postId, [$term], 'genre');
            $byId = ['id' => $postId];
            $byGenre = ['rand' => 'tests'];
            Utils::getUrlByIdOrRandom($byId);
            Utils::getUrlByIdOrRandom($byGenre);
            $expected = $status === 'publish' && $password === '' ? self::VIDEO_URL : '';
            $this->assertSame($expected, $byId['url'] ?? '');
            $this->assertSame($expected, $byGenre['url'] ?? '');
            foreach (['id' => $postId, 'rand' => 'tests'] as $field => $value) {
                $request = new WP_REST_Request('POST');
                $request->set_param($field, $value);
                $preview = (new RESTAPI())->process_id_callback($request);
                if ($expected === '') {
                    $this->assertWPError($preview);
                } else {
                    $this->assertSame('https://example.org/video.mp4', $preview->get_data()['player']['sources'][0]['src']);
                }
            }
        }
    }

    /** External providers keep their iframe and do not request the FAU player runtime. */
    public function test_external_provider_keeps_iframe(): void
    {
        wp_dequeue_script('rrze-video-front-js');
        $html = do_shortcode('[rrzevideo url="https://www.br.de/mediathek/video/beispiel"]');
        $tags = new WP_HTML_Tag_Processor($html);
        $this->assertTrue($tags->next_tag('iframe'));
        $this->assertSame('https://www.br.de/mediathek/embed/beispiel', $tags->get_attribute('src'));
        $this->assertFalse(wp_script_is('rrze-video-front-js', 'enqueued'));
    }
}
