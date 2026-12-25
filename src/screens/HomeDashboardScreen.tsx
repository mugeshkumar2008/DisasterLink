import React from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Battery,
  BatteryCharging,
  CloudUpload,
  MapPin,
  QrCode,
  Radio,
  RefreshCw,
  ShieldAlert,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useDisasterLink } from '../context/DisasterLinkContext';

export const HomeDashboardScreen: React.FC = () => {
  const {
    user,
    hardware,
    transactions,
    sosMessages,
    nearbyPeers,
    chargingProviders,
    setScreen,
    toggleSimulatedOffline,
    syncNow,
    isSyncing,
    setDemoPanelOpen,
  } = useDisasterLink();

  const pendingTxCount = transactions.filter((t) => t.syncStatus === 'pending').length;
  const pendingSosCount = sosMessages.filter((s) => s.syncStatus !== 'synced').length;
  const totalPending = pendingTxCount + pendingSosCount;
  const activeEmergencyAlerts = sosMessages.filter((s) => s.category !== 'safe').length;
  const availableChargers = chargingProviders.filter((c) => c.status === 'available').length;

  return (
    <div className="space-y-6">
      {/* Compact Hero / Situation Strip */}
      <section className="rounded-2xl border border-slate-800 bg-[#0E1729] p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span>{user?.name}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-slate-300">{user?.userId}</span>
              <span aria-hidden="true">·</span>
              <span>{user?.role}</span>
            </div>
            <h1 className="text-2xl font-bold text-white sm:text-3xl">
              Emergency Resilience Hub
            </h1>
            <p className="max-w-2xl text-sm text-slate-300">
              Even when disaster disconnects the world, people should still be able to help each other.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => toggleSimulatedOffline()}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 text-xs font-semibold transition-colors ${
                hardware.isOnline
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                  : 'border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
              }`}
            >
              {hardware.isOnline ? <Wifi className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />}
              {hardware.isOnline ? 'Online · Tap to Simulate Outage' : 'Offline Mode · Tap to Restore'}
            </button>

            <button
              type="button"
              onClick={() => setDemoPanelOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-700 bg-[#152238] px-4 text-xs font-semibold text-slate-100 hover:border-[#FF5A1F]"
            >
              Hackathon Demo Mode
            </button>
          </div>
        </div>

        {/* Required 5-metric live telemetry strip */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <div className="rounded-xl border border-slate-800 bg-[#070D19] p-3.5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Internet</span>
              {hardware.isOnline ? (
                <Wifi className="h-4 w-4 text-emerald-400" />
              ) : (
                <WifiOff className="h-4 w-4 text-amber-400" />
              )}
            </div>
            <div className="mt-1.5 text-lg font-bold text-white">
              {hardware.isOnline ? 'Online' : 'Offline'}
            </div>
            <div className="text-[11px] text-slate-400">
              {hardware.simulatedOffline ? 'Simulated Blackout' : 'Live Network'}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#070D19] p-3.5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Battery</span>
              <Battery className={`h-4 w-4 ${hardware.batteryPercent <= 20 ? 'text-[#FF5A1F]' : 'text-emerald-400'}`} />
            </div>
            <div className="mt-1.5 text-lg font-bold text-white tabular-nums">
              {hardware.batteryPercent}%
            </div>
            <div className="text-[11px] text-slate-400">
              {hardware.batterySource === 'device_api' ? 'Device Battery API' : 'Simulated Level'}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setScreen('nearby')}
            className="rounded-xl border border-slate-800 bg-[#070D19] p-3.5 text-left transition-colors hover:border-sky-500/50"
          >
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Nearby Mesh</span>
              <Radio className="h-4 w-4 text-sky-400" />
            </div>
            <div className="mt-1.5 text-lg font-bold text-white tabular-nums">
              {nearbyPeers.length} Devices
            </div>
            <div className="text-[11px] text-slate-400">Simulated BLE / Wi-Fi</div>
          </button>

          <button
            type="button"
            onClick={() => setScreen('sync')}
            className="rounded-xl border border-slate-800 bg-[#070D19] p-3.5 text-left transition-colors hover:border-amber-500/50"
          >
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Pending Sync</span>
              <CloudUpload className="h-4 w-4 text-amber-400" />
            </div>
            <div className="mt-1.5 text-lg font-bold text-white tabular-nums">
              {totalPending} Queued
            </div>
            <div className="text-[11px] text-slate-400">
              {pendingTxCount} tx · {pendingSosCount} SOS
            </div>
          </button>

          <button
            type="button"
            onClick={() => setScreen('sos')}
            className="col-span-2 rounded-xl border border-slate-800 bg-[#070D19] p-3.5 text-left transition-colors hover:border-[#FF5A1F]/60 sm:col-span-1"
          >
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Emergency Alerts</span>
              <AlertTriangle className="h-4 w-4 text-[#FF5A1F]" />
            </div>
            <div className="mt-1.5 text-lg font-bold text-white tabular-nums">
              {activeEmergencyAlerts} Active
            </div>
            <div className="text-[11px] text-slate-400">Local + Relayed Feed</div>
          </button>
        </div>
      </section>

      {/* Primary Focal Anchor: Three Core Service Modules */}
      <section className="grid gap-4 lg:grid-cols-3">
        {/* Module 1: Offline Digital Payment */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#0E1729] p-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
                <QrCode className="h-5 w-5" />
              </div>
              <span className="text-xs font-medium text-slate-400">Simulated Wallet</span>
            </div>
            <h2 className="text-lg font-bold text-white">Offline QR Payments</h2>
            <p className="text-sm text-slate-300">
              Balance <span className="font-mono font-semibold text-white tabular-nums">₹{user?.balance.toLocaleString()}</span> · Offline limit ₹{user?.offlineTxLimit.toLocaleString()}/tx
            </p>
            <p className="text-xs text-slate-400">
              Signed locally with ECDSA P-256 and queued in IndexedDB until connectivity returns.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setScreen('payments')}
            className="mt-5 flex min-h-[44px] w-full items-center justify-between rounded-xl bg-[#152238] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#1C2D4A]"
          >
            <span>Send or Receive QR</span>
            <ArrowUpRight className="h-4 w-4 text-sky-400" />
          </button>
        </div>

        {/* Module 2: Emergency SOS & Location */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#FF5A1F]/40 bg-[#0E1729] p-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FF5A1F]/20 text-[#FF5A1F]">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <span className="text-xs font-semibold text-[#FF5A1F]">Priority Beacon</span>
            </div>
            <h2 className="text-lg font-bold text-white">Emergency SOS & Location</h2>
            <p className="text-sm text-slate-300">
              GPS <span className="font-mono text-xs text-white tabular-nums">{hardware.gpsLat.toFixed(4)}, {hardware.gpsLng.toFixed(4)}</span>
            </p>
            <p className="text-xs text-slate-400">
              Broadcast medical, trapped, supply, rescue, or safe-status alerts via local queue & simulated mesh relay.
            </p>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setScreen('sos')}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#FF5A1F] px-3 text-sm font-bold text-white transition-colors hover:bg-[#FF6E38]"
            >
              Open SOS
            </button>
            <button
              type="button"
              onClick={() => setScreen('location')}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-[#152238] px-3 text-sm font-semibold text-white hover:border-slate-500"
            >
              <MapPin className="h-4 w-4 text-sky-400" />
              Live Map
            </button>
          </div>
        </div>

        {/* Module 3: Emergency Mobile Charging */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#0E1729] p-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
                <BatteryCharging className="h-5 w-5" />
              </div>
              <span className="text-xs font-medium text-slate-400 tabular-nums">
                {availableChargers} Hosts Nearby
              </span>
            </div>
            <h2 className="text-lg font-bold text-white">Emergency Charging</h2>
            <p className="text-sm text-slate-300">
              Your status: <span className="font-semibold text-white">{user?.isChargingProvider ? `Hosting (${user.chargingStatus})` : 'Requester'}</span>
            </p>
            <p className="text-xs text-slate-400">
              Coordinate physical USB-C, reverse wireless, or power-bank handoffs with nearby volunteers.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setScreen('charging')}
            className="mt-5 flex min-h-[44px] w-full items-center justify-between rounded-xl bg-[#152238] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#1C2D4A]"
          >
            <span>Find or Offer Charge</span>
            <ArrowUpRight className="h-4 w-4 text-amber-400" />
          </button>
        </div>
      </section>

      {/* Secondary Quick Access Row: Nearby Devices + Cloud Sync */}
      <section className="grid gap-4 md:grid-cols-2">
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-[#0E1729] p-5">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-white">Nearby Participating Devices</h3>
            <p className="text-xs text-slate-400">
              {nearbyPeers.length} simulated BLE 5.2 & Wi-Fi Direct nodes in store-and-forward range.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setScreen('nearby')}
            className="min-h-[44px] shrink-0 rounded-xl border border-slate-700 bg-[#152238] px-4 text-xs font-semibold text-white hover:border-sky-400"
          >
            Inspect Mesh
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-[#0E1729] p-5">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-white">Cloud Sync & Reconciliation</h3>
            <p className="text-xs text-slate-400">
              {totalPending > 0
                ? `${totalPending} offline records awaiting cloud synchronization.`
                : 'All local transactions and emergency alerts are synchronized.'}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={syncNow}
              disabled={!hardware.isOnline || isSyncing}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              Sync
            </button>
            <button
              type="button"
              onClick={() => setScreen('sync')}
              className="min-h-[44px] rounded-xl border border-slate-700 bg-[#152238] px-3.5 text-xs font-semibold text-white hover:border-slate-500"
            >
              Details
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
