CREATE TABLE `shop_records` (
	`collection` text NOT NULL,
	`id` text NOT NULL,
	`data` text NOT NULL,
	PRIMARY KEY(`collection`, `id`)
);
--> statement-breakpoint
ALTER TABLE `shop_state` ADD `write_token` text;