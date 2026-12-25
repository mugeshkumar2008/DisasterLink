export type ScreenId =
  | 'splash'
  | 'onboarding'
  | 'auth'
  | 'home'
  | 'payments'
  | 'sos'
  | 'location'
  | 'charging'
  | 'nearby'
  | 'sync'
  | 'profile';

export type BottomTab = 'home' | 'payments' | 'sos' | 'charging' | 'profile';

export type EmergencyCategory =
  | 'medical'
  | 'trapped'
  | 'food_water'
  | 'rescue'
  | 'safe';

export type SyncStatus = 'pending' | 'relayed' | 'synced' | 'conflict_resolved';

export type TransportChannel =
  | 'local_queue'
  | 'ble_sim'
  | 'wifi_direct_sim'
  | 'cloud_internet';

export interface UserIdentity {
  userId: string;
  name: string;
  phone: string;
  role: 'Civilian' | 'Medic' | 'Responder';
  publicKeyJwk: JsonWebKey;
  keyFingerprint: string;
  encryptedPrivateKeyPayload?: string;
  balance: number; // Simulated disaster relief credits (INR-equivalent demo unit)
  offlineTxLimit: number; // Max single offline transaction
  dailyOfflineLimit: number;
  dailyOfflineSpent: number;
  isChargingProvider: boolean;
  shareBatteryLevel: boolean;
  locationPermissionGranted: boolean;
  shareLiveLocation: boolean;
  autoSyncOnReconnect: boolean;
  chargingStatus: 'available' | 'busy' | 'offline';
  supportedConnectors: string[];
  createdAt: string;
}

export interface OfflineTransaction {
  txId: string;
  nonce: string;
  senderId: string;
  senderName: string;
  receiverId: string;
  receiverName: string;
  amount: number;
  note: string;
  timestamp: string;
  signature: string;
  payloadHash: string;
  channel: 'offline_qr' | 'mesh_relay' | 'online';
  syncStatus: SyncStatus;
  conflictReason?: string;
  isSimulated: true;
}

export interface SOSMessage {
  msgId: string;
  userId: string;
  userName: string;
  category: EmergencyCategory;
  details: string;
  latitude: number | null;
  longitude: number | null;
  gpsAccuracy: number | null;
  gpsSource: 'device_gps' | 'simulated_gps' | 'unavailable';
  timestamp: string;
  signature: string;
  transport: TransportChannel;
  relayHops: number;
  relayedBy: string[];
  syncStatus: SyncStatus;
}

export interface ChargingProviderNode {
  providerId: string;
  providerName: string;
  batteryPercent: number | null;
  shareBattery: boolean;
  status: 'available' | 'busy' | 'offline';
  connectors: string[];
  distanceMeters: number;
  locationLabel: string;
  latitude: number;
  longitude: number;
  isSimulated: boolean;
  updatedAt: string;
}

export interface ChargingRequest {
  requestId: string;
  requesterId: string;
  requesterName: string;
  requesterBatteryPercent: number;
  providerId: string;
  providerName: string;
  connectorNeeded: string;
  urgencyNote: string;
  distanceMeters: number;
  status: 'pending' | 'accepted' | 'rejected' | 'completed';
  timestamp: string;
  syncStatus: SyncStatus;
}

export interface NearbyPeerDevice {
  deviceId: string;
  userId: string;
  userName: string;
  role: 'Responder' | 'Civilian' | 'Relay Node' | 'Charging Host';
  protocol: 'BLE 5.2 (Simulated)' | 'Wi-Fi Direct (Simulated)';
  rssi: number; // e.g. -58 dBm
  distanceMeters: number;
  batteryPercent: number | null;
  canRelaySOS: boolean;
  canProvideCharge: boolean;
  lastSeen: string;
  latitude: number;
  longitude: number;
  relayedPacketIds: string[];
}

export interface SyncAuditEntry {
  id: string;
  timestamp: string;
  recordType: 'transaction' | 'sos' | 'charging' | 'system';
  recordId: string;
  outcome: 'synced' | 'duplicate_blocked' | 'conflict_resolved' | 'relayed';
  summary: string;
}

export interface HardwareStatus {
  isOnline: boolean;
  browserOnline: boolean;
  simulatedOffline: boolean;
  batteryPercent: number;
  batteryCharging: boolean;
  batterySource: 'device_api' | 'simulated';
  gpsLat: number;
  gpsLng: number;
  gpsAccuracy: number | null;
  gpsSource: 'device_gps' | 'simulated_gps' | 'unavailable';
  bluetoothSupported: boolean;
  wifiDirectSupported: boolean;
}

export interface SyncBatchPayload {
  deviceUserId: string;
  transactions: OfflineTransaction[];
  sosMessages: SOSMessage[];
  chargingRequests: ChargingRequest[];
  providerProfile?: ChargingProviderNode | null;
}

export interface SyncBatchResponse {
  syncedAt: string;
  acceptedTxIds: string[];
  duplicateTxIds: string[];
  rejectedTxIds: { txId: string; reason: string }[];
  acceptedSosIds: string[];
  acceptedChargingRequestIds: string[];
  cloudSosMessages: SOSMessage[];
  cloudChargingProviders: ChargingProviderNode[];
  cloudChargingRequests: ChargingRequest[];
  cloudTransactions: OfflineTransaction[];
}
