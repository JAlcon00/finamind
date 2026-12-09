ALTER TABLE `fixed_expenses` ADD `source` text;--> statement-breakpoint
ALTER TABLE `transactions` ADD `auto_charge_key` text;--> statement-breakpoint
UPDATE `fixed_expenses` SET `source` = 'payoff' WHERE `end_date` IS NOT NULL AND `end_date` = `anchor_date`;--> statement-breakpoint
UPDATE `fixed_expenses` SET `source` = 'msi' WHERE `source` IS NULL AND `card_id` IS NOT NULL AND `end_date` IS NOT NULL;--> statement-breakpoint
UPDATE `fixed_expenses` SET `source` = 'expense' WHERE `source` IS NULL;
