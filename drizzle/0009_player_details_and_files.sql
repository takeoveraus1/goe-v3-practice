CREATE TABLE `player_details` (
	`athlete_id` text PRIMARY KEY NOT NULL,
	`date_of_birth` text,
	`based_in` text,
	`height_cm` integer,
	`hand` text,
	`positions` text DEFAULT '[]' NOT NULL,
	`school` text,
	`school_finish_year` integer,
	`team` text,
	`instagram` text,
	`x_handle` text,
	`highlights_url` text,
	`guardian_name` text,
	`guardian_phone` text,
	`guardian_email` text,
	`updated_at` integer,
	`updated_by` text,
	FOREIGN KEY (`athlete_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `player_files` (
	`id` text PRIMARY KEY NOT NULL,
	`athlete_id` text NOT NULL,
	`kind` text DEFAULT 'contacts' NOT NULL,
	`name` text NOT NULL,
	`content_type` text NOT NULL,
	`size` integer NOT NULL,
	`data` blob NOT NULL,
	`uploaded_by` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`athlete_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`uploaded_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `player_files_athlete_idx` ON `player_files` (`athlete_id`,`kind`);