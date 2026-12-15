CREATE TABLE `payment_reversals` (
	`id` int AUTO_INCREMENT NOT NULL,
	`paymentId` int NOT NULL,
	`adjustmentId` int,
	`amount` decimal(12,2) NOT NULL,
	`status` enum('pending_provider','completed','failed') NOT NULL DEFAULT 'pending_provider',
	`providerReference` varchar(160),
	`reason` varchar(500) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `payment_reversals_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `sale_payments` ADD `installments` int DEFAULT 1 NOT NULL;--> statement-breakpoint
CREATE INDEX `payment_reversals_payment_idx` ON `payment_reversals` (`paymentId`);--> statement-breakpoint
CREATE INDEX `payment_reversals_adjustment_idx` ON `payment_reversals` (`adjustmentId`);