<?php

/** Immutable pricing inputs for one authenticated call, before trunk rewriting. */
final class TariffContext
{
    private $origin;
    private $presented;
    private $utc;

    public function __construct($origin, $presented, $utc)
    {
        $this->origin = self::digits($origin);
        $this->presented = self::digits($presented);
        $this->utc = $utc;
    }

    private static function digits($value)
    {
        return preg_match('/^\+?([0-9]{1,32})$/D', (string) $value, $m) ? $m[1] : null;
    }

    // The prefix clause is built by SearchTariff from PDO-quoted prefixes.
    public function bestRule(PDO $db, $plan, $prefixClause)
    {
        $sql = "SELECT r.id_plan, p.prefix AS dialprefix, a.name, a.markup_percent, r.id_prefix,
                    NULL AS id_rate, r.id AS id_rule, r.caller_id_type AS price_source,
                    r.minimal_time_charge, r.rateinitial, r.initblock, r.billingblock,
                    r.connectcharge, r.disconnectcharge, r.additional_grace, r.package_offer,
                    r.id_trunk_group, g.type AS trunk_group_type
                FROM pkg_prefix p
                JOIN pkg_rate_rule r ON r.id_prefix=p.id
                JOIN pkg_plan a ON a.id=r.id_plan
                JOIN pkg_trunk_group g ON g.id=r.id_trunk_group
                WHERE r.id_plan=? AND r.status=1 AND $prefixClause
                  AND r.effective_from <= ? AND (r.expires_at IS NULL OR r.expires_at > ?)
                  AND ((r.caller_id_type='originating' AND r.caller_id=?)
                    OR (r.caller_id_type='presented' AND r.caller_id=?)
                    OR r.caller_id_type='any')
                ORDER BY LENGTH(p.prefix) DESC,
                    FIELD(r.caller_id_type,'originating','presented','any'),
                    r.priority DESC, r.effective_from DESC, r.id DESC LIMIT 1";
        $stmt = $db->prepare($sql);
        if (!$stmt || !$stmt->execute([$plan, $this->utc, $this->utc, $this->origin, $this->presented])) {
            throw new RuntimeException('Could not evaluate pricing rules');
        }
        return $stmt->fetch(PDO::FETCH_ASSOC);
    }
}
