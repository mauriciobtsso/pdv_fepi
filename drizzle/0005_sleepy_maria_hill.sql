CREATE TABLE `sale_adjustment_items` (
	`id` int AUTO_INCREMENT NOT NULL,
	`adjustmentId` int NOT NULL,
	`saleItemId` int,
	`productId` int NOT NULL,
	`titleSnapshot` varchar(255) NOT NULL,
	`quantity` int NOT NULL,
	`unitPrice` decimal(12,2) NOT NULL,
	`direction` enum('returned','replacement') NOT NULL,
	CONSTRAINT `sale_adjustment_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sale_adjustments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`saleId` int NOT NULL,
	`idempotencyKey` varchar(100) NOT NULL,
	`operation` enum('cancel','refund','return','exchange') NOT NULL,
	`operatorId` int NOT NULL,
	`amount` decimal(12,2) NOT NULL,
	`reason` varchar(500) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sale_adjustments_id` PRIMARY KEY(`id`),
	CONSTRAINT `sale_adjustments_idempotencyKey_unique` UNIQUE(`idempotencyKey`)
);
--> statement-breakpoint
ALTER TABLE `sales` MODIFY COLUMN `status` enum('completed','cancelled','partially_refunded','refunded') NOT NULL DEFAULT 'completed';--> statement-breakpoint
CREATE INDEX `sale_adjustment_items_adjustment_idx` ON `sale_adjustment_items` (`adjustmentId`);--> statement-breakpoint
CREATE INDEX `sale_adjustment_items_product_idx` ON `sale_adjustment_items` (`productId`);--> statement-breakpoint
CREATE INDEX `sale_adjustments_sale_idx` ON `sale_adjustments` (`saleId`);--> statement-breakpoint
CREATE INDEX `sale_adjustments_operator_idx` ON `sale_adjustments` (`operatorId`);