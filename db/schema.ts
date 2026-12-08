import { pgTable, text, integer, boolean, bigint, index, primaryKey, timestamp } from 'drizzle-orm/pg-core';

export const apps = pgTable('apps', {
  owner: text('owner').notNull(), id: text('id').notNull(), name: text('name').notNull(),
  domain: text('domain').notNull(), category: text('category').notNull(), color: text('color').notNull(),
  chainId: integer('chain_id').notNull(), description: text('description').notNull().default(''),
  builderCode: text('builder_code').notNull().default(''), archived: boolean('archived').notNull().default(false),
  createdAt: text('created_at').notNull(),
}, (t) => [primaryKey({ columns: [t.owner, t.id] })]);
export const workspaceSettings = pgTable('workspace_settings', {
  owner: text('owner').primaryKey(), name: text('name').notNull(), projectId: text('project_id').notNull().default(''),
  publicKey: text('public_key').notNull().default(''), region: text('region').notNull().default('us'),
  defaultDays: integer('default_days').notNull().default(30),
});
export const queryCache = pgTable('query_cache', {
  key: text('key').primaryKey(), payload: text('payload').notNull(), expiresAt: bigint('expires_at', { mode: 'number' }).notNull(),
}, (t) => [index('query_cache_expires_at_idx').on(t.expiresAt)]);

export const requestLimits = pgTable('request_limits', {
  owner: text('owner').notNull(),
  scope: text('scope').notNull(),
  used: integer('used').notNull(),
  resetAt: timestamp('reset_at', { withTimezone: true }).notNull(),
}, (t) => [primaryKey({ columns: [t.owner, t.scope] })]);
export const savedFunnels = pgTable('saved_funnels', {
  owner: text('owner').notNull(), id: text('id').notNull(), name: text('name').notNull(),
  steps: text('steps').notNull(), windowHours: integer('window_hours').notNull(),
  appId: text('app_id').notNull().default(''), createdAt: text('created_at').notNull(),
}, (t) => [primaryKey({ columns: [t.owner, t.id] })]);
