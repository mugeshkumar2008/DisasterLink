import React from 'react';
import {
  AlertCircle,
  Bluetooth,
  CheckCircle2,
  Clock,
  CloudOff,
  CloudUpload,
  Radio,
  RefreshCw,
  ShieldCheck,
  Wifi,
} from 'lucide-react';
import { useDisasterLink } from '../context/DisasterLinkContext';

export const NearbyDevicesScreen: React.FC = () => {
  const {
    nearbyPeers,
    sosMessages,
    scanNearbyPeersSim,
    simulateIncomingSosFromPeer,
    relaySosThroughMesh,
  } = useDisasterLink();

  const latestSos = sosMessages[0];

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
        <p className="text-xs leading-relaxed text-amber-100">
          <strong className="font-semibold">Simulated Peer-to-Peer Mesh Mode:</strong> Standard web browsers cannot access raw Bluetooth Low Energy advertising or Wi-Fi Direct sockets without native mobile permissions. Nearby nodes and store-and-forward packet hops below are clearly simulated for prototype verification.
        </p>
      </div>

      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-800 bg-[#0E1729] p-5 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold text-white sm:text-2xl">Nearby Participating Devices</h1>
          <p className="text-xs text-slate-400">
            Simulated BLE 5.2 & Wi-Fi Direct nodes capable of store-and-forward SOS relaying.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={scanNearbyPeersSim}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-700 bg-[#152238] px-4 text-xs font-semibold text-white hover:border-sky-400"
          >
            <RefreshCw className="h-4 w-4 text-sky-400" />
            Rescan Nearby (Sim)
          </button>
          <button
            type="button"
            onClick={simulateIncomingSosFromPeer}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#FF5A1F] px-4 text-xs font-semibold text-white hover:bg-[#FF6E38]"
          >
            <Radio className="h-4 w-4" />
            Simulate Incoming Relay
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {nearbyPeers.map((peer) => (
          <div
            key={peer.deviceId}
            className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-800 bg-[#0E1729] p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
                  {peer.protocol.startsWith('BLE') ? (
                    <Bluetooth className="h-5 w-5" />
                  ) : (
                    <Wifi className="h-5 w-5" />
                  )}
                </div>
                <div>
                  <h2 className="text-base font-bold text-white">{peer.userName}</h2>
                  <div className="text-xs text-slate-400">
                    {peer.role} · {peer.protocol}
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-slate-400">
                    {peer.deviceId} · {peer.distanceMeters}m · {peer.rssi} dBm
                  </div>
                </div>
              </div>

              <span className="text-xs font-semibold text-emerald-400">Connected (Sim)</span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3 text-xs text-slate-300">
              <span>
                Battery:{' '}
                <span className="font-mono font-semibold text-white tabular-nums">
                  {peer.batteryPercent !== null ? `${peer.batteryPercent}%` : 'Hidden'}
                </span>
                {peer.canProvideCharge ? ' · Charging Host' : ''}
              </span>

              {latestSos && (
                <button
                  type="button"
                  onClick={() => relaySosThroughMesh(latestSos.msgId)}
                  className="min-h-[36px] rounded-lg border border-slate-700 bg-[#152238] px-3 text-xs font-medium text-sky-300 hover:border-sky-400"
                >
                  Relay Latest SOS
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const SyncDashboardScreen: React.FC = () => {
  const {
    hardware,
    firebaseUser,
    signInGoogle,
    transactions,
    sosMessages,
    chargingRequests,
    auditLog,
    lastSyncedAt,
    isSyncing,
    toggleSimulatedOffline,
    syncNow,
  } = useDisasterLink();

  const pendingTxs = transactions.filter((t) => t.syncStatus === 'pending');
  const syncedTxs = transactions.filter((t) => t.syncStatus === 'synced');
  const pendingSos = sosMessages.filter((s) => s.syncStatus !== 'synced');
  const syncedSos = sosMessages.filter((s) => s.syncStatus === 'synced');
  const pendingCharge = chargingRequests.filter((r) => r.syncStatus === 'pending');

  const handleRestoreAndSync = () => {
    toggleSimulatedOffline(false);
    window.setTimeout(() => {
      syncNow();
    }, 150);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-800 bg-[#0E1729] p-5 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold text-white sm:text-2xl">
            Offline Queue & Cloud Sync Dashboard
          </h1>
          <p className="text-xs text-slate-400">
            Last synced:{' '}
            {lastSyncedAt
              ? new Date(lastSyncedAt).toLocaleString()
              : 'Not yet synchronized in this session'}
            {firebaseUser ? ` · Signed in as ${firebaseUser.email || firebaseUser.displayName}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {!firebaseUser ? (
            <button
              type="button"
              onClick={signInGoogle}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#FF5A1F] px-4 text-xs font-semibold text-white hover:bg-[#FF6E38]"
            >
              <ShieldCheck className="h-4 w-4" />
              Sign in with Google to Sync
            </button>
          ) : !hardware.isOnline ? (
            <button
              type="button"
              onClick={handleRestoreAndSync}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              <CloudUpload className="h-4 w-4" />
              Restore Internet & Auto-Sync
            </button>
          ) : (
            <button
              type="button"
              onClick={syncNow}
              disabled={isSyncing}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#FF5A1F] px-4 text-xs font-semibold text-white hover:bg-[#FF6E38] disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`} />
              {isSyncing ? 'Synchronizing...' : 'Sync Now to Cloud'}
            </button>
          )}
        </div>
      </div>

      {/* Pending vs Synced Summary Grid */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-800 bg-[#0E1729] p-5">
          <div className="text-xs text-slate-400">Offline Payments</div>
          <div className="mt-2 flex items-baseline gap-3">
            <span className="font-mono text-2xl font-bold text-amber-300 tabular-nums">
              {pendingTxs.length} Pending
            </span>
            <span className="font-mono text-sm text-emerald-400 tabular-nums">
              {syncedTxs.length} Synced
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Duplicate tx IDs & nonces automatically rejected on server.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0E1729] p-5">
          <div className="text-xs text-slate-400">Emergency SOS Beacons</div>
          <div className="mt-2 flex items-baseline gap-3">
            <span className="font-mono text-2xl font-bold text-[#FF5A1F] tabular-nums">
              {pendingSos.length} Queued
            </span>
            <span className="font-mono text-sm text-emerald-400 tabular-nums">
              {syncedSos.length} Synced
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Includes BLE / Wi-Fi Direct store-and-forward relayed alerts.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0E1729] p-5">
          <div className="text-xs text-slate-400">Charging Coordination</div>
          <div className="mt-2 flex items-baseline gap-3">
            <span className="font-mono text-2xl font-bold text-sky-400 tabular-nums">
              {pendingCharge.length} Pending
            </span>
            <span className="font-mono text-sm text-slate-300 tabular-nums">
              {chargingRequests.length} Total
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Updates provider availability and request handoffs.
          </p>
        </div>
      </div>

      {/* Pending Records Queue vs Synced Log */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-800 bg-[#0E1729] p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-white">Pending Outbox Queue</h2>
            {!hardware.isOnline && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300">
                <CloudOff className="h-3.5 w-3.5" />
                Waiting for internet
              </span>
            )}
          </div>

          {pendingTxs.length + pendingSos.length + pendingCharge.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-8 text-center text-xs text-slate-400">
              <CheckCircle2 className="h-7 w-7 text-emerald-400" />
              <span>Outbox empty. All local records have been synchronized.</span>
            </div>
          ) : (
            <div className="space-y-2.5">
              {pendingTxs.map((tx) => (
                <div
                  key={tx.txId}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#070D19] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <div className="font-semibold text-white">
                      Payment · ₹{tx.amount} to {tx.receiverName}
                    </div>
                    <div className="font-mono text-[11px] text-slate-400">{tx.txId}</div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-amber-300">
                    <Clock className="h-3.5 w-3.5" />
                    Pending
                  </span>
                </div>
              ))}
              {pendingSos.map((sos) => (
                <div
                  key={sos.msgId}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#070D19] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <div className="font-semibold text-white">
                      SOS ({sos.category.replace('_', ' ')}) · {sos.userName}
                    </div>
                    <div className="font-mono text-[11px] text-slate-400">
                      {sos.msgId} · Hops: {sos.relayHops}
                    </div>
                  </div>
                  <span className="text-[#FF5A1F]">Queued</span>
                </div>
              ))}
              {pendingCharge.map((chg) => (
                <div
                  key={chg.requestId}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#070D19] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <div className="font-semibold text-white">
                      Charging Request · {chg.connectorNeeded}
                    </div>
                    <div className="font-mono text-[11px] text-slate-400">{chg.requestId}</div>
                  </div>
                  <span className="text-sky-300 capitalize">{chg.status}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-slate-800 bg-[#0E1729] p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-white">Synchronization & Integrity Log</h2>
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
          </div>

          {auditLog.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">
              Trigger a sync or offline transaction to inspect conflict resolution & signature checks.
            </p>
          ) : (
            <div className="max-h-72 space-y-2.5 overflow-y-auto">
              {auditLog.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-xl border border-slate-800 bg-[#070D19] px-3.5 py-2.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-semibold text-slate-200">
                      {entry.recordId}
                    </span>
                    <span
                      className={`text-[11px] font-semibold ${
                        entry.outcome === 'duplicate_blocked' ||
                        entry.outcome === 'conflict_resolved'
                          ? 'text-amber-300'
                          : 'text-emerald-400'
                      }`}
                    >
                      {entry.outcome.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-300">{entry.summary}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
