ALTER TABLE `operator_invites` ADD COLUMN `revokedAt` timestamp;
--> statement-breakpoint
CREATE INDEX `operator_invites_revoked_idx` ON `operator_invites` (`revokedAt`);
