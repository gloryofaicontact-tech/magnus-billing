ALTER TABLE `pkg_callerid_group`
  ADD COLUMN IF NOT EXISTS `outbound_numbers` MEDIUMTEXT DEFAULT NULL;
