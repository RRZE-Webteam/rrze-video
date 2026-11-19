<?php
/** Configure the WordPress test library using a disposable local database. */

$coreDir = getenv('WP_CORE_DIR');
$database = getenv('WP_TESTS_DB_NAME');
if (!$coreDir || !is_readable($coreDir . '/wp-settings.php') || !$database) {
    throw new RuntimeException('Set WP_CORE_DIR and WP_TESTS_DB_NAME to the core installation and disposable database used for testing.');
}
define('ABSPATH', rtrim($coreDir, '/\\') . '/');
define('DB_NAME', $database);
define('DB_USER', getenv('WP_TESTS_DB_USER') ?: 'root');
define('DB_PASSWORD', (string) getenv('WP_TESTS_DB_PASSWORD'));
define('DB_HOST', getenv('WP_TESTS_DB_HOST') ?: 'localhost');
define('DB_CHARSET', 'utf8mb4');
define('DB_COLLATE', '');
define('WP_PHP_BINARY', PHP_BINARY);
define('WP_TESTS_DOMAIN', 'rrze-video.example');
define('WP_TESTS_EMAIL', 'admin@rrze-video.example');
define('WP_TESTS_TITLE', 'RRZE Video');
$table_prefix = 'wptests_';
