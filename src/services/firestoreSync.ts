import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  ChargingProviderNode,
  ChargingRequest,
  OfflineTransaction,
  SOSMessage,
  UserIdentity,
} from '../types/disasterlink';

const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
const ALLOWED_CONNECTORS = new Set([
  'USB-C',
  'USB-C PD',
  'Lightning',
  'Micro-USB',
  'Power Bank',
  'Reverse Wireless',
  'Solar Pack',
]);

function sanitizeId(raw: string, fallback: string, maxLen: number): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, maxLen);
  if (cleaned.length >= 3 && ID_PATTERN.test(cleaned)) {
    return cleaned;
  }
  return fallback;
}

function clampString(raw: string, maxLen: number, fallback = ''): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

function clampNumber(val: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

export async function ensureFirestoreUserProfile(user: UserIdentity): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return;

  const uid = fbUser.uid;
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  const dailyOfflineLimit = clampNumber(user.dailyOfflineLimit, 1, 200000, 10000);
  const offlineTxLimit = clampNumber(user.offlineTxLimit, 1, dailyOfflineLimit, Math.min(2000, dailyOfflineLimit));
  const dailyOfflineSpent = clampNumber(user.dailyOfflineSpent, 0, dailyOfflineLimit, 0);

  const payload = {
    ownerUid: uid,
    userId: sanitizeId(user.userId, `DL-${uid.slice(0, 8)}`, 64),
    displayName: clampString(user.name, 80, 'DisasterLink User'),
    email: clampString(fbUser.email || '', 120, ''),
    phone: clampString(user.phone, 32, '+00 0000000000'),
    communityRole:
      user.role === 'Medic' || user.role === 'Responder' ? user.role : 'Civilian',
    balance: clampNumber(user.balance, 0, 1000000, 0),
    offlineTxLimit,
    dailyOfflineLimit,
    dailyOfflineSpent,
    isChargingProvider: Boolean(user.isChargingProvider),
    shareBatteryLevel: Boolean(user.shareBatteryLevel),
    chargingStatus:
      user.chargingStatus === 'available' || user.chargingStatus === 'busy'
        ? user.chargingStatus
        : 'offline',
    updatedAt: serverTimestamp(),
  };

  try {
    const existing = await getDoc(userRef);
    if (!existing.exists()) {
      await setDoc(userRef, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function syncRecordsToFirestore(params: {
  user: UserIdentity;
  batteryPercent: number;
  gpsLat: number;
  gpsLng: number;
  transactions: OfflineTransaction[];
  sosMessages: SOSMessage[];
  chargingRequests: ChargingRequest[];
}): Promise<{ syncedCount: number }> {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.emailVerified) {
    return { syncedCount: 0 };
  }
  const uid = fbUser.uid;
  let syncedCount = 0;

  // 1. Ensure parent profile doc exists (Master Gate requirement)
  await ensureFirestoreUserProfile(params.user);

  // 2. Sync user's offline transactions (skip already-synced immutable records)
  for (const tx of params.transactions.filter((t) => t.syncStatus !== 'synced').slice(0, 20)) {
    const txId = sanitizeId(tx.txId, `TX-${Date.now()}`, 80);
    const txPath = `users/${uid}/transactions/${txId}`;
    const txRef = doc(db, 'users', uid, 'transactions', txId);
    try {
      const existing = await getDoc(txRef);
      if (!existing.exists()) {
        await setDoc(txRef, {
          ownerUid: uid,
          txId,
          nonce: sanitizeId(tx.nonce, `NONCE-${txId}`, 80),
          senderId: sanitizeId(tx.senderId, 'DL-UNKNOWN', 64),
          senderName: clampString(tx.senderName, 80, 'Sender'),
          receiverId: sanitizeId(tx.receiverId, 'DL-RECEIVER', 64),
          receiverName: clampString(tx.receiverName, 80, 'Receiver'),
          amount: clampNumber(tx.amount, 1, 100000, 1),
          note: clampString(tx.note, 240, ''),
          txTimestamp: clampString(tx.timestamp, 64, new Date().toISOString()),
          signature: clampString(tx.signature, 512, 'LOCAL-SIG'),
          payloadHash: clampString(tx.payloadHash, 128, 'SHA256'),
          channel:
            tx.channel === 'offline_qr' || tx.channel === 'mesh_relay'
              ? tx.channel
              : 'online',
          syncStatus: 'synced',
          isSimulated: Boolean(tx.isSimulated),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        syncedCount += 1;
      } else if (existing.data().syncStatus !== 'synced') {
        await updateDoc(txRef, {
          syncStatus: 'synced',
          updatedAt: serverTimestamp(),
        });
        syncedCount += 1;
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, txPath);
    }
  }

  // 3. Sync user's SOS beacons (own messages only)
  for (const sos of params.sosMessages
    .filter((s) => s.userId === params.user.userId && s.syncStatus !== 'synced')
    .slice(0, 15)) {
    const msgId = sanitizeId(sos.msgId, `SOS-${Date.now()}`, 80);
    const sosPath = `sosAlerts/${msgId}`;
    const sosRef = doc(db, 'sosAlerts', msgId);
    const relayedBy = sos.relayedBy
      .slice(0, 10)
      .map((id) => sanitizeId(id, 'PEER', 64));

    try {
      const existing = await getDoc(sosRef);
      if (!existing.exists()) {
        await setDoc(sosRef, {
          ownerUid: uid,
          msgId,
          userId: sanitizeId(sos.userId, 'DL-UNKNOWN', 64),
          userName: clampString(sos.userName, 80, 'Citizen'),
          category: sos.category,
          details: clampString(sos.details, 320, ''),
          latitude: clampNumber(sos.latitude ?? params.gpsLat, -90, 90, 0),
          longitude: clampNumber(sos.longitude ?? params.gpsLng, -180, 180, 0),
          hasCoordinates: sos.latitude !== null && sos.longitude !== null,
          gpsSource: sos.gpsSource,
          msgTimestamp: clampString(sos.timestamp, 64, new Date().toISOString()),
          signature: clampString(sos.signature, 512, 'LOCAL-SOS-SIG'),
          transport: sos.transport,
          relayHops: clampNumber(sos.relayHops, 0, 32, 0),
          relayedBy,
          isSharedBeacon: true,
          syncStatus: 'synced',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        syncedCount += 1;
      } else if (existing.data().ownerUid === uid) {
        await updateDoc(sosRef, {
          transport: sos.transport,
          relayHops: clampNumber(sos.relayHops, 0, 32, 0),
          relayedBy,
          isSharedBeacon: true,
          syncStatus: 'synced',
          updatedAt: serverTimestamp(),
        });
        syncedCount += 1;
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, sosPath);
    }
  }

  // 4. Sync charging requests (skip terminal completed/rejected records)
  for (const req of params.chargingRequests.filter((r) => r.syncStatus !== 'synced').slice(0, 15)) {
    const requestId = sanitizeId(req.requestId, `CHG-${Date.now()}`, 80);
    const reqPath = `users/${uid}/chargingRequests/${requestId}`;
    const reqRef = doc(db, 'users', uid, 'chargingRequests', requestId);
    try {
      const existing = await getDoc(reqRef);
      if (!existing.exists()) {
        await setDoc(reqRef, {
          ownerUid: uid,
          requestId,
          requesterId: sanitizeId(req.requesterId, 'DL-UNKNOWN', 64),
          requesterName: clampString(req.requesterName, 80, 'Requester'),
          requesterBatteryPercent: clampNumber(req.requesterBatteryPercent, 0, 100, 15),
          providerId: sanitizeId(req.providerId, 'DL-PROVIDER', 64),
          providerName: clampString(req.providerName, 80, 'Provider'),
          connectorNeeded: clampString(req.connectorNeeded, 48, 'USB-C'),
          urgencyNote: clampString(req.urgencyNote, 240, ''),
          distanceMeters: clampNumber(req.distanceMeters, 0, 100000, 0),
          status: req.status,
          reqTimestamp: clampString(req.timestamp, 64, new Date().toISOString()),
          syncStatus: 'synced',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        syncedCount += 1;
      } else {
        const curStatus = existing.data().status as string;
        if (curStatus !== 'completed' && curStatus !== 'rejected') {
          await updateDoc(reqRef, {
            status: req.status,
            syncStatus: 'synced',
            updatedAt: serverTimestamp(),
          });
          syncedCount += 1;
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, reqPath);
    }
  }

  // 5. Upsert public charging provider listing if user offers charging
  if (params.user.isChargingProvider) {
    const providerId = sanitizeId(params.user.userId, `DL-${uid.slice(0, 8)}`, 64);
    const providerPath = `chargingProviders/${providerId}`;
    const providerRef = doc(db, 'chargingProviders', providerId);
    const connectors = params.user.supportedConnectors
      .filter((c) => ALLOWED_CONNECTORS.has(c))
      .slice(0, 6);

    const providerPayload = {
      providerName: clampString(params.user.name, 80, 'Charging Host'),
      batteryPercent: clampNumber(params.batteryPercent, 0, 100, 50),
      shareBattery: Boolean(params.user.shareBatteryLevel),
      status:
        params.user.chargingStatus === 'available' || params.user.chargingStatus === 'busy'
          ? params.user.chargingStatus
          : 'offline',
      connectors,
      locationLabel: 'Current Community Position',
      latitude: clampNumber(params.gpsLat, -90, 90, 12.9716),
      longitude: clampNumber(params.gpsLng, -180, 180, 77.5946),
      isPublic: true,
      updatedAt: serverTimestamp(),
    };

    try {
      const existing = await getDoc(providerRef);
      if (!existing.exists()) {
        await setDoc(providerRef, {
          ownerUid: uid,
          providerId,
          ...providerPayload,
          createdAt: serverTimestamp(),
        });
      } else if (existing.data().ownerUid === uid) {
        await updateDoc(providerRef, providerPayload);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, providerPath);
    }
  }

  return { syncedCount };
}

export async function fetchSharedFirestoreDirectory(): Promise<{
  sosAlerts: SOSMessage[];
  chargingProviders: ChargingProviderNode[];
}> {
  if (!auth.currentUser) {
    return { sosAlerts: [], chargingProviders: [] };
  }

  const sosAlerts: SOSMessage[] = [];
  const chargingProviders: ChargingProviderNode[] = [];

  try {
    const sosQ = query(
      collection(db, 'sosAlerts'),
      where('isSharedBeacon', '==', true),
      limit(50),
    );
    const sosSnap = await getDocs(sosQ);
    for (const d of sosSnap.docs) {
      const data = d.data();
      sosAlerts.push({
        msgId: String(data.msgId),
        userId: String(data.userId),
        userName: String(data.userName),
        category: data.category as SOSMessage['category'],
        details: String(data.details ?? ''),
        latitude: data.hasCoordinates ? Number(data.latitude) : null,
        longitude: data.hasCoordinates ? Number(data.longitude) : null,
        gpsAccuracy: null,
        gpsSource: data.gpsSource as SOSMessage['gpsSource'],
        timestamp: String(data.msgTimestamp ?? new Date().toISOString()),
        signature: String(data.signature ?? ''),
        transport: data.transport as SOSMessage['transport'],
        relayHops: Number(data.relayHops ?? 0),
        relayedBy: Array.isArray(data.relayedBy) ? data.relayedBy.map(String) : [],
        syncStatus: 'synced',
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'sosAlerts');
  }

  try {
    const provQ = query(
      collection(db, 'chargingProviders'),
      where('isPublic', '==', true),
      limit(50),
    );
    const provSnap = await getDocs(provQ);
    for (const d of provSnap.docs) {
      const data = d.data();
      chargingProviders.push({
        providerId: String(data.providerId),
        providerName: String(data.providerName),
        batteryPercent: data.shareBattery ? Number(data.batteryPercent) : null,
        shareBattery: Boolean(data.shareBattery),
        status: data.status as ChargingProviderNode['status'],
        connectors: Array.isArray(data.connectors) ? data.connectors.map(String) : [],
        distanceMeters: 0,
        locationLabel: String(data.locationLabel ?? 'Community Host'),
        latitude: Number(data.latitude ?? 0),
        longitude: Number(data.longitude ?? 0),
        isSimulated: false,
        updatedAt: new Date().toISOString(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'chargingProviders');
  }

  return { sosAlerts, chargingProviders };
}
