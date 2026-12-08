CREATE TABLE `msi_plans` (
	`id` text PRIMARY KEY NOT NULL,
	`card_id` text NOT NULL,
	`transaction_id` text,
	`name` text NOT NULL,
	`total_cents` integer NOT NULL,
	`months` integer NOT NULL,
	`first_due` text NOT NULL,
	`category_id` text NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`deleted_at` text,
	FOREIGN KEY (`card_id`) REFERENCES `cards`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`transaction_id`) REFERENCES `transactions`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE no action
);
