<?php
/** Load the plugin in the WordPress integration test suite. */

$pluginDir = dirname(__DIR__);
require $pluginDir . '/vendor/autoload.php';

$testsDir = getenv('WP_TESTS_DIR') ?: getenv('WP_PHPUNIT__DIR');
if (!$testsDir || !is_readable($testsDir . '/includes/functions.php')) {
    throw new RuntimeException('Install the Composer test dependencies or set WP_TESTS_DIR to a WordPress test library.');
}

if (!defined('WP_TESTS_CONFIG_FILE_PATH')) {
    if (getenv('WP_PHPUNIT__TESTS_CONFIG')) {
        define('WP_TESTS_CONFIG_FILE_PATH', getenv('WP_PHPUNIT__TESTS_CONFIG'));
    } elseif (getenv('WP_CORE_DIR') || !getenv('WP_TESTS_DIR')) {
        define('WP_TESTS_CONFIG_FILE_PATH', __DIR__ . '/wp-tests-config.php');
    }
}
require_once $testsDir . '/includes/functions.php';

/**
 * Register the plugin before the WordPress test installation initializes.
 *
 * @return void
 */
function rrze_video_tests_load_plugin(): void
{
    require dirname(__DIR__) . '/rrze-video.php';
}
tests_add_filter('muplugins_loaded', 'rrze_video_tests_load_plugin');
require $testsDir . '/includes/bootstrap.php';
