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
require_once __DIR__ . '/../protected/components/CustomerCallDay.php';
$db->exec("SET time_zone='+00:00'");
$db->exec("INSERT INTO pkg_cdr
    (id_user,uniqueid,calledstation,src,starttime,real_sessiontime,sessiontime,sessionbill,buycost)
    VALUES ($user,'101','07','fixture','2026-12-28 03:00:00',65,90,1.5,0.3),
           ($user,'102','07','fixture','2026-12-29 02:59:59',45,60,1,0.1),
           ($user,'103','07','fixture','2026-12-29 03:00:00',10,60,1,0.1)");
$db->exec("INSERT INTO pkg_cdr_failed (id_user,uniqueid,calledstation,src,starttime)
    VALUES ($user,'104','07','fixture','2026-12-28 17:00:00')");
$day = array_column(CustomerCallDay::report($db, '2026-12-28')['rows'], null, 'id_user')[$user];
foreach (['answered'=>2,'attempts'=>3,'talk'=>110,'billed'=>150,'longest'=>65,
          'sale'=>2.5,'cost'=>0.4,'margin'=>2.1] as $field=>$expected) {
    if ($day[$field] != $expected) {
        throw new RuntimeException("Incorrect daily customer summary: $field");
    }
}
try {
    CustomerCallDay::report($db, '2026-02-31');
    throw new RuntimeException('Invalid summary date accepted');
} catch (InvalidArgumentException $expected) {}
foreach ([0, 5, 37, 50, 55, 80, 100, 12.3456] as $pct) {
    $db->exec("UPDATE pkg_plan SET markup_percent=$pct WHERE id=$plan");
    $check('0779',null,null,'2027-01-03','plan',round(4*(1+$pct/100),6));
    $check('810','001',null,'2027-01-03','originating',round(1+$pct/100,6));
    $check('076','001',null,'2027-01-03','user',0.6);
}
$db->exec("UPDATE pkg_plan SET markup_percent=50 WHERE id=$plan");
$db->exec("UPDATE pkg_rate SET rateinitial=0.046, initblock=60, billingblock=60 WHERE id_plan=$plan");
$c->tariffObj = $check('0779',null,null,'2027-01-03','plan',0.069);
VoiceMarkup::apply($c->tariffObj[0]);
$db->exec("UPDATE pkg_plan SET markup_percent=0 WHERE id=$plan");
foreach ([60=>'0.069', 61=>'0.138'] as $seconds=>$expected) {
    $c->calculateCost($m,$seconds,$db);
    if ($c->lastcost != $expected) {
        throw new RuntimeException('Unexpected marked-up call charge');
    }
}
$m->config['global']['max_call_duration'] = 3600;
$m->mode = 'normal';
$m->credit = 0.10;
$c->calculateTimeout($m,$db);
if ($c->tariffObj[0]['timeout'] != 60) {
    throw new RuntimeException('Credit limit did not use marked-up rate');
}
$db->rollBack();
echo "Rate selection and billing checks passed\n";
