CREATE TABLE `shop_snapshot_records` (
	`snapshot_id` text NOT NULL,
	`collection` text NOT NULL,
	`id` text NOT NULL,
	`data` text NOT NULL,
	PRIMARY KEY(`snapshot_id`, `collection`, `id`)
);
--> statement-breakpoint
CREATE TABLE `shop_snapshots` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`kind` text NOT NULL,
	`revision` integer NOT NULL,
	`meta` text NOT NULL,
	`write_token` text NOT NULL
);
