CREATE TABLE `access_audit_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int,
	`action` varchar(80) NOT NULL,
	`success` int NOT NULL,
	`ipAddress` varchar(64),
	`userAgent` varchar(512),
	`details` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `access_audit_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `operator_invites` (
	`id` int AUTO_INCREMENT NOT NULL,
	`email` varchar(320) NOT NULL,
	`tokenHash` varchar(64) NOT NULL,
	`profileId` int NOT NULL,
	`invitedBy` int NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`usedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `operator_invites_id` PRIMARY KEY(`id`),
	CONSTRAINT `operator_invites_tokenHash_unique` UNIQUE(`tokenHash`)
);
--> statement-breakpoint
CREATE TABLE `permissions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(100) NOT NULL,
	`label` varchar(160) NOT NULL,
	`module` varchar(80) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `permissions_id` PRIMARY KEY(`id`),
	CONSTRAINT `permissions_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `profile_permissions` (
	`profileId` int NOT NULL,
	`permissionId` int NOT NULL,
	CONSTRAINT `profile_permissions_profileId_permissionId_pk` PRIMARY KEY(`profileId`,`permissionId`)
);
--> statement-breakpoint
CREATE TABLE `profiles` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(64) NOT NULL,
	`name` varchar(120) NOT NULL,
	`description` varchar(255),
	`isSystem` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `profiles_id` PRIMARY KEY(`id`),
	CONSTRAINT `profiles_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `user_profiles` (
	`userId` int NOT NULL,
	`profileId` int NOT NULL,
	`assignedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `user_profiles_userId_profileId_pk` PRIMARY KEY(`userId`,`profileId`)
);
--> statement-breakpoint
ALTER TABLE `users` ADD `status` enum('active','suspended') DEFAULT 'active' NOT NULL;--> statement-breakpoint
CREATE INDEX `access_audit_user_idx` ON `access_audit_log` (`userId`);--> statement-breakpoint
CREATE INDEX `access_audit_created_idx` ON `access_audit_log` (`createdAt`);--> statement-breakpoint
CREATE INDEX `operator_invites_email_idx` ON `operator_invites` (`email`);--> statement-breakpoint
CREATE INDEX `user_profiles_user_idx` ON `user_profiles` (`userId`);