CREATE TABLE `cash_sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`terminalId` int NOT NULL,
	`openedBy` int NOT NULL,
	`openingAmount` decimal(12,2) NOT NULL,
	`openedAt` timestamp NOT NULL DEFAULT (now()),
	`status` enum('open','closed') NOT NULL DEFAULT 'open',
	`closedBy` int,
	`closingAmount` decimal(12,2),
	`closedAt` timestamp,
	`closingNotes` text,
	CONSTRAINT `cash_sessions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `pos_terminals` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(32) NOT NULL,
	`name` varchar(120) NOT NULL,
	`location` varchar(160),
	`status` enum('active','inactive') NOT NULL DEFAULT 'active',
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `pos_terminals_id` PRIMARY KEY(`id`),
	CONSTRAINT `pos_terminals_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE INDEX `cash_sessions_terminal_idx` ON `cash_sessions` (`terminalId`);--> statement-breakpoint
CREATE INDEX `cash_sessions_status_idx` ON `cash_sessions` (`status`);--> statement-breakpoint
CREATE INDEX `pos_terminals_status_idx` ON `pos_terminals` (`status`);