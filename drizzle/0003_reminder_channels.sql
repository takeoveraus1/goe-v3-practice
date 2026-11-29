ALTER TABLE `users` ADD `phone` text;--> statement-breakpoint
ALTER TABLE `v3_notification_prefs` ADD `email_on` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `v3_notification_prefs` ADD `sms_on` integer DEFAULT false NOT NULL;