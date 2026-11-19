<?php

namespace RRZE\Video;


defined('ABSPATH') || exit;

/**
 * Class Main
 * @package RRZE\Video
 */
class Main
{
    /** Register the plugin subsystems and WordPress hooks. */
    public function __construct()
    {
        // Set the video custom post type.
        new UI\CPT();

        // Metabox
        new UI\Metabox();
        new UI\Settings();
        new UI\RESTAPI();

        // Set the video shortcode.
        Shortcode::instance()->loaded();

        // Set the video widget.
        add_action('widgets_init', [$this, 'registerWidget']);

        // Enqueue scripts.
        add_action('init', [$this, 'registerFrontendStyles']);
        add_action('enqueue_block_assets', [$this, 'enqueueEditorPlayer']);
        add_action('admin_enqueue_scripts', [$this, 'adminEnqueueScripts']);

        // Register the Custom RRZE Category, if it is not set by another plugin
        add_filter('block_categories_all', [$this, 'my_custom_block_category'], 10, 2);
    }

    /**
     * Register the video widget.
     */
    public function registerWidget()
    {
        register_widget(__NAMESPACE__ . '\UI\Widget');
    }

    /**
     * Register the scripts for the frontend.
     */
    public function registerFrontendStyles()
    {
        wp_register_style(
            'rrze-video-plyr',
            plugins_url('build/front.css', plugin()->getBasename()),
            [],
            plugin()->getVersion()
        );
        $assetFile = plugin()->getPath('build/front.asset.php');
        if (!is_readable($assetFile)) {
            return;
        }
        $asset = require $assetFile;
        wp_register_script(
            'rrze-video-front-js',
            plugins_url('build/front.js', plugin()->getBasename()),
            $asset['dependencies'],
            $asset['version'],
            true
        );
        wp_set_script_translations('rrze-video-front-js', 'rrze-video', plugin()->getPath('languages'));
    }

    /**
     * Load the shared runtime in Gutenberg's document, including its content iframe.
     *
     * @return void
     */
    public function enqueueEditorPlayer(): void
    {
        if (is_admin()) {
            wp_enqueue_style('rrze-video-plyr');
            wp_enqueue_script('rrze-video-front-js');
        }
    }

    public function adminEnqueueScripts()
    {
        wp_enqueue_style(
            'rrze-video-admin',
            plugins_url('build/admin.css', plugin()->getBasename()),
            [],
            plugin()->getVersion()
        );
    }

    /**
     * Adds custom block category if not already present.
     *
     * @param array   $categories Existing block categories.
     * @param WP_Post $post       Current post object.
     * @return array Modified block categories.
     */
    public function my_custom_block_category($categories, $post): array
    {
        // Check if there is already a RRZE category present
        foreach ($categories as $category) {
            if (isset($category['slug']) && $category['slug'] === 'rrze') {
                return $categories;
            }
        }

        $custom_category = [
            'slug'  => 'rrze',
            'title' => __('RRZE Plugins', 'rrze-video'),
        ];

        // Add RRZE to the end of the categories array
        $categories[] = $custom_category;

        return $categories;
    }
}
