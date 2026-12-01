ALTER TABLE `athlete_profiles` ADD `tier` text DEFAULT 'free' NOT NULL;--> statement-breakpoint
-- Players who were already using the app keep everything they had (schedule, reminders, check-ins, reports).
UPDATE `athlete_profiles` SET `tier` = 'self_directed';--> statement-breakpoint
-- Demo players, one per tier.
UPDATE `athlete_profiles` SET `tier` = 'goe_directed' WHERE `user_id` IN (SELECT `id` FROM `users` WHERE `email` = 'jordan@goe.test');--> statement-breakpoint
UPDATE `athlete_profiles` SET `tier` = 'free' WHERE `user_id` IN (SELECT `id` FROM `users` WHERE `email` = 'tom@goe.test');
