import type {
  ChargingProviderNode,
  ChargingRequest,
  NearbyPeerDevice,
  OfflineTransaction,
  SOSMessage,
  SyncAuditEntry,
  UserIdentity,
} from '../types/disasterlink';
import { generateIdentityKeyPair, sha256Hex } from './crypto';

const DB_NAME = 'disasterlink_offline_v1';
const DB_VERSION = 1;
const STORE_NAME = 'kv_store';

export interface LocalStoreSnapshot {
  user: UserIdentity | null;
  onboardingCompleted: boolean;
  transactions: OfflineTransaction[];
  sosMessages: SOSMessage[];
  chargingProviders: ChargingProviderNode[];
  chargingRequests: ChargingRequest[];
  nearbyPeers: NearbyPeerDevice[];
  auditLog: SyncAuditEntry[];
  lastSyncedAt: string | null;
}

export const DEMO_PERSONAS: Array<{
  id: string;
  label: string;
  name: string;
  phone: string;
  role: 'Civilian' | 'Medic' | 'Responder';
  balance: number;
  battery: number;
  isChargingProvider: boolean;
  connectors: string[];
}> = [
  {
    id: 'DL-1048-AARAV',
    label: 'Aarav Sharma (Civilian · Low Battery)',
    name: 'Aarav Sharma',
    phone: '+91 98450 22109',
    role: 'Civilian',
    balance: 4200,
    battery: 16,
    isChargingProvider: false,
    connectors: ['USB-C'],
  },
  {
    id: 'DL-5502-MEERA',
    label: 'Dr. Meera Nair (Medic · Charging Host)',
    name: 'Dr. Meera Nair',
    phone: '+91 99001 44812',
    role: 'Medic',
    balance: 8500,
    battery: 92,
    isChargingProvider: true,
    connectors: ['USB-C PD (20W)', '20,000mAh Power Bank'],
  },
  {
    id: 'DL-3104-ROHAN',
    label: 'Rohan Verma (Responder · Relay Node)',
    name: 'Rohan Verma',
    phone: '+91 97310 88321',
    role: 'Responder',
    balance: 6000,
    battery: 84,
    isChargingProvider: true,
    connectors: ['USB-C', 'Lightning', 'Solar Battery Pack'],
  },
];

export function createSeedNearbyPeers(baseLat = 12.9716, baseLng = 77.5946): NearbyPeerDevice[] {
  const now = Date.now();
  return [
    {
      deviceId: 'BLE-NODE-5502',
      userId: 'DL-5502-MEERA',
      userName: 'Dr. Meera Nair',
      role: 'Charging Host',
      protocol: 'BLE 5.2 (Simulated)',
      rssi: -54,
      distanceMeters: 140,
      batteryPercent: 92,
      canRelaySOS: true,
      canProvideCharge: true,
      lastSeen: new Date(now - 20_000).toISOString(),
      latitude: baseLat + 0.0013,
      longitude: baseLng + 0.0005,
      relayedPacketIds: [],
    },
    {
      deviceId: 'WFD-NODE-3104',
      userId: 'DL-3104-ROHAN',
      userName: 'Rohan Verma',
      role: 'Relay Node',
      protocol: 'Wi-Fi Direct (Simulated)',
      rssi: -61,
      distanceMeters: 290,
      batteryPercent: 84,
      canRelaySOS: true,
      canProvideCharge: true,
      lastSeen: new Date(now - 45_000).toISOString(),
      latitude: baseLat - 0.0015,
      longitude: baseLng + 0.0032,
      relayedPacketIds: [],
    },
    {
      deviceId: 'BLE-NODE-6620',
      userId: 'DL-6620-PRIYA',
      userName: 'Priya Deshmukh',
      role: 'Civilian',
      protocol: 'BLE 5.2 (Simulated)',
      rssi: -72,
      distanceMeters: 420,
      batteryPercent: 31,
      canRelaySOS: true,
      canProvideCharge: false,
      lastSeen: new Date(now - 90_000).toISOString(),
      latitude: baseLat + 0.0024,
      longitude: baseLng - 0.0029,
      relayedPacketIds: [],
    },
    {
      deviceId: 'BLE-NODE-8819',
      userId: 'DL-8819-NDRF',
      userName: 'Unit 04 Rescue Team',
      role: 'Responder',
      protocol: 'Wi-Fi Direct (Simulated)',
      rssi: -66,
      distanceMeters: 510,
      batteryPercent: 76,
      canRelaySOS: true,
      canProvideCharge: false,
      lastSeen: new Date(now - 60_000).toISOString(),
      latitude: baseLat - 0.0028,
      longitude: baseLng - 0.0018,
      relayedPacketIds: [],
    },
  ];
}

export function createSeedChargingProviders(baseLat = 12.9716, baseLng = 77.5946): ChargingProviderNode[] {
  const now = Date.now();
  return [
    {
      providerId: 'DL-5502-MEERA',
      providerName: 'Dr. Meera Nair',
      batteryPercent: 92,
      shareBattery: true,
      status: 'available',
      connectors: ['USB-C PD (20W)', '20,000mAh Power Bank'],
      distanceMeters: 140,
      locationLabel: 'Ward 7 Medical Tent',
      latitude: baseLat + 0.0013,
      longitude: baseLng + 0.0005,
      isSimulated: true,
      updatedAt: new Date(now - 120_000).toISOString(),
    },
    {
      providerId: 'DL-3104-ROHAN',
      providerName: 'Rohan Verma (Civil Defense)',
      batteryPercent: 84,
      shareBattery: true,
      status: 'available',
      connectors: ['USB-C', 'Lightning', 'Solar Battery Pack'],
      distanceMeters: 290,
      locationLabel: 'Metro Pillar 42 Shelter',
      latitude: baseLat - 0.0015,
      longitude: baseLng + 0.0032,
      isSimulated: true,
      updatedAt: new Date(now - 300_000).toISOString(),
    },
    {
      providerId: 'DL-9040-GEN',
      providerName: 'Civic Generator Desk #2',
      batteryPercent: null,
      shareBattery: false,
      status: 'busy',
      connectors: ['AC Multi-Strip', 'USB-C PD'],
      distanceMeters: 640,
      locationLabel: 'Municipal High School',
      latitude: baseLat + 0.0038,
      longitude: baseLng - 0.0041,
      isSimulated: true,
      updatedAt: new Date(now - 600_000).toISOString(),
    },
  ];
}

export function createSeedSosMessages(baseLat = 12.9716, baseLng = 77.5946): SOSMessage[] {
  const now = Date.now();
  return [
    {
      msgId: 'SOS-LOCAL-101',
      userId: 'DL-6620-PRIYA',
      userName: 'Priya Deshmukh',
      category: 'food_water',
      details: '4 people stranded on 2nd floor near East Canal Bridge. Clean water needed.',
      latitude: baseLat + 0.0024,
      longitude: baseLng - 0.0029,
      gpsAccuracy: 16,
      gpsSource: 'simulated_gps',
      timestamp: new Date(now - 14 * 60_000).toISOString(),
      signature: 'SIM-BLE-SIG-101',
      transport: 'ble_sim',
      relayHops: 2,
      relayedBy: ['DL-3104-ROHAN'],
      syncStatus: 'relayed',
    },
    {
      msgId: 'SOS-LOCAL-102',
      userId: 'DL-8819-NDRF',
      userName: 'Unit 04 Rescue Team',
      category: 'safe',
      details: 'Evacuation boat staging point active at Junction 9. Safe corridor open.',
      latitude: baseLat - 0.0028,
      longitude: baseLng - 0.0018,
      gpsAccuracy: 10,
      gpsSource: 'simulated_gps',
      timestamp: new Date(now - 28 * 60_000).toISOString(),
      signature: 'SIM-WFD-SIG-102',
      transport: 'wifi_direct_sim',
      relayHops: 1,
      relayedBy: [],
      syncStatus: 'synced',
    },
  ];
}

export async function createSeedTransactions(userId: string, userName: string): Promise<OfflineTransaction[]> {
  const now = Date.now();
  const tx1Payload = `TX-SEED-001|DL-5502-MEERA|${userId}|350|Emergency first-aid kit`;
  const tx2Payload = `TX-SEED-002|${userId}|DL-3104-ROHAN|180|Drinking water canisters`;
  return [
    {
      txId: 'TX-SEED-001',
      nonce: 'NONCE-SEED-A1',
      senderId: 'DL-5502-MEERA',
      senderName: 'Dr. Meera Nair',
      receiverId: userId,
      receiverName: userName,
      amount: 350,
      note: 'Relief voucher · First-aid supplies',
      timestamp: new Date(now - 95 * 60_000).toISOString(),
      signature: 'ECDSA-SEED-VERIFIED-001',
      payloadHash: await sha256Hex(tx1Payload),
      channel: 'offline_qr',
      syncStatus: 'synced',
      isSimulated: true,
    },
    {
      txId: 'TX-SEED-002',
      nonce: 'NONCE-SEED-B2',
      senderId: userId,
      senderName: userName,
      receiverId: 'DL-3104-ROHAN',
      receiverName: 'Rohan Verma',
      amount: 180,
      note: 'Potable water & dry rations',
      timestamp: new Date(now - 22 * 60_000).toISOString(),
      signature: 'ECDSA-SEED-LOCAL-002',
      payloadHash: await sha256Hex(tx2Payload),
      channel: 'offline_qr',
      syncStatus: 'pending',
      isSimulated: true,
    },
  ];
}

export async function buildUserIdentity(params: {
  userId: string;
  name: string;
  phone: string;
  role?: 'Civilian' | 'Medic' | 'Responder';
  balance?: number;
  isChargingProvider?: boolean;
  connectors?: string[];
}): Promise<UserIdentity> {
  const keys = await generateIdentityKeyPair();
  return {
    userId: params.userId,
    name: params.name.trim(),
    phone: params.phone.trim(),
    role: params.role || 'Civilian',
    publicKeyJwk: keys.publicKeyJwk,
    keyFingerprint: keys.keyFingerprint,
    encryptedPrivateKeyPayload: keys.encryptedPrivateKeyPayload,
    balance: params.balance ?? 4200,
    offlineTxLimit: 2500,
    dailyOfflineLimit: 5000,
    dailyOfflineSpent: 180,
    isChargingProvider: params.isChargingProvider ?? false,
    shareBatteryLevel: true,
    locationPermissionGranted: true,
    shareLiveLocation: true,
    autoSyncOnReconnect: true,
    chargingStatus: params.isChargingProvider ? 'available' : 'offline',
    supportedConnectors: params.connectors ?? ['USB-C'],
    createdAt: new Date().toISOString(),
  };
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

const SNAPSHOT_KEY = 'disasterlink_snapshot';

export async function loadLocalSnapshot(): Promise<LocalStoreSnapshot> {
  const empty: LocalStoreSnapshot = {
    user: null,
    onboardingCompleted: false,
    transactions: [],
    sosMessages: createSeedSosMessages(),
    chargingProviders: createSeedChargingProviders(),
    chargingRequests: [],
    nearbyPeers: createSeedNearbyPeers(),
    auditLog: [],
    lastSyncedAt: null,
  };

  try {
    const db = await openDb();
    const result = await new Promise<LocalStoreSnapshot | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(SNAPSHOT_KEY);
      getReq.onsuccess = () => resolve(getReq.result as LocalStoreSnapshot | undefined);
      getReq.onerror = () => reject(getReq.error);
    });
    if (result) return result;
  } catch {
    try {
      const raw = localStorage.getItem(SNAPSHOT_KEY);
      if (raw) return JSON.parse(raw) as LocalStoreSnapshot;
    } catch {
      // ignore
    }
  }
  return empty;
}

export async function saveLocalSnapshot(snapshot: LocalStoreSnapshot): Promise<void> {
  try {
    localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore quota errors
  }

  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const putReq = store.put(snapshot, SNAPSHOT_KEY);
      putReq.onsuccess = () => resolve();
      putReq.onerror = () => reject(putReq.error);
    });
  } catch {
    // fallback already saved to localStorage
  }
}

export async function clearLocalSnapshot(): Promise<void> {
  try {
    localStorage.removeItem(SNAPSHOT_KEY);
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const delReq = store.delete(SNAPSHOT_KEY);
      delReq.onsuccess = () => resolve();
      delReq.onerror = () => reject(delReq.error);
    });
  } catch {
    // ignore
  }
}
