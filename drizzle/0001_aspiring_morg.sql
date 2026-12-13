CREATE TABLE `assistant_profiles` (
	`content_id` text PRIMARY KEY NOT NULL,
	`vendor` text,
	`entry_url` text,
	`capability` text,
	`summary` text,
	FOREIGN KEY (`content_id`) REFERENCES `content_items`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `assistant_scores` (
	`id` text PRIMARY KEY NOT NULL,
	`assistant_id` text,
	`dim_id` text,
	`score` integer,
	`evidence` text,
	FOREIGN KEY (`assistant_id`) REFERENCES `assistant_profiles`(`content_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `assistant_scores_assistant_dim_unique` ON `assistant_scores` (`assistant_id`,`dim_id`);--> statement-breakpoint
CREATE TABLE `review_articles` (
	`content_id` text PRIMARY KEY NOT NULL,
	`body` text,
	`related_assistants` text,
	`related_dimensions` text,
	FOREIGN KEY (`content_id`) REFERENCES `content_items`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `wiki_entries` (
	`content_id` text PRIMARY KEY NOT NULL,
	`dimension` text,
	`method` text,
	`scenario` text,
	`term` text,
	`body` text,
	FOREIGN KEY (`content_id`) REFERENCES `content_items`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `content_items` ADD `summary` text;--> statement-breakpoint
ALTER TABLE `content_items` ADD `tags` text;--> statement-breakpoint
ALTER TABLE `content_items` ADD `source` text;--> statement-breakpoint
ALTER TABLE `content_items` ADD `data_date` integer;--> statement-breakpoint
ALTER TABLE `content_items` ADD `ai_generated` integer;--> statement-breakpoint
ALTER TABLE `content_items` ADD `demo` integer;