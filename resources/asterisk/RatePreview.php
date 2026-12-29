<?php
$dir = __DIR__;
require_once $dir . '/Magnus.php';
require_once $dir . '/CalcAgi.php';
require_once $dir . '/SearchTariff.php';

final class RatePreviewDatabase extends PDO
{
    public function verbose(...$args) {}
    public function verboseEvent(...$args) {}
}

function previewTariff(PDO $db, array $options)
{
    $number = $options['number'] ?? '';
    $seconds = filter_var($options['seconds'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    $utc = $options['utc'] ?? gmdate('Y-m-d H:i:s');
    $date = DateTimeImmutable::createFromFormat('!Y-m-d H:i:s', $utc, new DateTimeZone('UTC'));
    if (empty($options['user']) || !preg_match('/^[0-9]{1,32}$/D', $number) || !$seconds || $seconds > 86400
        || !$date || $date->format('Y-m-d H:i:s') !== $utc) {
        throw new InvalidArgumentException('Usage: --user=NAME --number=DIGITS --seconds=N [--sip=NAME] [--origin=ID] [--presented=ID] [--utc="YYYY-MM-DD HH:MM:SS"]');
    }
    foreach (['origin', 'presented'] as $key) {
        if (isset($options[$key]) && !preg_match('/^\+?[0-9]{1,32}$/D', $options[$key])) {
            throw new InvalidArgumentException("Invalid $key number");
        }
    }
    $db->exec('START TRANSACTION READ ONLY');
    $stmt = $db->prepare('SELECT u.id,u.id_plan,u.id_user,u.active,a.id_plan AS agent_plan
        FROM pkg_user u LEFT JOIN pkg_user a ON a.id=u.id_user WHERE u.username=?');
    $stmt->execute([$options['user']]);
    $users = $stmt->fetchAll(PDO::FETCH_OBJ);
    if (count($users) !== 1 || !$users[0]->id_plan) {
        throw new InvalidArgumentException('Expected one customer with a plan');
    }
    $user = $users[0];
    if ($user->id_user > 1) {
        throw new InvalidArgumentException('Reseller settlement is outside this direct-customer preview');
    }
    $m = new Magnus();
    $m->id_user = $user->id;
    $m->id_plan = $user->id_plan;
    $m->id_agent = $user->id_user;
    $m->id_plan_agent = $user->agent_plan;
    $m->destination = $number;
    $origin = $options['origin'] ?? null;
    $presented = $options['presented'] ?? null;
    if (isset($options['sip'])) {
        $stmt = $db->prepare('SELECT s.name,s.id_trunk_group,s.callerid,g.outbound_numbers
            FROM pkg_sip s LEFT JOIN pkg_callerid_group g ON g.id=s.id_callerid_group AND g.status=1
            WHERE s.name=? AND s.id_user=?');
        $stmt->execute([$options['sip'], $user->id]);
        $sip = $stmt->fetchObject();
        if (!$sip) {
            throw new InvalidArgumentException('SIP account does not belong to customer');
        }
        $m->sip_account = $sip->name;
        $m->sip_id_trunk_group = $sip->id_trunk_group;
        $origin = $origin ?? $sip->name;
        if ($presented === null) {
            $numbers = array_values(array_unique(preg_grep('/\A\+?[0-9]{1,15}\z/', preg_split('/\R/', (string) $sip->outbound_numbers))));
            if (count($numbers) > 1) {
                throw new InvalidArgumentException('Specify --presented for a rotating Caller ID group');
            }
            $presented = $numbers[0] ?? $sip->callerid;
        }
    }
    $m->tariffContext = new TariffContext($origin, $presented, $utc);
    $rates = (new SearchTariff())->find($m, $db);
    if (!$rates) {
        return ['result' => 'no_matching_rate', 'plan_id' => $m->id_plan];
    }
    $rate = $rates[0];
    $calc = new CalcAgi();
    $calc->tariffObj = $rates;
    $calc->freecall = [false];
    $calc->freetimetocall_left = [0];
    $duration = $seconds + (int) $rate['additional_grace'];
    $calc->calculateCost($m, $duration, $db);
    return [
        'result' => 'tariff_estimate', 'account_active' => (int) $user->active,
        'utc' => $utc, 'plan' => $rate['name'], 'prefix' => $rate['dialprefix'],
        'source' => $rate['price_source'], 'rule_id' => $rate['id_rule'] ?? null,
        'rate_id' => $rate['id_rate'], 'user_rate_id' => $rate['id_user_rate'] ?? null,
        'trunk_group' => $rate['trunk_group_name'], 'base_per_minute' => $rate['base_rate'],
        'markup_percent' => $rate['applied_markup'], 'per_minute' => $rate['rateinitial'],
        'initial_seconds' => $rate['initblock'], 'increment_seconds' => $rate['billingblock'],
        'answered_seconds' => $seconds, 'connection_charge' => $rate['connectcharge'],
        'estimated_charge' => $duration <= $rate['minimal_time_charge'] ? 0 : $calc->lastcost,
    ];
}
