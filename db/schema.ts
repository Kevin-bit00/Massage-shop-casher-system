import { sqliteTable, integer, text, primaryKey } from 'drizzle-orm/sqlite-core';
export const shopState = sqliteTable('shop_state', {
  id: integer('id').primaryKey(),
  revision: integer('revision').notNull().default(0),
  data: text('data').notNull(),
  writeToken: text('write_token'),
});
export const shopRecords = sqliteTable('shop_records', {
  collection: text('collection').notNull(),
  id: text('id').notNull(),
  data: text('data').notNull(),
}, table => [primaryKey({columns:[table.collection,table.id]})]);

export const shopSessions = sqliteTable('shop_sessions', {
  tokenHash: text('token_hash').primaryKey(),
  username: text('username').notNull(),
  expiresAt: integer('expires_at').notNull(),
});

export const shopLoginLimits = sqliteTable('shop_login_limits', {
  id: integer('id').primaryKey(),
  attempts: integer('attempts').notNull(),
  resetAt: integer('reset_at').notNull(),
});

export const shopSnapshots = sqliteTable('shop_snapshots', {
  id: text('id').primaryKey(),
  createdAt: integer('created_at').notNull(),
  kind: text('kind').notNull(),
  revision: integer('revision').notNull(),
  meta: text('meta').notNull(),
  writeToken: text('write_token').notNull(),
});
export const shopSnapshotRecords = sqliteTable('shop_snapshot_records', {
  snapshotId: text('snapshot_id').notNull(),
  collection: text('collection').notNull(),
  id: text('id').notNull(),
  data: text('data').notNull(),
}, table => [primaryKey({columns:[table.snapshotId,table.collection,table.id]})]);
