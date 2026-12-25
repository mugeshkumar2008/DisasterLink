import { auth, authFetch } from '../lib/firebase';
import type {
  ChargingProviderNode,
  ChargingRequest,
  OfflineTransaction,
  SOSMessage,
  SyncAuditEntry,
  SyncBatchPayload,
  SyncBatchResponse,
  UserIdentity,
} from '../types/disasterlink';

export async function syncPendingWithCloud(params: {
  user: UserIdentity;
  batteryPercent: number;
  gpsLat: number;
  gpsLng: number;
  transactions: OfflineTransaction[];
  sosMessages: SOSMessage[];
  chargingRequests: ChargingRequest[];
}): Promise<{ response: SyncBatchResponse; newAuditEntries: SyncAuditEntry[] }> {
  const pendingTxs = params.transactions.filter((t) => t.syncStatus === 'pending');
  const pendingSos = params.sosMessages.filter(
    (s) => s.syncStatus === 'pending' || s.syncStatus === 'relayed',
  );
  const pendingChargingReqs = params.chargingRequests.filter(
    (r) => r.syncStatus === 'pending',
  );

  const providerProfile: ChargingProviderNode | null = params.user.isChargingProvider
    ? {
        providerId: params.user.userId,
        providerName: params.user.name,
        batteryPercent: params.user.shareBatteryLevel ? params.batteryPercent : null,
        shareBattery: params.user.shareBatteryLevel,
        status: params.user.chargingStatus,
        connectors: params.user.supportedConnectors,
        distanceMeters: 0,
        locationLabel: 'Your Current Position',
        latitude: params.gpsLat,
        longitude: params.gpsLng,
        isSimulated: false,
        updatedAt: new Date().toISOString(),
      }
    : null;

  const payload: SyncBatchPayload = {
    deviceUserId: params.user.userId,
    transactions: pendingTxs,
    sosMessages: pendingSos,
    chargingRequests: pendingChargingReqs,
    providerProfile,
  };

  const res = await authFetch('/api/sync/batch', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errBody = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(errBody?.error || `Cloud sync failed with status ${res.status}`);
  }

  const response = (await res.json()) as SyncBatchResponse;
  const now = response.syncedAt || new Date().toISOString();
  const newAuditEntries: SyncAuditEntry[] = [];

  for (const txId of response.acceptedTxIds) {
    newAuditEntries.push({
      id: `AUD-${txId}-${Date.now()}`,
      timestamp: now,
      recordType: 'transaction',
      recordId: txId,
      outcome: 'synced',
      summary: `Offline voucher ${txId} verified and settled on cloud ledger.`,
    });
  }

  for (const dupId of response.duplicateTxIds) {
    newAuditEntries.push({
      id: `AUD-DUP-${dupId}-${Date.now()}`,
      timestamp: now,
      recordType: 'transaction',
      recordId: dupId,
      outcome: 'duplicate_blocked',
      summary: `Duplicate transaction ${dupId} detected and blocked during reconciliation.`,
    });
  }

  for (const rej of response.rejectedTxIds) {
    newAuditEntries.push({
      id: `AUD-REJ-${rej.txId}-${Date.now()}`,
      timestamp: now,
      recordType: 'transaction',
      recordId: rej.txId,
      outcome: 'conflict_resolved',
      summary: `Transaction ${rej.txId} flagged: ${rej.reason}`,
    });
  }

  for (const sosId of response.acceptedSosIds) {
    newAuditEntries.push({
      id: `AUD-SOS-${sosId}-${Date.now()}`,
      timestamp: now,
      recordType: 'sos',
      recordId: sosId,
      outcome: 'synced',
      summary: `Emergency beacon ${sosId} uploaded to rescue coordination server.`,
    });
  }

  for (const reqId of response.acceptedChargingRequestIds) {
    newAuditEntries.push({
      id: `AUD-CHG-${reqId}-${Date.now()}`,
      timestamp: now,
      recordType: 'charging',
      recordId: reqId,
      outcome: 'synced',
      summary: `Charging coordination record ${reqId} synchronized.`,
    });
  }

  if (newAuditEntries.length === 0) {
    newAuditEntries.push({
      id: `AUD-PULL-${Date.now()}`,
      timestamp: now,
      recordType: 'system',
      recordId: 'CLOUD-PULL',
      outcome: 'synced',
      summary: `Cloud state refreshed (${response.cloudSosMessages.length} alerts, ${response.cloudChargingProviders.length} charging hosts).`,
    });
  }

  return { response, newAuditEntries };
}

export async function resetCloudDemoState(): Promise<void> {
  await auth.authStateReady();
  if (!auth.currentUser) {
    return;
  }
  const res = await authFetch('/api/cloud/reset', { method: 'POST' });
  if (!res.ok) {
    const errBody = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(errBody?.error || `Cloud reset failed with status ${res.status}`);
  }
}
