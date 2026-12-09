CREATE TABLE `achievements` (
	`key` text PRIMARY KEY NOT NULL,
	`unlocked_at` text NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
