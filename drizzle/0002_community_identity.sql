CREATE TABLE `community_users` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`username` text NOT NULL,
	`nickname` text NOT NULL,
	`password_hash` text NOT NULL,
	`avatar_seed` text NOT NULL,
	`bio` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `community_users_email_unique` ON `community_users` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `community_users_username_unique` ON `community_users` (`username`);--> statement-breakpoint
CREATE TABLE `community_sessions` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `community_users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `community_sessions_user_idx` ON `community_sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `community_sessions_expires_idx` ON `community_sessions` (`expires_at`);
