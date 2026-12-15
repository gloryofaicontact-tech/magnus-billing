CREATE TABLE IF NOT EXISTS `pkg_callerid_group` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL,
  `description` VARCHAR(255) DEFAULT NULL,
  `status` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8;

ALTER TABLE `pkg_callerid`
  ADD COLUMN IF NOT EXISTS `id_callerid_group` INT DEFAULT NULL;

ALTER TABLE `pkg_sip`
  ADD COLUMN IF NOT EXISTS `id_callerid_group` INT DEFAULT NULL;

INSERT INTO `pkg_module` (`id_module`, `text`, `module`, `icon_cls`, `priority`)
SELECT `id_module`, 't(\'Caller ID Groups\')', 'calleridGroup', 'x-fa fa-list', 99
FROM `pkg_module`
WHERE `module` = 'callerid'
  AND NOT EXISTS (SELECT 1 FROM `pkg_module` WHERE `module` = 'calleridGroup')
LIMIT 1;

INSERT INTO `pkg_group_module` (`id_group`, `id_module`, `action`, `show_menu`, `createShortCut`, `createQuickStart`)
SELECT 1, m.`id`, 'crud', 1, 0, 0
FROM `pkg_module` m
WHERE m.`module` = 'calleridGroup'
  AND NOT EXISTS (
    SELECT 1 FROM `pkg_group_module` gm WHERE gm.`id_group` = 1 AND gm.`id_module` = m.`id`
  );
