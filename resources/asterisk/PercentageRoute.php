<?php
/** Percentage routing is independent of tariff markup and legacy type 4. */
final class PercentageRoute
{
    const TYPE = 5;

    public static function shares($ids, $csv)
    {
        if (!is_array($ids) || !$ids || count($ids) > 17 || !is_string($csv)) {
            return false;
        }
        $weights = explode(',', $csv);
        if (count($weights) !== count($ids)) {
            return false;
        }
        $map = [];
        foreach (array_values($ids) as $i => $id) {
            if (!(is_int($id) || is_string($id)) || !preg_match('/^[1-9][0-9]*$/D', (string)$id)
                || isset($map[$id]) || !preg_match('/^(?:0|[1-9][0-9]?|100)$/D', $weights[$i])) {
                return false;
            }
            $map[$id] = (int)$weights[$i];
        }
        return array_sum($map) === 100 ? $map : false;
    }

    public static function sql($group)
    {
        $id = (int)$group;
        // Independent exponential draws give proportional first choices, then
        // proportional failover without replacement. Validate before filtering
        // disabled trunks so surviving shares automatically renormalize.
        return "SELECT m.* FROM pkg_trunk_group_trunk m
            JOIN pkg_trunk tr ON tr.id=m.id_trunk AND tr.status=1
            JOIN pkg_trunk_group g ON g.id=m.id_trunk_group AND g.type=5
            WHERE m.id_trunk_group=$id AND m.weight>0 AND EXISTS (
                SELECT 1 FROM pkg_trunk_group_trunk v WHERE v.id_trunk_group=$id
                GROUP BY v.id_trunk_group
                HAVING COUNT(*)=COUNT(DISTINCT v.id_trunk) AND COUNT(*)=COUNT(v.weight)
                AND MIN(v.weight)>=0 AND SUM(v.weight)=100
            ) ORDER BY -LOG(1-RAND()) / NULLIF(m.weight,0), m.id";
    }
}
