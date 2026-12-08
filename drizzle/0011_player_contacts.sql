CREATE TABLE `player_contacts` (
	`id` text PRIMARY KEY NOT NULL,
	`athlete_id` text NOT NULL,
	`name` text NOT NULL,
	`role` text,
	`organization` text,
	`level` text,
	`email` text,
	`phone` text,
	`social` text,
	`how_met` text,
	`last_contact` text,
	`next_step` text,
	`notes` text,
	`source_file_id` text,
	`created_by` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer,
	`updated_by` text,
	FOREIGN KEY (`athlete_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`source_file_id`) REFERENCES `player_files`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `player_contacts_athlete_idx` ON `player_contacts` (`athlete_id`);--> statement-breakpoint
CREATE INDEX `player_contacts_file_idx` ON `player_contacts` (`source_file_id`);