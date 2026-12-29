-- BP only. Compare the frozen export with current pricing. Never enable a row.
-- Session-local lookup avoids repeatedly scanning plans with mixed collations.
SET SESSION max_statement_time=60;
CREATE TEMPORARY TABLE audit_plan_lookup (
    name VARCHAR(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin PRIMARY KEY,
    id INT NOT NULL
);
INSERT INTO audit_plan_lookup SELECT name,id FROM pkg_plan;
START TRANSACTION READ ONLY;
SELECT s.rate_group, s.source_status, COUNT(*) AS source_rows,
    SUM(target.id IS NULL) AS missing,
    SUM(target.status=1) AS enabled,
    SUM(target.id IS NOT NULL AND NOT (
        target.rateinitial <=> CAST(s.cost_per_min AS DECIMAL(15,6))
        AND target.initblock <=> CAST(s.initial_increment AS UNSIGNED)
        AND target.billingblock <=> CAST(s.increment_seconds AS UNSIGNED)
        AND target.connectcharge <=> CAST(s.connection_cost AS DECIMAL(15,5))
        AND target.additional_grace+0 <=> s.grace_time+0
    )) AS pricing_differences
FROM voxpbx_origination_20261228 s
LEFT JOIN audit_plan_lookup p ON p.name=s.rate_group
LEFT JOIN pkg_prefix x ON x.prefix=CONVERT(s.code USING utf8mb3) COLLATE utf8mb3_uca1400_ai_ci
LEFT JOIN pkg_rate target ON target.id_plan=p.id AND target.id_prefix=x.id
WHERE COALESCE(s.caller_id,'')=''
GROUP BY s.rate_group,s.source_status
ORDER BY s.rate_group,s.source_status;

-- Exact originating Caller IDs were imported separately. Count duplicate
-- versions as ambiguous, never silently pick one.
SELECT s.source_row, s.source_status, COUNT(r.id) AS matching_rules,
    COALESCE(SUM(r.status=1),0) AS enabled,
    SUM(r.id IS NOT NULL AND NOT (
        r.rateinitial <=> CAST(s.cost_per_min AS DECIMAL(15,6))
        AND r.initblock <=> CAST(s.initial_increment AS UNSIGNED)
        AND r.billingblock <=> CAST(s.increment_seconds AS UNSIGNED)
        AND r.connectcharge <=> CAST(s.connection_cost AS DECIMAL(15,5))
        AND r.additional_grace <=> CAST(s.grace_time AS UNSIGNED)
    )) AS pricing_differences
FROM voxpbx_origination_20261228 s
LEFT JOIN audit_plan_lookup p ON p.name=s.rate_group
LEFT JOIN pkg_prefix x ON x.prefix=CONVERT(s.code USING utf8mb3) COLLATE utf8mb3_uca1400_ai_ci
LEFT JOIN pkg_rate_rule r ON r.id_plan=p.id AND r.id_prefix=x.id
    AND r.caller_id_type='originating' AND r.caller_id=CONVERT(s.caller_id USING ascii) COLLATE ascii_bin
WHERE s.caller_id<>''
GROUP BY s.source_row,s.source_status;
ROLLBACK;
DROP TEMPORARY TABLE audit_plan_lookup;
