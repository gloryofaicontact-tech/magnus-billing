<?php

declare(strict_types=1);

$dbPassword = getenv('VOXINNOVA_DB_PASSWORD');
$adminPassword = getenv('VOXINNOVA_ADMIN_PASSWORD');
if (!preg_match('/\A[0-9a-f]{64}\z/i', $dbPassword ?: '') ||
    !preg_match('/\A[0-9a-f]{48}\z/i', $adminPassword ?: '')) {
    fwrite(STDERR, "Generate database and admin passwords with openssl rand -hex 32 and openssl rand -hex 24.\n");
    exit(1);
}

$db = new PDO('mysql:host=db;dbname=mbilling;charset=utf8mb4', 'mbilling', $dbPassword);
if ((int) $db->query("SELECT GET_LOCK('voxinnova_migrations', 30)")->fetchColumn() !== 1) {
    throw new RuntimeException('Could not lock Voxinnova migrations.');
}

try {
    $db->exec('CREATE TABLE IF NOT EXISTS voxinnova_migration (
        name VARCHAR(255) PRIMARY KEY,
        checksum CHAR(64) NOT NULL,
        applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )');

    // Replace only the credential shipped in the seed. Later password changes survive deployments.
    $admin = $db->prepare(
        "UPDATE pkg_user SET password = :password
         WHERE id = 1 AND username = 'root' AND password = '9f4ca770b638615ac5c3e0d2da16b77c80c2f2c6'"
    );
    $admin->execute(['password' => sha1($adminPassword)]);

    $applied = $db->query('SELECT name, checksum FROM voxinnova_migration')->fetchAll(PDO::FETCH_KEY_PAIR);
    $record = $db->prepare('INSERT INTO voxinnova_migration (name, checksum) VALUES (?, ?)');
    foreach (glob(__DIR__ . '/migrations/*.sql') as $path) {
        $name = basename($path);
        $checksum = hash_file('sha256', $path);
        if (isset($applied[$name])) {
            if (!hash_equals($applied[$name], $checksum)) {
                throw new RuntimeException("Applied migration changed: $name");
            }
            continue;
        }

        $statements = $db->query(file_get_contents($path));
        while ($statements->nextRowset()) {
            // Drain results so errors from later statements propagate before recording this file.
        }
        $statements->closeCursor();
        $record->execute([$name, $checksum]);
        echo "Applied $name\n";
    }
} finally {
    $db->query("SELECT RELEASE_LOCK('voxinnova_migrations')")->closeCursor();
}
