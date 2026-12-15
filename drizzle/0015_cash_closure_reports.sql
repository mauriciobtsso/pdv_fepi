CREATE TABLE `cash_closure_reports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`cashSessionId` int NOT NULL,
	`terminalId` int NOT NULL,
	`closedBy` int NOT NULL,
	`expectedCash` decimal(12,2) NOT NULL,
	`expectedDebit` decimal(12,2) NOT NULL,
	`expectedCredit` decimal(12,2) NOT NULL,
	`expectedPix` decimal(12,2) NOT NULL,
	`expectedOther` decimal(12,2) NOT NULL,
	`expectedTotal` decimal(12,2) NOT NULL,
	`countedCash` decimal(12,2) NOT NULL,
	`countedDebit` decimal(12,2) NOT NULL,
	`countedCredit` decimal(12,2) NOT NULL,
	`countedPix` decimal(12,2) NOT NULL,
	`countedOther` decimal(12,2) NOT NULL,
	`countedTotal` decimal(12,2) NOT NULL,
	`differenceTotal` decimal(12,2) NOT NULL,
	`closingNotes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cash_closure_reports_id` PRIMARY KEY(`id`),
	CONSTRAINT `cash_closure_reports_cashSessionId_unique` UNIQUE(`cashSessionId`)
);
--> statement-breakpoint
CREATE INDEX `cash_closure_terminal_idx` ON `cash_closure_reports` (`terminalId`);
--> statement-breakpoint
CREATE INDEX `cash_closure_closed_by_idx` ON `cash_closure_reports` (`closedBy`);
