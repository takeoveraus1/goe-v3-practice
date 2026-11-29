CREATE TABLE `v3_notification_prefs` (
	`athlete_id` text PRIMARY KEY NOT NULL,
	`mode` text DEFAULT 'per_session' NOT NULL,
	`updated_at` integer,
	FOREIGN KEY (`athlete_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `v3_notifications` (
	`id` text PRIMARY KEY NOT NULL,
	`athlete_id` text NOT NULL,
	`kind` text NOT NULL,
	`channel` text NOT NULL,
	`dedupe_key` text NOT NULL,
	`session_ids` text DEFAULT '[]' NOT NULL,
	`subject` text NOT NULL,
	`body_text` text NOT NULL,
	`link_url` text,
	`status` text DEFAULT 'pending' NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`last_error` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`sent_at` integer,
	FOREIGN KEY (`athlete_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `v3_notifications_dedupe_idx` ON `v3_notifications` (`dedupe_key`);--> statement-breakpoint
CREATE INDEX `v3_notifications_status_idx` ON `v3_notifications` (`status`);--> statement-breakpoint
CREATE TABLE `v3_session_hours` (
	`session_id` text NOT NULL,
	`category_id` text NOT NULL,
	`hours` real NOT NULL,
	PRIMARY KEY(`session_id`, `category_id`),
	FOREIGN KEY (`session_id`) REFERENCES `v3_sessions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`category_id`) REFERENCES `v3_categories`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `v3_session_logs` (
	`session_id` text PRIMARY KEY NOT NULL,
	`completed` integer NOT NULL,
	`how_it_went` text,
	`feeling` integer,
	`confidence` integer,
	`notes` text,
	`logged_at` integer NOT NULL,
	`updated_at` integer,
	FOREIGN KEY (`session_id`) REFERENCES `v3_sessions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `v3_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`athlete_id` text NOT NULL,
	`block_id` text,
	`series_id` text,
	`date` text NOT NULL,
	`start_time` text NOT NULL,
	`end_time` text NOT NULL,
	`type` text NOT NULL,
	`title` text,
	`planned_category_ids` text DEFAULT '[]' NOT NULL,
	`created_by` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer,
	FOREIGN KEY (`athlete_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`block_id`) REFERENCES `v3_blocks`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `v3_sessions_athlete_date_idx` ON `v3_sessions` (`athlete_id`,`date`);--> statement-breakpoint
CREATE INDEX `v3_sessions_series_idx` ON `v3_sessions` (`series_id`);--> statement-breakpoint
ALTER TABLE `users` ADD `time_zone` text;