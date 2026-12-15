CREATE TABLE `product_import_reports` (
  `id` int AUTO_INCREMENT NOT NULL,
  `actorId` int NOT NULL,
  `sourceName` varchar(255),
  `createdCount` int NOT NULL DEFAULT 0,
  `updatedCount` int NOT NULL DEFAULT 0,
  `ignoredCount` int NOT NULL DEFAULT 0,
  `errorCount` int NOT NULL DEFAULT 0,
  `details` text NOT NULL,
  `createdAt` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `product_import_reports_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `product_import_reports_actor_idx` ON `product_import_reports` (`actorId`);
--> statement-breakpoint
CREATE INDEX `product_import_reports_created_idx` ON `product_import_reports` (`createdAt`);
--> statement-breakpoint
ALTER TABLE `product_audit_log` MODIFY COLUMN `action` enum('created','updated','deleted') NOT NULL;
