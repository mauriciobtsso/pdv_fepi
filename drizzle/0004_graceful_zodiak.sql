CREATE TABLE `sale_items` (
	`id` int AUTO_INCREMENT NOT NULL,
	`saleId` int NOT NULL,
	`productId` int NOT NULL,
	`titleSnapshot` varchar(255) NOT NULL,
	`unitPrice` decimal(12,2) NOT NULL,
	`quantity` int NOT NULL,
	`lineTotal` decimal(12,2) NOT NULL,
	CONSTRAINT `sale_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sale_payments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`saleId` int NOT NULL,
	`method` enum('cash','debit','credit','pix','other') NOT NULL,
	`amount` decimal(12,2) NOT NULL,
	`authorizationCode` varchar(120),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sale_payments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sales` (
	`id` int AUTO_INCREMENT NOT NULL,
	`receiptNumber` varchar(40) NOT NULL,
	`idempotencyKey` varchar(100) NOT NULL,
	`terminalId` int NOT NULL,
	`cashSessionId` int NOT NULL,
	`operatorId` int NOT NULL,
	`customerName` varchar(160),
	`subtotal` decimal(12,2) NOT NULL,
	`discount` decimal(12,2) NOT NULL,
	`total` decimal(12,2) NOT NULL,
	`status` enum('completed','cancelled') NOT NULL DEFAULT 'completed',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sales_id` PRIMARY KEY(`id`),
	CONSTRAINT `sales_receiptNumber_unique` UNIQUE(`receiptNumber`),
	CONSTRAINT `sales_idempotencyKey_unique` UNIQUE(`idempotencyKey`)
);
--> statement-breakpoint
CREATE INDEX `sale_items_sale_idx` ON `sale_items` (`saleId`);--> statement-breakpoint
CREATE INDEX `sale_items_product_idx` ON `sale_items` (`productId`);--> statement-breakpoint
CREATE INDEX `sale_payments_sale_idx` ON `sale_payments` (`saleId`);--> statement-breakpoint
CREATE INDEX `sales_cash_session_idx` ON `sales` (`cashSessionId`);--> statement-breakpoint
CREATE INDEX `sales_operator_idx` ON `sales` (`operatorId`);--> statement-breakpoint
CREATE INDEX `sales_created_idx` ON `sales` (`createdAt`);