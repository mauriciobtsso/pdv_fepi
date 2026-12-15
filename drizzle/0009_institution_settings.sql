CREATE TABLE `institution_settings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`legalName` varchar(255) NOT NULL,
	`tradeName` varchar(255),
	`cnpj` varchar(14) NOT NULL,
	`cpf` varchar(11),
	`cep` varchar(8),
	`street` varchar(255),
	`number` varchar(20),
	`complement` varchar(120),
	`neighborhood` varchar(120),
	`city` varchar(120),
	`state` varchar(2),
	`phone` varchar(20),
	`email` varchar(320),
	`website` varchar(255),
	`instagram` varchar(120),
	`createdBy` int,
	`updatedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `institution_settings_id` PRIMARY KEY(`id`),
	CONSTRAINT `institution_settings_cnpj_unique` UNIQUE(`cnpj`)
);--> statement-breakpoint
CREATE INDEX `institution_settings_cnpj_idx` ON `institution_settings` (`cnpj`);
--> statement-breakpoint
INSERT INTO `institution_settings` (`legalName`, `tradeName`, `cnpj`, `cep`, `street`, `number`, `neighborhood`, `city`, `state`, `phone`, `email`, `website`, `instagram`)
VALUES ('Federacao espirita Piauiense', 'Livraria Ramiro Gama', '09590068000142', '64001280', 'R. Olavo Bilac', '1394', 'Centro (Sul)', 'Teresina', 'PI', '8632212500', 'fepi@fepiaui.org.br', 'www.fepiaui.org.br', '@fepiaui');
