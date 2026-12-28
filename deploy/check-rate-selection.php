<?php
// Run only against an isolated, migrated seed. Fixtures roll back at exit.
if (PHP_SAPI !== 'cli' || getenv('RATE_TEST_DISPOSABLE') !== 'yes') {
    exit(1);
}
require_once __DIR__ . '/../resources/asterisk/Magnus.php';
require_once __DIR__ . '/../resources/asterisk/CalcAgi.php';
require_once __DIR__ . '/../resources/asterisk/SearchTariff.php';

$db = new class(getenv('RATE_DSN'), getenv('RATE_DB_USER'), getenv('VOXINNOVA_DB_PASSWORD')) extends PDO {
    public function verbose(...$args) {}
    public function verboseEvent(...$args) {}
};
$db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$db->beginTransaction();
$db->exec("INSERT INTO pkg_plan(name) VALUES ('Test prices')");
$plan = (int) $db->lastInsertId();
$db->exec("INSERT INTO pkg_user(id_group,id_plan,username,password,callingcard_pin)
    VALUES (3,$plan,'fixture','disabled',128795631)");
$user = (int) $db->lastInsertId();
$db->exec("INSERT INTO pkg_trunk_group(name,type) VALUES ('Route one',1)");
$tg = (int) $db->lastInsertId();
$db->exec("INSERT INTO pkg_trunk_group(name,type) VALUES ('Route two',3)");
$override = (int) $db->lastInsertId();
foreach (['07','077','81'] as $p) {
    $db->exec("INSERT INTO pkg_prefix(prefix,destination) VALUES ('$p','Test')
        ON DUPLICATE KEY UPDATE id=LAST_INSERT_ID(id)");
    $prefix[$p] = (int) $db->lastInsertId();
}
$mobile = $prefix['07'];
$specific = $prefix['077'];
$restricted = $prefix['81'];
$db->exec("INSERT INTO pkg_rate(id_plan,id_prefix,id_trunk_group,rateinitial) VALUES
    ($plan,$mobile,$tg,3),($plan,$specific,$tg,4)");
$db->exec("INSERT INTO pkg_rate_rule
    (id_plan,id_prefix,id_trunk_group,caller_id_type,caller_id,effective_from,expires_at,
     rateinitial,priority,status) VALUES
    ($plan,$mobile,$tg,'any','','2027-01-01','2027-02-01',2.5,99,1),
    ($plan,$mobile,$tg,'presented','777','2027-01-01',NULL,2,5,1),
    ($plan,$mobile,$tg,'originating','001','2027-01-01',NULL,1,2,1),
    ($plan,$mobile,$tg,'originating','001','2027-01-02',NULL,1.5,1,1),
    ($plan,$mobile,$tg,'originating','001','2027-01-04',NULL,0.5,2,1),
    ($plan,$mobile,$tg,'originating','001','2027-01-05',NULL,0.1,99,0),
    ($plan,$restricted,$tg,'originating','001','2027-01-01',NULL,1,0,1)");

$m = new Magnus();
$m->id_user = $user;
$m->id_agent = 1;
$m->id_plan = $plan;
$m->sip_account = 'fixture';
$check = function ($number,$origin,$presented,$date,$source,$price) use ($m,$db) {
    $m->destination = $number;
    $m->tariffContext = new TariffContext($origin,$presented,"$date 00:00:00");
    $rows = (new SearchTariff())->find($m,$db);
    if (($rows[0]['price_source'] ?? null) !== $source
        || ($source !== null && (float) $rows[0]['rateinitial'] !== (float) $price)) {
        throw new RuntimeException("Incorrect selection for $number on $date: " . json_encode($rows));
    }
    return $rows;
};
$check('076',null,null,'2026-12-31','plan',3);
$check('076',null,null,'2027-01-01','any',2.5);
$check('076',null,null,'2027-02-01','plan',3);
$check('076','1','+777','2027-01-03','presented',2);
$check('076','+001','777','2027-01-03','originating',1);
$check('076','001','777','2027-01-06','originating',0.5);
$check('0779','001','777','2027-01-06','plan',4);
$check('810','001',null,'2027-01-03','originating',1);
$check('810',null,'001','2027-01-03',null,null);
$check('555',null,null,'2027-01-03',null,null);
$db->exec("INSERT INTO pkg_user_rate(id_user,id_prefix,rateinitial,initblock,billingblock)
    VALUES ($user,$mobile,0.6,30,30)");
$m->sip_id_trunk_group = $override;
$c = new CalcAgi();
$c->tariffObj = $check('076','001','777','2027-01-03','user',0.6);
$c->freecall = [false];
$c->freetimetocall_left = [0];
$c->calculateCost($m,31,$db);
if ($c->lastcost != 0.6 || $c->tariffObj[0]['trunk_group_type'] != 3
    || $c->tariffObj[0]['id_trunk_group'] != $override) {
    throw new RuntimeException('Incorrect billing increment or trunk override');
}
require_once __DIR__ . '/../protected/components/RateRuleEditor.php';
require_once __DIR__ . '/../resources/asterisk/RatePreview.php';
$input = ['id_plan'=>$plan,'prefix'=>'81','id_trunk_group'=>$tg,'priority'=>77,'status'=>0,
    'caller_id_type'=>'presented','caller_id'=>'00012','effective_from'=>'2028-01-01 00:00:00',
    'rateinitial'=>'0.123456','initblock'=>30,'billingblock'=>6,'connectcharge'=>'0','disconnectcharge'=>'0'];
RateRuleEditor::save($db, $input);
$row = RateRuleEditor::listing($db, 0)['rows'][0];
if ($row['caller_id'] !== '00012' || $row['status'] != 0) {
    throw new RuntimeException('Editor round trip failed');
}
$row['status'] = 1;
$row['expires_at'] = '';
RateRuleEditor::save($db, $row);
try {
    RateRuleEditor::save($db, array_merge($input, ['expires_at'=>'2020-01-01 00:00:00']));
    throw new RuntimeException('Invalid expiry accepted');
} catch (InvalidArgumentException $expected) {}
$db->rollBack();
echo "Rate selection and billing checks passed\n";
