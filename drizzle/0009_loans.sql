CREATE TABLE `loans` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`kind` text DEFAULT 'personal' NOT NULL,
	`balance_cents` integer NOT NULL,
	`balance_date` text NOT NULL,
	`payment_cents` integer NOT NULL,
	`annual_rate_bp` integer,
	`next_payment_date` text NOT NULL,
	`category_id` text NOT NULL,
	`pay_from_account_id` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`deleted_at` text,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`pay_from_account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action
);
