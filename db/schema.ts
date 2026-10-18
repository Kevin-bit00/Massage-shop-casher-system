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
