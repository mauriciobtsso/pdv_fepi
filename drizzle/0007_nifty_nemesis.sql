ALTER TABLE `cash_sessions` ADD `sessionKey` varchar(64);--> statement-breakpoint
UPDATE `cash_sessions` SET `sessionKey` = UUID() WHERE `sessionKey` IS NULL;--> statement-breakpoint
ALTER TABLE `cash_sessions` MODIFY `sessionKey` varchar(64) NOT NULL;--> statement-breakpoint
ALTER TABLE `cash_sessions` ADD `lastHeartbeatAt` timestamp DEFAULT (now()) NOT NULL;--> statement-breakpoint
ALTER TABLE `cash_sessions` ADD CONSTRAINT `cash_sessions_sessionKey_unique` UNIQUE(`sessionKey`);