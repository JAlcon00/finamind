ALTER TABLE `cards` ADD `balance_as_of` text;--> statement-breakpoint
UPDATE `cards` SET `balance_as_of` = date(`created_at`, '-6 hours') WHERE `statement_cutoff` IS NOT NULL AND date(`created_at`, '-6 hours') > `statement_cutoff`;
