CREATE TABLE `product_audit_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`productId` int NOT NULL,
	`actorId` int NOT NULL,
	`action` enum('created','updated') NOT NULL,
	`beforeData` text,
	`afterData` text NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `product_audit_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `products` (
	`id` int AUTO_INCREMENT NOT NULL,
	`title` varchar(255) NOT NULL,
	`author` varchar(255),
	`publisher` varchar(255),
	`category` varchar(120),
	`thematicArea` varchar(120),
	`bookProfile` varchar(120),
	`isbn` varchar(32),
	`ean` varchar(32),
	`sku` varchar(64),
	`barcode` varchar(64),
	`acquisitionCost` decimal(12,3) NOT NULL DEFAULT '0.000',
	`salePrice` decimal(12,2) NOT NULL DEFAULT '0.00',
	`stockTotal` int NOT NULL DEFAULT 0,
	`stockReserved` int NOT NULL DEFAULT 0,
	`stockConsigned` int NOT NULL DEFAULT 0,
	`origin` varchar(120),
	`location` varchar(120),
	`availability` enum('available','inactive') NOT NULL DEFAULT 'available',
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `products_id` PRIMARY KEY(`id`),
	CONSTRAINT `products_sku_unique` UNIQUE(`sku`)
);
--> statement-breakpoint
CREATE INDEX `product_audit_product_idx` ON `product_audit_log` (`productId`);--> statement-breakpoint
CREATE INDEX `product_audit_actor_idx` ON `product_audit_log` (`actorId`);--> statement-breakpoint
CREATE INDEX `products_title_idx` ON `products` (`title`);--> statement-breakpoint
CREATE INDEX `products_isbn_idx` ON `products` (`isbn`);--> statement-breakpoint
CREATE INDEX `products_barcode_idx` ON `products` (`barcode`);--> statement-breakpoint
CREATE INDEX `products_category_idx` ON `products` (`category`);