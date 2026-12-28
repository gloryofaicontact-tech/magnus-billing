-- Run with the MariaDB CLI on a disposable migrated database.
START TRANSACTION;
INSERT INTO pkg_plan (name) VALUES ('Rule test');
SET @plan = LAST_INSERT_ID();
INSERT INTO pkg_prefix (prefix,destination) VALUES ('000701','Test'),('000702','Restricted');
SET @prefix = LAST_INSERT_ID();
SET @restricted = (SELECT id FROM pkg_prefix WHERE prefix = '000702');
INSERT INTO pkg_trunk_group (name) VALUES ('Rule test');
SET @tg = LAST_INSERT_ID();
INSERT INTO pkg_rate (id_plan,id_prefix,id_trunk_group,rateinitial)
VALUES (@plan,@prefix,@tg,3);
INSERT INTO pkg_rate_rule
    (id_plan,id_prefix,id_trunk_group,caller_id_type,caller_id,effective_from,rateinitial)
VALUES
    (@plan,@prefix,@tg,'originating','00123','2027-01-01',2),
    (@plan,@prefix,@tg,'originating','00123','2027-02-01',1.5),
    (@plan,@prefix,@tg,'presented','00123','2027-01-01',1),
    (@plan,@prefix,@tg,'any','','2027-03-01',4),
    (@plan,@restricted,@tg,'originating','00456','2027-01-01',0.12);

DELIMITER //
BEGIN NOT ATOMIC
    DECLARE rejected INT DEFAULT 0;
    DECLARE CONTINUE HANDLER FOR 1062, 4025, 1452 SET rejected = rejected + 1;
    IF (SELECT COUNT(*) FROM pkg_rate_rule WHERE id_plan=@plan AND status=0) <> 5
       OR (SELECT COUNT(*) FROM pkg_rate WHERE id_plan=@plan) <> 1 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Unexpected default state';
    END IF;
    INSERT INTO pkg_rate_rule
        (id_plan,id_prefix,id_trunk_group,caller_id_type,caller_id,effective_from,rateinitial)
        VALUES (@plan,@prefix,@tg,'originating','00123','2027-01-01',9);
    UPDATE pkg_rate_rule SET caller_id='' WHERE id_prefix=@restricted;
    UPDATE pkg_rate_rule SET caller_id='*' WHERE id_prefix=@restricted;
    UPDATE pkg_rate_rule SET caller_id='001' WHERE id_plan=@plan AND caller_id_type='any';
    UPDATE pkg_rate_rule SET expires_at=effective_from WHERE id_prefix=@restricted;
    UPDATE pkg_rate_rule SET rateinitial=-1 WHERE id_prefix=@restricted;
    UPDATE pkg_rate_rule SET status=2 WHERE id_prefix=@restricted;
    UPDATE pkg_rate_rule SET id_plan=-1 WHERE id_prefix=@restricted;
    IF rejected <> 8 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Expected eight rejected writes';
    END IF;
END//
DELIMITER ;
ROLLBACK;
