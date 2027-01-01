<?php
// CLI only. All fixtures are session-local temporary tables.
if (PHP_SAPI !== 'cli') exit(1);
require_once __DIR__ . '/../resources/asterisk/PercentageRoute.php';
function checkRoute($ok, $message) {
    if (!$ok) throw new RuntimeException($message);
}
checkRoute(PercentageRoute::shares([3,1,2], '30,40,30') === [3=>30,1=>40,2=>30], 'ID mapping');
foreach (['', '-1,51,50', '30,40,29', '30,40,31', '50,50', '25.5,44.5,30', '10,-5,95', '1,1,98,0'] as $bad) {
    checkRoute(!PercentageRoute::shares([1,2,3], $bad), 'Accepted ' . $bad);
}
checkRoute(!PercentageRoute::shares([1,1], '50,50'), 'Duplicate');
checkRoute(PercentageRoute::shares([7], '100') === [7=>100], 'Single');
checkRoute(PercentageRoute::shares([1,2,3], '50,50,0') === [1=>50,2=>50,3=>0], 'Zero share');
echo "Validation passed\n";
if (!getenv('ROUTE_TEST_DSN')) exit(0);
$db = new PDO(getenv('ROUTE_TEST_DSN'), 'root', '', [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
$db->exec('CREATE TEMPORARY TABLE pkg_trunk_group (id INT, type INT)');
$db->exec('CREATE TEMPORARY TABLE pkg_trunk (id INT, status INT)');
$db->exec('CREATE TEMPORARY TABLE pkg_trunk_group_trunk (id INT,id_trunk_group INT,id_trunk INT,weight INT)');
$db->exec('INSERT INTO pkg_trunk_group VALUES (1,5),(2,1)');
$db->exec('INSERT INTO pkg_trunk VALUES (1,1),(2,1),(3,1)');
$db->exec('INSERT INTO pkg_trunk_group_trunk VALUES (1,1,3,30),(2,1,1,40),(3,1,2,30),(4,2,1,100)');
$q = $db->prepare(PercentageRoute::sql(1));
foreach ([[1=>40,2=>30,3=>30],[2=>50,3=>50],[3=>100]] as $expected) {
    $counts = array_fill_keys(array_keys($expected),0);
    for ($i=0;$i<5000;$i++) {
        $q->execute();
        $ids = $q->fetchAll(PDO::FETCH_COLUMN,2);
        $counts[$ids[0]]++;
        sort($ids);
        checkRoute($ids === array_keys($expected), 'Incorrect fallback set');
    }
    echo json_encode($counts)."\n";
    foreach ($expected as $id=>$percent) checkRoute(abs($counts[$id]/50-$percent)<4,'Distribution');
    $db->exec('UPDATE pkg_trunk SET status=0 WHERE id='.array_key_first($expected));
}
$q->execute();
checkRoute(!$q->fetchAll(), 'Disabled route');
$db->exec('UPDATE pkg_trunk SET status=1');
$db->exec('UPDATE pkg_trunk_group_trunk SET weight=IF(id_trunk=3,0,50) WHERE id_trunk_group=1');
$q->execute();
$ids = $q->fetchAll(PDO::FETCH_COLUMN,2);
sort($ids);
checkRoute($ids === [1,2], 'Zero share must never be a fallback');
$db->exec('DELETE FROM pkg_trunk_group_trunk WHERE id=2');
$q->execute();
checkRoute(!$q->fetchAll(), 'Broken group');
echo "Routing passed\n";
