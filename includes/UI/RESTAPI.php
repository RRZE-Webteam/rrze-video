<?php

namespace RRZE\Video\UI;

defined('ABSPATH') || exit;

use RRZE\Video\Player\OEmbed;
use RRZE\Video\Utils;
use RRZE\Video\Providers\FAUTV;
use WP_Error;

class RESTAPI
{
    public function __construct()
    {
        add_action('rest_api_init', function () {
            register_rest_route('rrze-video/v1', '/process-url', array(
                'methods' => 'POST',
                'callback' => [$this, 'process_url_callback'],
                'permission_callback' => 'is_user_logged_in',
            ));

            register_rest_route('rrze-video/v1', '/process-id', array(
                'methods' => 'POST',
                'callback' => [$this, 'process_id_callback'],
                'permission_callback' => 'is_user_logged_in',
            ));
        });
    }

    /**
     * Resolve a public video URL for the block editor.
     *
     * @param \WP_REST_Request $request Request containing the portal URL.
     * @return \WP_REST_Response|WP_Error Public preview data or validation error.
     */
    public function process_url_callback($request)
    {
        $url = $request->get_param('url');
        if (!is_string($url) || !filter_var($url, FILTER_VALIDATE_URL)) {
            return new WP_Error('invalid_url', 'Die übermittelte URL ist ungültig.', ['status' => 400]);
        }

        return $this->previewResponse($url, 'Die URL wurde erfolgreich verarbeitet.');
    }

    /**
     * Resolve a published video-library entry by ID or a random genre selection.
     *
     * @param \WP_REST_Request $request Request containing id or rand.
     * @return \WP_REST_Response|WP_Error Public preview data or validation error.
     */
    public function process_id_callback($request)
    {
        $arguments = [
            'id' => absint($request->get_param('id')),
            'rand' => sanitize_title((string) $request->get_param('rand')),
        ];
        Utils\Utils::getUrlByIdOrRandom($arguments);
        if (empty($arguments['url'])) {
            return new WP_Error('invalid_id', 'Die übermittelte ID ist ungültig.', ['status' => 400]);
        }

        return $this->previewResponse($arguments['url'], 'Die ID wurde erfolgreich verarbeitet.');
    }

    /**
     * Return the existing provider response plus the shared player data for FAU previews.
     *
     * @param string $url     Resolved public URL.
     * @param string $message Success message for non-oEmbed sources.
     * @return \WP_REST_Response Preview data.
     */
    private function previewResponse(string $url, string $message)
    {
        $provider = OEmbed::is_oembed_provider($url);
        if (!$provider) {
            return rest_ensure_response(['message' => $message, 'processed_url' => $url]);
        }

        $data = OEmbed::get_oembed_data($provider, $url);
        if (!empty($data['error'])) {
            return rest_ensure_response([
                'error' => $data['error'],
                'message' => 'An error occurred while processing the oEmbed data.',
            ]);
        }
        if (empty($data['video'])) {
            return rest_ensure_response(['error' => 'no_video_data', 'message' => 'No video data was found.']);
        }

        $response = [
            'video' => $data['video'],
            'oembed_api_url' => $data['oembed_api_url'] ?? '',
            'oembed_api_error' => $data['error'] ?? '',
        ];
        if ($provider === 'fau') {
            $response['player'] = FAUTV::playerConfig($data['video']);
        }
        return rest_ensure_response($response);
    }
}
