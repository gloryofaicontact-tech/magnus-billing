<?php

final class CustomerCallDay
{
    public static function report(PDO $db, $day)
    {
        $zone = new DateTimeZone('America/Santiago');
        $start = DateTimeImmutable::createFromFormat('!Y-m-d', $day, $zone);
        if (!$start || $start->format('Y-m-d') !== $day) {
            throw new InvalidArgumentException('Choose a valid calendar date.');
        }
        // Construct each midnight separately, including days that start at 01:00.
        $end = new DateTimeImmutable($start->modify('+1 day')->format('Y-m-d'), $zone);
        $bounds = [$start->getTimestamp(), $end->getTimestamp()];
        $stmt = $db->prepare("SELECT calls.id_user, u.username,
            SUM(attempts) attempts, SUM(answered) answered,
            SUM(talk) talk, SUM(billed) billed, MAX(longest) longest,
            SUM(sale) sale, SUM(cost) cost, SUM(sale)-SUM(cost) margin
            FROM (
                SELECT id_user, COUNT(*) attempts, COUNT(*) answered,
                    SUM(real_sessiontime) talk, SUM(sessiontime) billed,
                    MAX(real_sessiontime) longest,
                    SUM(CAST(COALESCE(sessionbill,0) AS DECIMAL(20,6))) sale,
                    SUM(COALESCE(buycost,0)) cost
                FROM pkg_cdr
                WHERE starttime >= FROM_UNIXTIME(?) AND starttime < FROM_UNIXTIME(?)
                GROUP BY id_user
                UNION ALL
                SELECT id_user, COUNT(*), 0, 0, 0, 0, 0, 0
                FROM pkg_cdr_failed
                WHERE starttime >= FROM_UNIXTIME(?) AND starttime < FROM_UNIXTIME(?)
                GROUP BY id_user
            ) calls LEFT JOIN pkg_user u ON u.id=calls.id_user
            GROUP BY calls.id_user,u.username ORDER BY attempts DESC,calls.id_user");
        $stmt->execute(array_merge($bounds, $bounds));
        return ['rows'=>$stmt->fetchAll(PDO::FETCH_ASSOC)];
    }
}
