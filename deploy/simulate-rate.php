<?php

// CLI only. No Asterisk channel, Dial, updateSystem, CDR or credit writes.
if (PHP_SAPI !== 'cli') {
    exit;
}
$dir = is_dir(__DIR__ . '/../resources/asterisk') ? __DIR__ . '/../resources/asterisk' : '/var/www/html/resources/asterisk';
require_once $dir . '/RatePreview.php';

try {
    $options = getopt('', ['user:', 'number:', 'seconds:', 'origin:', 'presented:', 'utc:', 'sip:']);
    $db = new RatePreviewDatabase(getenv('RATE_DSN') ?: 'mysql:host=db;dbname=mbilling;charset=utf8mb4',
        getenv('RATE_DB_USER') ?: 'mbilling', getenv('VOXINNOVA_DB_PASSWORD'),
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    $result = previewTariff($db, $options);
    echo json_encode($result, JSON_PRETTY_PRINT) . PHP_EOL;
    exit($result["result"] === "no_matching_rate" ? 2 : 0);
} catch (Throwable $e) {
    fwrite(STDERR, $e->getMessage() . PHP_EOL);
    exit(1);
}
