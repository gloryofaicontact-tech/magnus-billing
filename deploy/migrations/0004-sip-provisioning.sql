CREATE TABLE IF NOT EXISTS `pkg_sip_provisioning` (
  `token_hash` CHAR(64) CHARACTER SET ascii NOT NULL,
  `id_sip` INT NOT NULL,
  `expires_at` DATETIME NOT NULL,
  PRIMARY KEY (`token_hash`),
  KEY (`expires_at`),
  FOREIGN KEY (`id_sip`) REFERENCES `pkg_sip` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB;
