ALTER TABLE `product_audit_log` MODIFY COLUMN `action` enum('created','updated','deleted') NOT NULL;
