import { desc, eq, or } from 'drizzle-orm';
import { db } from './index.ts';
import {
  chargingProviders,
  chargingRequests,
  offlineTransactions,
  sosMessages,
  users,
} from './schema.ts';
import type {
  ChargingProviderNode,
  ChargingRequest,
  EmergencyCategory,
  OfflineTransaction,
  SOSMessage,
  SyncBatchPayload,
  SyncBatchResponse,
  SyncStatus,
  TransportChannel,
} from '../types/disasterlink.ts';

function sanitizeDbError(context: string, error: unknown): Error {
  console.error(`[DB] ${context}:`, error);
  return new Error('Database operation failed. Please try again later.', { cause: error });
}

export async function upsertUser(uid: string, email: string, displayName = '') {
  try {
    const [row] = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          ...(displayName ? { displayName } : {}),
          updatedAt: new Date(),
        },
      })
      .returning();
    return row;
  } catch (error) {
    throw sanitizeDbError('upsertUser', error);
  }
}

export async function seedInitialDisasterDataIfEmpty(): Promise<void> {
  try {
    const existingSos = await db.select({ id: sosMessages.id }).from(sosMessages).limit(1);
    const existingProviders = await db
      .select({ id: chargingProviders.id })
      .from(chargingProviders)
      .limit(1);

    const now = Date.now();

    if (existingSos.length === 0) {
      await db
        .insert(sosMessages)
        .values([
          {
            ownerUid: null,
            msgId: 'SOS-CLOUD-901',
            userId: 'DL-7821-KAVYA',
            userName: 'Kavya Menon',
            category: 'medical',
            details:
              'Insulin supply critically low at Sector 4 Community Hall. 2 elderly citizens present.',
            latitude: 12.9742,
            longitude: 77.5968,
            gpsAccuracy: 18,
            gpsSource: 'simulated_gps',
            msgTimestamp: new Date(now - 24 * 60_000).toISOString(),
            signature: 'SIM-ECDSA-CLOUD-901',
            transport: 'cloud_internet',
            relayHops: 2,
            relayedBy: ['DL-3104-ROHAN'],
            syncStatus: 'synced',
          },
          {
            ownerUid: null,
            msgId: 'SOS-CLOUD-902',
            userId: 'DL-4412-ARJUN',
            userName: 'Arjun Patel',
            category: 'safe',
            details: 'Reached St. Xavier Relief Camp with family. Drinking water available.',
            latitude: 12.9685,
            longitude: 77.5892,
            gpsAccuracy: 14,
            gpsSource: 'simulated_gps',
            msgTimestamp: new Date(now - 42 * 60_000).toISOString(),
            signature: 'SIM-ECDSA-CLOUD-902',
            transport: 'cloud_internet',
            relayHops: 1,
            relayedBy: [],
            syncStatus: 'synced',
          },
        ])
        .onConflictDoNothing({ target: sosMessages.msgId });
    }

    if (existingProviders.length === 0) {
      await db
        .insert(chargingProviders)
        .values([
          {
            ownerUid: null,
            providerId: 'DL-5502-MEERA',
            providerName: 'Dr. Meera Nair',
            batteryPercent: 92,
            shareBattery: true,
            status: 'available',
            connectors: ['USB-C PD (20W)', '20,000mAh Power Bank'],
            distanceMeters: 140,
            locationLabel: 'Ward 7 Medical Tent',
            latitude: 12.9729,
            longitude: 77.5951,
            isSimulated: true,
            updatedAt: new Date(now - 8 * 60_000).toISOString(),
          },
          {
            ownerUid: null,
            providerId: 'DL-3104-ROHAN',
            providerName: 'Rohan Verma (Civil Defense)',
            batteryPercent: 84,
            shareBattery: true,
            status: 'available',
            connectors: ['USB-C', 'Lightning', 'Solar Battery Pack'],
            distanceMeters: 290,
            locationLabel: 'Metro Pillar 42 Shelter',
            latitude: 12.9701,
            longitude: 77.5978,
            isSimulated: true,
            updatedAt: new Date(now - 15 * 60_000).toISOString(),
          },
        ])
        .onConflictDoNothing({ target: chargingProviders.providerId });
    }
  } catch (error) {
    throw sanitizeDbError('seedInitialDisasterDataIfEmpty', error);
  }
}

function mapTransactionRow(row: typeof offlineTransactions.$inferSelect): OfflineTransaction {
  return {
    txId: row.txId,
    nonce: row.nonce,
    senderId: row.senderId,
    senderName: row.senderName,
    receiverId: row.receiverId,
    receiverName: row.receiverName,
    amount: row.amount,
    note: row.note,
    timestamp: row.txTimestamp,
    signature: row.signature,
    payloadHash: row.payloadHash,
    channel: row.channel as OfflineTransaction['channel'],
    syncStatus: row.syncStatus as SyncStatus,
    conflictReason: row.conflictReason ?? undefined,
    isSimulated: true,
  };
}

function mapSosRow(row: typeof sosMessages.$inferSelect): SOSMessage {
  return {
    msgId: row.msgId,
    userId: row.userId,
    userName: row.userName,
    category: row.category as EmergencyCategory,
    details: row.details,
    latitude: row.latitude,
    longitude: row.longitude,
    gpsAccuracy: row.gpsAccuracy,
    gpsSource: row.gpsSource as SOSMessage['gpsSource'],
    timestamp: row.msgTimestamp,
    signature: row.signature,
    transport: row.transport as TransportChannel,
    relayHops: row.relayHops,
    relayedBy: Array.isArray(row.relayedBy) ? row.relayedBy : [],
    syncStatus: row.syncStatus as SyncStatus,
  };
}

function mapProviderRow(row: typeof chargingProviders.$inferSelect): ChargingProviderNode {
  return {
    providerId: row.providerId,
    providerName: row.providerName,
    batteryPercent: row.batteryPercent,
    shareBattery: row.shareBattery,
    status: row.status as ChargingProviderNode['status'],
    connectors: Array.isArray(row.connectors) ? row.connectors : [],
    distanceMeters: row.distanceMeters,
    locationLabel: row.locationLabel,
    latitude: row.latitude,
    longitude: row.longitude,
    isSimulated: row.isSimulated,
    updatedAt: row.updatedAt,
  };
}

function mapChargingRequestRow(row: typeof chargingRequests.$inferSelect): ChargingRequest {
  return {
    requestId: row.requestId,
    requesterId: row.requesterId,
    requesterName: row.requesterName,
    requesterBatteryPercent: row.requesterBatteryPercent,
    providerId: row.providerId,
    providerName: row.providerName,
    connectorNeeded: row.connectorNeeded,
    urgencyNote: row.urgencyNote,
    distanceMeters: row.distanceMeters,
    status: row.status as ChargingRequest['status'],
    timestamp: row.reqTimestamp,
    syncStatus: row.syncStatus as SyncStatus,
  };
}

export async function getCloudStateForUser(ownerUid: string) {
  try {
    await seedInitialDisasterDataIfEmpty();

    const [txRows, sosRows, providerRows, reqRows] = await Promise.all([
      db
        .select()
        .from(offlineTransactions)
        .where(eq(offlineTransactions.ownerUid, ownerUid))
        .orderBy(desc(offlineTransactions.createdAt))
        .limit(100),
      db.select().from(sosMessages).orderBy(desc(sosMessages.createdAt)).limit(50),
      db.select().from(chargingProviders),
      db
        .select()
        .from(chargingRequests)
        .where(eq(chargingRequests.ownerUid, ownerUid))
        .orderBy(desc(chargingRequests.createdAt))
        .limit(50),
    ]);

    return {
      transactions: txRows.map(mapTransactionRow),
      sosMessages: sosRows.map(mapSosRow),
      chargingProviders: providerRows.map(mapProviderRow),
      chargingRequests: reqRows.map(mapChargingRequestRow),
      lastUpdated: new Date().toISOString(),
    };
  } catch (error) {
    throw sanitizeDbError('getCloudStateForUser', error);
  }
}

export async function resetCloudDataForUser(ownerUid: string) {
  try {
    await db.delete(offlineTransactions).where(eq(offlineTransactions.ownerUid, ownerUid));
    await db.delete(chargingRequests).where(eq(chargingRequests.ownerUid, ownerUid));
    await db.delete(sosMessages).where(eq(sosMessages.ownerUid, ownerUid));
    await db.delete(chargingProviders).where(eq(chargingProviders.ownerUid, ownerUid));
    await seedInitialDisasterDataIfEmpty();
    return getCloudStateForUser(ownerUid);
  } catch (error) {
    throw sanitizeDbError('resetCloudDataForUser', error);
  }
}

export async function syncBatchToCloudSql(
  ownerUid: string,
  payload: SyncBatchPayload,
): Promise<SyncBatchResponse> {
  try {
    await seedInitialDisasterDataIfEmpty();

    const acceptedTxIds: string[] = [];
    const duplicateTxIds: string[] = [];
    const rejectedTxIds: { txId: string; reason: string }[] = [];

    for (const tx of payload.transactions || []) {
      if (!tx.txId || !tx.signature || !tx.payloadHash || tx.amount <= 0) {
        rejectedTxIds.push({
          txId: tx.txId || 'unknown',
          reason: 'Invalid transaction structure or missing digital signature',
        });
        continue;
      }

      if (tx.amount > 2500) {
        rejectedTxIds.push({
          txId: tx.txId,
          reason: 'Exceeded emergency offline single-transaction limit (2,500 credits)',
        });
        continue;
      }

      const existing = await db
        .select({ id: offlineTransactions.id })
        .from(offlineTransactions)
        .where(
          or(
            eq(offlineTransactions.txId, tx.txId),
            eq(offlineTransactions.nonce, tx.nonce),
          ),
        )
        .limit(1);

      if (existing.length > 0) {
        duplicateTxIds.push(tx.txId);
        continue;
      }

      await db.insert(offlineTransactions).values({
        ownerUid,
        txId: tx.txId,
        nonce: tx.nonce,
        senderId: tx.senderId,
        senderName: tx.senderName,
        receiverId: tx.receiverId,
        receiverName: tx.receiverName,
        amount: Math.round(tx.amount),
        note: tx.note,
        txTimestamp: tx.timestamp,
        signature: tx.signature,
        payloadHash: tx.payloadHash,
        channel: tx.channel,
        syncStatus: 'synced',
        isSimulated: true,
      });

      acceptedTxIds.push(tx.txId);
    }

    const acceptedSosIds: string[] = [];
    for (const sos of payload.sosMessages || []) {
      if (!sos.msgId || !sos.userId) continue;

      const [existing] = await db
        .select()
        .from(sosMessages)
        .where(eq(sosMessages.msgId, sos.msgId))
        .limit(1);

      if (!existing) {
        await db.insert(sosMessages).values({
          ownerUid,
          msgId: sos.msgId,
          userId: sos.userId,
          userName: sos.userName,
          category: sos.category,
          details: sos.details,
          latitude: sos.latitude,
          longitude: sos.longitude,
          gpsAccuracy: sos.gpsAccuracy,
          gpsSource: sos.gpsSource,
          msgTimestamp: sos.timestamp,
          signature: sos.signature,
          transport: sos.transport,
          relayHops: sos.relayHops,
          relayedBy: sos.relayedBy || [],
          syncStatus: 'synced',
        });
      } else if (new Date(sos.timestamp).getTime() >= new Date(existing.msgTimestamp).getTime()) {
        await db
          .update(sosMessages)
          .set({
            details: sos.details,
            category: sos.category,
            latitude: sos.latitude,
            longitude: sos.longitude,
            gpsAccuracy: sos.gpsAccuracy,
            gpsSource: sos.gpsSource,
            msgTimestamp: sos.timestamp,
            transport: sos.transport,
            relayHops: Math.max(existing.relayHops, sos.relayHops),
            relayedBy: sos.relayedBy || existing.relayedBy,
            syncStatus: 'synced',
          })
          .where(eq(sosMessages.msgId, sos.msgId));
      }

      acceptedSosIds.push(sos.msgId);
    }

    if (payload.providerProfile) {
      const p = payload.providerProfile;
      await db
        .insert(chargingProviders)
        .values({
          ownerUid,
          providerId: p.providerId,
          providerName: p.providerName,
          batteryPercent: p.batteryPercent,
          shareBattery: p.shareBattery,
          status: p.status,
          connectors: p.connectors || [],
          distanceMeters: p.distanceMeters,
          locationLabel: p.locationLabel,
          latitude: p.latitude,
          longitude: p.longitude,
          isSimulated: p.isSimulated,
          updatedAt: p.updatedAt,
        })
        .onConflictDoUpdate({
          target: chargingProviders.providerId,
          set: {
            providerName: p.providerName,
            batteryPercent: p.batteryPercent,
            shareBattery: p.shareBattery,
            status: p.status,
            connectors: p.connectors || [],
            locationLabel: p.locationLabel,
            latitude: p.latitude,
            longitude: p.longitude,
            updatedAt: p.updatedAt,
          },
        });
    }

    const acceptedChargingRequestIds: string[] = [];
    for (const reqItem of payload.chargingRequests || []) {
      if (!reqItem.requestId) continue;
      await db
        .insert(chargingRequests)
        .values({
          ownerUid,
          requestId: reqItem.requestId,
          requesterId: reqItem.requesterId,
          requesterName: reqItem.requesterName,
          requesterBatteryPercent: reqItem.requesterBatteryPercent,
          providerId: reqItem.providerId,
          providerName: reqItem.providerName,
          connectorNeeded: reqItem.connectorNeeded,
          urgencyNote: reqItem.urgencyNote,
          distanceMeters: reqItem.distanceMeters,
          status: reqItem.status,
          reqTimestamp: reqItem.timestamp,
          syncStatus: 'synced',
        })
        .onConflictDoUpdate({
          target: chargingRequests.requestId,
          set: {
            status: reqItem.status,
            syncStatus: 'synced',
          },
        });

      acceptedChargingRequestIds.push(reqItem.requestId);
    }

    const state = await getCloudStateForUser(ownerUid);

    return {
      syncedAt: state.lastUpdated,
      acceptedTxIds,
      duplicateTxIds,
      rejectedTxIds,
      acceptedSosIds,
      acceptedChargingRequestIds,
      cloudSosMessages: state.sosMessages,
      cloudChargingProviders: state.chargingProviders,
      cloudChargingRequests: state.chargingRequests,
      cloudTransactions: state.transactions,
    };
  } catch (error) {
    throw sanitizeDbError('syncBatchToCloudSql', error);
  }
}
