-- Independent of pkg_rate: a restricted destination may have no public tariff.
-- Existing SearchTariff callers continue to see only pkg_rate.
CREATE TABLE IF NOT EXISTS pkg_rate_rule (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_plan INT NOT NULL,
    id_prefix INT NOT NULL,
    id_trunk_group INT NOT NULL,
    caller_id_type ENUM('any','originating','presented') NOT NULL,
    caller_id VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    effective_from DATETIME NOT NULL COMMENT 'Inclusive UTC',
    expires_at DATETIME DEFAULT NULL COMMENT 'Exclusive UTC',
    priority SMALLINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Higher wins within a match type',
    status TINYINT NOT NULL DEFAULT 0 COMMENT '0 disabled, 1 enabled',
    rateinitial DECIMAL(15,6) NOT NULL COMMENT 'Selling price per minute',
    initblock INT UNSIGNED NOT NULL DEFAULT 1,
    billingblock INT UNSIGNED NOT NULL DEFAULT 1,
    connectcharge DECIMAL(15,5) NOT NULL DEFAULT 0,
    disconnectcharge DECIMAL(15,5) NOT NULL DEFAULT 0,
    additional_grace INT UNSIGNED NOT NULL DEFAULT 0,
    minimal_time_charge INT UNSIGNED NOT NULL DEFAULT 0,
    package_offer SMALLINT NOT NULL DEFAULT 0,
    destination VARCHAR(160) DEFAULT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_rate_rule_version
        (id_plan, id_prefix, caller_id_type, caller_id, effective_from),
    KEY ix_rate_rule_lookup
        (id_plan, id_prefix, status, caller_id_type, caller_id, effective_from),
    CONSTRAINT fk_rate_rule_plan FOREIGN KEY (id_plan) REFERENCES pkg_plan (id),
    CONSTRAINT fk_rate_rule_prefix FOREIGN KEY (id_prefix) REFERENCES pkg_prefix (id),
    CONSTRAINT fk_rate_rule_trunk_group FOREIGN KEY (id_trunk_group) REFERENCES pkg_trunk_group (id),
    CONSTRAINT ck_rate_rule_identity CHECK (
        (caller_id_type = 'any' AND OCTET_LENGTH(caller_id) = 0)
        OR (caller_id_type IN ('originating','presented')
            AND OCTET_LENGTH(caller_id) > 0 AND caller_id NOT REGEXP '[^0-9]')
    ),
    CONSTRAINT ck_rate_rule_dates CHECK (expires_at IS NULL OR expires_at > effective_from),
    CONSTRAINT ck_rate_rule_status CHECK (status IN (0,1)),
    CONSTRAINT ck_rate_rule_prices CHECK (
        rateinitial >= 0 AND connectcharge >= 0 AND disconnectcharge >= 0
    )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
