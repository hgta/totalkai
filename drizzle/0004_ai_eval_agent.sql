CREATE TABLE `agent_eval_run_items` (
	`id` text PRIMARY KEY NOT NULL,
	`run_id` text NOT NULL,
	`case_index` integer NOT NULL,
	`title` text NOT NULL,
	`prompt` text NOT NULL,
	`model_output` text NOT NULL,
	`score` real,
	`passed` integer DEFAULT 0 NOT NULL,
	`reason` text,
	`error` text,
	`duration_ms` integer NOT NULL,
	`prompt_tokens` integer NOT NULL,
	`completion_tokens` integer NOT NULL,
	FOREIGN KEY (`run_id`) REFERENCES `agent_eval_runs`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `agent_eval_run_items_run_case_idx` ON `agent_eval_run_items` (`run_id`,`case_index`);--> statement-breakpoint
CREATE TABLE `agent_eval_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`connection_id` text NOT NULL,
	`connection_name` text NOT NULL,
	`scoring_mode` text NOT NULL,
	`status` text NOT NULL,
	`total` integer NOT NULL,
	`completed` integer NOT NULL,
	`failed` integer NOT NULL,
	`pass_rate` integer NOT NULL,
	`average_score` real NOT NULL,
	`total_duration_ms` integer NOT NULL,
	`total_tokens` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `community_users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `agent_eval_runs_user_created_idx` ON `agent_eval_runs` (`user_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `agent_model_connections` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_user_id` text,
	`name` text NOT NULL,
	`provider_type` text NOT NULL,
	`base_url` text NOT NULL,
	`model_id` text NOT NULL,
	`api_key_cipher` text NOT NULL,
	`api_key_mask` text NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`last_checked_at` integer,
	`last_error` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`owner_user_id`) REFERENCES `community_users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `agent_model_connections_owner_created_idx` ON `agent_model_connections` (`owner_user_id`,`created_at`);