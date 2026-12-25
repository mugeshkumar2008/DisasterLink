import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const offlineTransactions = pgTable('offline_transactions', {
  id: serial('id').primaryKey(),
  ownerUid: text('owner_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  txId: text('tx_id').notNull().unique(),
  nonce: text('nonce').notNull(),
  senderId: text('sender_id').notNull(),
  senderName: text('sender_name').notNull(),
  receiverId: text('receiver_id').notNull(),
  receiverName: text('receiver_name').notNull(),
  amount: integer('amount').notNull(),
  note: text('note').notNull(),
  txTimestamp: text('tx_timestamp').notNull(),
  signature: text('signature').notNull(),
  payloadHash: text('payload_hash').notNull(),
  channel: text('channel').notNull(),
  syncStatus: text('sync_status').notNull().default('synced'),
  conflictReason: text('conflict_reason'),
  isSimulated: boolean('is_simulated').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const sosMessages = pgTable('sos_messages', {
  id: serial('id').primaryKey(),
  ownerUid: text('owner_uid').references(() => users.uid, { onDelete: 'set null' }),
  msgId: text('msg_id').notNull().unique(),
  userId: text('user_id').notNull(),
  userName: text('user_name').notNull(),
  category: text('category').notNull(),
  details: text('details').notNull(),
  latitude: doublePrecision('latitude'),
  longitude: doublePrecision('longitude'),
  gpsAccuracy: doublePrecision('gps_accuracy'),
  gpsSource: text('gps_source').notNull(),
  msgTimestamp: text('msg_timestamp').notNull(),
  signature: text('signature').notNull(),
  transport: text('transport').notNull(),
  relayHops: integer('relay_hops').notNull().default(0),
  relayedBy: jsonb('relayed_by').$type<string[]>().notNull().default([]),
  syncStatus: text('sync_status').notNull().default('synced'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const chargingProviders = pgTable('charging_providers', {
  id: serial('id').primaryKey(),
  ownerUid: text('owner_uid').references(() => users.uid, { onDelete: 'set null' }),
  providerId: text('provider_id').notNull().unique(),
  providerName: text('provider_name').notNull(),
  batteryPercent: integer('battery_percent'),
  shareBattery: boolean('share_battery').notNull().default(true),
  status: text('status').notNull(),
  connectors: jsonb('connectors').$type<string[]>().notNull().default([]),
  distanceMeters: integer('distance_meters').notNull().default(0),
  locationLabel: text('location_label').notNull(),
  latitude: doublePrecision('latitude').notNull(),
  longitude: doublePrecision('longitude').notNull(),
  isSimulated: boolean('is_simulated').notNull().default(false),
  updatedAt: text('updated_at').notNull(),
});

export const chargingRequests = pgTable('charging_requests', {
  id: serial('id').primaryKey(),
  ownerUid: text('owner_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  requestId: text('request_id').notNull().unique(),
  requesterId: text('requester_id').notNull(),
  requesterName: text('requester_name').notNull(),
  requesterBatteryPercent: integer('requester_battery_percent').notNull(),
  providerId: text('provider_id').notNull(),
  providerName: text('provider_name').notNull(),
  connectorNeeded: text('connector_needed').notNull(),
  urgencyNote: text('urgency_note').notNull(),
  distanceMeters: integer('distance_meters').notNull(),
  status: text('status').notNull(),
  reqTimestamp: text('req_timestamp').notNull(),
  syncStatus: text('sync_status').notNull().default('synced'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  transactions: many(offlineTransactions),
  sosMessages: many(sosMessages),
  chargingProviders: many(chargingProviders),
  chargingRequests: many(chargingRequests),
}));

export const offlineTransactionsRelations = relations(offlineTransactions, ({ one }) => ({
  owner: one(users, {
    fields: [offlineTransactions.ownerUid],
    references: [users.uid],
  }),
}));

export const sosMessagesRelations = relations(sosMessages, ({ one }) => ({
  owner: one(users, {
    fields: [sosMessages.ownerUid],
    references: [users.uid],
  }),
}));

export const chargingProvidersRelations = relations(chargingProviders, ({ one }) => ({
  owner: one(users, {
    fields: [chargingProviders.ownerUid],
    references: [users.uid],
  }),
}));

export const chargingRequestsRelations = relations(chargingRequests, ({ one }) => ({
  owner: one(users, {
    fields: [chargingRequests.ownerUid],
    references: [users.uid],
  }),
}));
