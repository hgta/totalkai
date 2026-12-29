CREATE TABLE `community_bookmarks` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`content_id` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `community_users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`content_id`) REFERENCES `content_items`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `community_bookmarks_user_unique` ON `community_bookmarks` (`user_id`,`content_id`);--> statement-breakpoint
CREATE INDEX `community_bookmarks_user_idx` ON `community_bookmarks` (`user_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `community_comments` (
	`id` text PRIMARY KEY NOT NULL,
	`target_type` text NOT NULL,
	`target_id` text NOT NULL,
	`user_id` text NOT NULL,
	`parent_id` text,
	`body` text NOT NULL,
	`status` text DEFAULT 'in-review' NOT NULL,
	`edited_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `community_users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `community_comments_target_idx` ON `community_comments` (`target_type`,`target_id`,`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `community_comments_user_idx` ON `community_comments` (`user_id`,`status`);--> statement-breakpoint
CREATE INDEX `community_comments_parent_idx` ON `community_comments` (`parent_id`);--> statement-breakpoint
CREATE INDEX `community_comments_status_idx` ON `community_comments` (`status`,`created_at`);--> statement-breakpoint
CREATE TABLE `community_follows` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`target_type` text NOT NULL,
	`target_id` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `community_users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `community_follows_user_unique` ON `community_follows` (`user_id`,`target_type`,`target_id`);--> statement-breakpoint
CREATE INDEX `community_follows_target_idx` ON `community_follows` (`target_type`,`target_id`);--> statement-breakpoint
CREATE TABLE `community_reactions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`target_type` text NOT NULL,
	`target_id` text NOT NULL,
	`kind` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `community_users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `community_reactions_user_unique` ON `community_reactions` (`user_id`,`target_type`,`target_id`,`kind`);--> statement-breakpoint
CREATE INDEX `community_reactions_target_idx` ON `community_reactions` (`target_type`,`target_id`,`kind`);--> statement-breakpoint
CREATE TABLE `community_topics` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`dimension_id` text,
	`related_content_id` text,
	`status` text DEFAULT 'in-review' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `community_users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`related_content_id`) REFERENCES `content_items`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `community_topics_status_idx` ON `community_topics` (`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `community_topics_user_idx` ON `community_topics` (`user_id`,`status`);--> statement-breakpoint
CREATE INDEX `community_topics_dimension_idx` ON `community_topics` (`dimension_id`,`status`);--> statement-breakpoint
CREATE TABLE `community_votes` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`assistant_id` text NOT NULL,
	`dim_id` text NOT NULL,
	`score` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `community_users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`assistant_id`) REFERENCES `content_items`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `community_votes_user_unique` ON `community_votes` (`user_id`,`assistant_id`,`dim_id`);--> statement-breakpoint
CREATE INDEX `community_votes_assistant_idx` ON `community_votes` (`assistant_id`,`dim_id`);