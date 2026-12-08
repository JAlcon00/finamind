ALTER TABLE `cards` ADD `statement_cutoff` text;--> statement-breakpoint
ALTER TABLE `cards` ADD `fixed_payment` text DEFAULT 'no_interest' NOT NULL;--> statement-breakpoint
ALTER TABLE `cards` ADD `fixed_payment_cents` integer;--> statement-breakpoint
ALTER TABLE `cards` ADD `pay_from_account_id` text REFERENCES accounts(id);--> statement-breakpoint
ALTER TABLE `incomes` ADD `account_id` text REFERENCES accounts(id);