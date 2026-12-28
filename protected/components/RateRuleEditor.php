<?php

final class RateRuleEditor
{
    public static function listing(PDO $db, $offset)
    {
        $offset = max(0, (int) $offset);
        $rows = $db->query("SELECT r.*, p.prefix, a.name AS plan_name
            FROM pkg_rate_rule r JOIN pkg_prefix p ON p.id=r.id_prefix
            JOIN pkg_plan a ON a.id=r.id_plan ORDER BY r.id DESC LIMIT 51 OFFSET $offset")->fetchAll(PDO::FETCH_ASSOC);
        return [
            'rows' => $rows,
            'plans' => $db->query('SELECT id,name FROM pkg_plan ORDER BY name')->fetchAll(PDO::FETCH_ASSOC),
            'groups' => $db->query('SELECT id,name FROM pkg_trunk_group ORDER BY name')->fetchAll(PDO::FETCH_ASSOC),
        ];
    }

    public static function save(PDO $db, array $input)
    {
        $values = [];
        foreach (['id_plan'=>2147483647,'id_trunk_group'=>2147483647,'priority'=>65535,
                  'initblock'=>86400,'billingblock'=>86400,'status'=>1] as $key=>$max) {
            $min = in_array($key, ['priority','status']) ? 0 : 1;
            $value = filter_var($input[$key] ?? null, FILTER_VALIDATE_INT);
            if ($value === false || $value < $min || $value > $max) {
                throw new InvalidArgumentException("Invalid $key");
            }
            $values[$key] = $value;
        }
        foreach (['rateinitial'=>6,'connectcharge'=>5,'disconnectcharge'=>5] as $key=>$scale) {
            if (!preg_match('/^[0-9]{1,'.(15-$scale).'}(?:\.[0-9]{1,'.$scale.'})?$/D', $input[$key] ?? '')) {
                throw new InvalidArgumentException("Invalid $key");
            }
            $values[$key] = $input[$key];
        }
        $type = $input['caller_id_type'] ?? '';
        $caller = $input['caller_id'] ?? '';
        if (!in_array($type, ['any','originating','presented'], true)
            || ($type === 'any' ? $caller !== '' : !preg_match('/^[0-9]{1,32}$/D', $caller))) {
            throw new InvalidArgumentException('Use digits for a specific caller or leave blank for any caller.');
        }
        $values['caller_id_type'] = $type;
        $values['caller_id'] = $caller;
        foreach (['effective_from','expires_at'] as $key) {
            $date = $input[$key] ?? '';
            if ($key === 'expires_at' && $date === '') {
                $values[$key] = null;
                continue;
            }
            $parsed = DateTimeImmutable::createFromFormat('!Y-m-d H:i:s', $date, new DateTimeZone('UTC'));
            if (!$parsed || $parsed->format('Y-m-d H:i:s') !== $date || $date < '1000-01-01 00:00:00') {
                throw new InvalidArgumentException("Invalid $key in UTC");
            }
            $values[$key] = $date;
        }
        if ($values['expires_at'] && $values['expires_at'] <= $values['effective_from']) {
            throw new InvalidArgumentException('Expiry must follow start.');
        }
        $stmt = $db->prepare('SELECT id FROM pkg_prefix WHERE prefix=? LIMIT 2');
        $stmt->execute([$input['prefix'] ?? '']);
        $ids = $stmt->fetchAll(PDO::FETCH_COLUMN);
        if (count($ids) !== 1) {
            throw new InvalidArgumentException('Enter one existing destination prefix.');
        }
        $values['id_prefix'] = $ids[0];
        $set = implode('=?, ', array_keys($values)) . '=?';
        $args = array_values($values);
        $sql = "INSERT INTO pkg_rate_rule SET $set";
        if (!empty($input['id'])) {
            $sql = "UPDATE pkg_rate_rule SET $set WHERE id=? AND updated_at=?";
            $args[] = $input['id'];
            $args[] = $input['updated_at'] ?? '';
        }
        $stmt = $db->prepare($sql);
        $stmt->execute($args);
        if (!$stmt->rowCount()) {
            throw new InvalidArgumentException('No change saved. Refresh and check the current values.');
        }
        return ['saved'=>true];
    }
}
