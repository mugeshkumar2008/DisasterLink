import React from 'react';
import {
  BatteryCharging,
  CloudOff,
  CloudUpload,
  Radio,
  RotateCcw,
  ShieldAlert,
  UserCheck,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useDisasterLink } from '../context/DisasterLinkContext';
import { DEMO_PERSONAS } from '../services/localDb';

export const HackathonDemoPanel: React.FC = () => {
  const {
    demoPanelOpen,
    setDemoPanelOpen,
    user,
    hardware,
    toggleSimulatedOffline,
    setSimulatedBattery,
    switchDemoPersona,
    simulateIncomingSosFromPeer,
    simulateIncomingChargeRequest,
    sendOfflinePayment,
    syncNow,
    resetDemoEnvironment,
    setScreen,
    isSyncing,
  } = useDisasterLink();

  if (!demoPanelOpen) return null;

  const handleQuickDemoPayment = async () => {
    const target = DEMO_PERSONAS.find((p) => p.id !== user?.userId) || DEMO_PERSONAS[1];
    await sendOfflinePayment({
      receiverId: target.id,
      receiverName: target.name,
      amount: 250,
      note: 'Demo offline QR payment (Medical water pack)',
      channel: 'offline_qr',
    });
    setScreen('payments');
  };

  const handleRestoreAndSync = async () => {
    toggleSimulatedOffline(false);
    setScreen('sync');
    window.setTimeout(() => {
      syncNow();
    }, 200);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Hackathon Demonstration Mode"
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-slate-700/70 bg-[#0B1324] text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-white">Hackathon Demonstration Mode</h2>
            <p className="text-xs text-slate-400">
              Judge control panel · Simulated hardware & network states are explicitly marked.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDemoPanelOpen(false)}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-700 bg-[#152238] text-slate-300 hover:text-white"
            aria-label="Close Hackathon Demo Panel"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* 1. Network Blackout Simulator */}
          <section className="space-y-2.5 rounded-2xl border border-slate-700/70 bg-[#0E1729] p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-white">1. Disaster Network State</span>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                  hardware.isOnline ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {hardware.isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
                {hardware.isOnline ? 'Online' : 'Offline (Simulated Blackout)'}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Disconnect internet to test local IndexedDB queuing, offline QR signing, and vector grid mapping.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => toggleSimulatedOffline(true)}
                className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold transition-colors ${
                  !hardware.isOnline
                    ? 'bg-[#FF5A1F] text-white'
                    : 'border border-slate-700 bg-[#152238] text-slate-200 hover:border-slate-500'
                }`}
              >
                <CloudOff className="h-4 w-4" />
                Simulate Offline
              </button>
              <button
                type="button"
                onClick={handleRestoreAndSync}
                disabled={isSyncing}
                className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold transition-colors ${
                  hardware.isOnline
                    ? 'bg-emerald-600 text-white'
                    : 'border border-slate-700 bg-[#152238] text-slate-200 hover:border-emerald-500'
                }`}
              >
                <CloudUpload className="h-4 w-4" />
                {isSyncing ? 'Syncing...' : 'Restore & Sync'}
              </button>
            </div>
          </section>

          {/* 2. Switch Simulated Users */}
          <section className="space-y-2.5 rounded-2xl border border-slate-700/70 bg-[#0E1729] p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-white">2. Switch Simulated User</span>
              <UserCheck className="h-4 w-4 text-sky-400" />
            </div>
            <div className="space-y-2">
              {DEMO_PERSONAS.map((persona) => {
                const active = user?.userId === persona.id;
                return (
                  <button
                    key={persona.id}
                    type="button"
                    onClick={() => switchDemoPersona(persona.id)}
                    className={`flex min-h-[44px] w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                      active
                        ? 'border-[#FF5A1F] bg-[#FF5A1F]/15 text-white'
                        : 'border-slate-700/80 bg-[#152238] text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <div>
                      <div className="font-semibold">{persona.name}</div>
                      <div className="text-[11px] text-slate-400">
                        {persona.role} · {persona.battery}% Battery · ₹{persona.balance} credits
                      </div>
                    </div>
                    <span className="font-mono text-[11px] text-slate-300">
                      {active ? 'Active' : 'Select'}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Simulated Battery Level */}
          <section className="space-y-2 rounded-2xl border border-slate-700/70 bg-[#0E1729] p-4">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-white">3. Simulated Battery Level</span>
              <span className="font-mono text-xs text-amber-300 tabular-nums">
                {hardware.batteryPercent}% ({hardware.batterySource === 'device_api' ? 'Device' : 'Simulated'})
              </span>
            </div>
            <input
              type="range"
              min={4}
              max={100}
              value={hardware.batteryPercent}
              onChange={(e) => setSimulatedBattery(Number(e.target.value))}
              className="w-full accent-[#FF5A1F]"
              aria-label="Simulated Battery Percentage"
            />
          </section>

          {/* 4. One-Click Scenario Triggers */}
          <section className="space-y-2.5 rounded-2xl border border-slate-700/70 bg-[#0E1729] p-4">
            <span className="block text-sm font-semibold text-white">4. Trigger Scenario Flows</span>
            <button
              type="button"
              onClick={handleQuickDemoPayment}
              className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-slate-700 bg-[#152238] px-3.5 py-2.5 text-left text-xs font-medium text-slate-100 hover:border-[#FF5A1F]"
            >
              <span>Create Simulated Offline QR Payment (₹250)</span>
              <span className="font-mono text-[#FF5A1F]">Run</span>
            </button>
            <button
              type="button"
              onClick={() => {
                simulateIncomingSosFromPeer();
                setScreen('sos');
              }}
              className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-slate-700 bg-[#152238] px-3.5 py-2.5 text-left text-xs font-medium text-slate-100 hover:border-[#FF5A1F]"
            >
              <span className="inline-flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-[#FF5A1F]" />
                Receive Simulated BLE Mesh SOS Alert
              </span>
              <span className="font-mono text-[#FF5A1F]">Run</span>
            </button>
            <button
              type="button"
              onClick={() => {
                simulateIncomingChargeRequest();
                setScreen('charging');
              }}
              className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-slate-700 bg-[#152238] px-3.5 py-2.5 text-left text-xs font-medium text-slate-100 hover:border-[#FF5A1F]"
            >
              <span className="inline-flex items-center gap-2">
                <BatteryCharging className="h-4 w-4 text-amber-400" />
                Receive Simulated Charging Request (7% Bat)
              </span>
              <span className="font-mono text-[#FF5A1F]">Run</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setScreen('nearby');
                setDemoPanelOpen(false);
              }}
              className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-slate-700 bg-[#152238] px-3.5 py-2.5 text-left text-xs font-medium text-slate-100 hover:border-sky-400"
            >
              <span className="inline-flex items-center gap-2">
                <Radio className="h-4 w-4 text-sky-400" />
                Inspect Nearby Simulated BLE / Wi-Fi Direct Nodes
              </span>
              <span className="font-mono text-sky-400">Open</span>
            </button>
          </section>

          <button
            type="button"
            onClick={resetDemoEnvironment}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
          >
            <RotateCcw className="h-4 w-4" />
            Reset Demo Local + Cloud Data
          </button>
        </div>
      </div>
    </div>
  );
};
