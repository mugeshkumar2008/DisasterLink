import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Droplets,
  HeartPulse,
  LifeBuoy,
  MapPin,
  Radio,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { useDisasterLink } from '../context/DisasterLinkContext';
import type { EmergencyCategory } from '../types/disasterlink';

const CATEGORIES: Array<{
  id: EmergencyCategory;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  isSafe?: boolean;
}> = [
  {
    id: 'medical',
    label: 'Medical emergency',
    description: 'Injury, trauma, critical medication needed',
    icon: HeartPulse,
  },
  {
    id: 'trapped',
    label: 'Trapped person',
    description: 'Collapsed structure, floodwater, or blocked exit',
    icon: AlertTriangle,
  },
  {
    id: 'food_water',
    label: 'Food and water needed',
    description: 'Potable water, rations, or infant supplies',
    icon: Droplets,
  },
  {
    id: 'rescue',
    label: 'Rescue required',
    description: 'Immediate evacuation or boat/team extraction',
    icon: LifeBuoy,
  },
  {
    id: 'safe',
    label: 'Safe and secure',
    description: 'Confirm safety to family & local responders',
    icon: ShieldCheck,
    isSafe: true,
  },
];

export const SosScreen: React.FC = () => {
  const {
    user,
    hardware,
    sosMessages,
    nearbyPeers,
    sendSosAlert,
    relaySosThroughMesh,
    refreshGpsLocation,
    setScreen,
  } = useDisasterLink();

  const [selectedCategory, setSelectedCategory] = useState<EmergencyCategory>('medical');
  const [details, setDetails] = useState('');
  const [sending, setSending] = useState(false);

  const handleBroadcast = async () => {
    setSending(true);
    try {
      await sendSosAlert({ category: selectedCategory, details });
      setDetails('');
    } finally {
      setSending(false);
    }
  };

  const activeCategory = CATEGORIES.find((c) => c.id === selectedCategory) || CATEGORIES[0];

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Primary SOS Trigger & Category Selection */}
        <section className="rounded-2xl border border-slate-800 bg-[#0E1729] p-5 sm:p-6 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-xl font-bold text-white sm:text-2xl">Emergency SOS Broadcast</h1>
              <p className="text-xs text-slate-400">
                {hardware.isOnline
                  ? 'Stores locally and queues for rescue cloud sync.'
                  : 'Offline mode: saves to IndexedDB & relays via simulated BLE/Wi-Fi Direct mesh.'}
              </p>
            </div>
            <button
              type="button"
              onClick={refreshGpsLocation}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-700 bg-[#152238] px-3 text-xs font-medium text-slate-200 hover:border-sky-400"
            >
              <MapPin className="h-3.5 w-3.5 text-sky-400" />
              Refresh GPS
            </button>
          </div>

          {/* 5 Emergency Categories */}
          <div className="grid gap-2.5 sm:grid-cols-2">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`flex min-h-[60px] items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                    active
                      ? cat.isSafe
                        ? 'border-emerald-500 bg-emerald-500/15 text-white'
                        : 'border-[#FF5A1F] bg-[#FF5A1F]/15 text-white'
                      : 'border-slate-700/80 bg-[#070D19] text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <Icon
                    className={`mt-0.5 h-5 w-5 shrink-0 ${
                      cat.isSafe ? 'text-emerald-400' : 'text-[#FF5A1F]'
                    }`}
                  />
                  <div>
                    <div className="text-sm font-semibold">{cat.label}</div>
                    <div className="text-[11px] text-slate-400">{cat.description}</div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-4 space-y-2">
            <label className="block text-xs font-medium text-slate-300">
              Situation Details & Headcount (Optional)
            </label>
            <textarea
              rows={2}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="e.g. 3 adults on 2nd floor, water rising, need medical kit..."
              className="w-full rounded-xl border border-slate-700 bg-[#070D19] p-3 text-sm text-white placeholder-slate-500 focus:border-[#FF5A1F] focus:outline-none"
            />
          </div>

          {/* Coordinates Preview */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#070D19] px-3.5 py-2.5 text-xs">
            <span className="text-slate-400">
              Attached GPS:{' '}
              <span className="font-mono text-slate-200 tabular-nums">
                {user?.locationPermissionGranted
                  ? `${hardware.gpsLat.toFixed(5)}, ${hardware.gpsLng.toFixed(5)} (${hardware.gpsSource === 'device_gps' ? 'Device GPS' : 'Simulated'})`
                  : 'Hidden (Location permission off)'}
              </span>
            </span>
            <span className="text-sky-400 tabular-nums">
              {nearbyPeers.length} relay peers nearby
            </span>
          </div>

          {/* Large High-Contrast Emergency SOS Button */}
          <button
            type="button"
            onClick={handleBroadcast}
            disabled={sending}
            className={`mt-5 flex min-h-[64px] w-full items-center justify-center gap-3 rounded-2xl px-6 text-base font-extrabold tracking-wide text-white shadow-lg transition-transform active:scale-[0.99] ${
              activeCategory.isSafe
                ? 'bg-emerald-600 hover:bg-emerald-500'
                : 'bg-[#FF5A1F] hover:bg-[#FF6E38]'
            }`}
          >
            <Send className="h-5 w-5" />
            {sending
              ? 'Broadcasting...'
              : activeCategory.isSafe
                ? 'BROADCAST SAFE & SECURE STATUS'
                : `SEND SOS — ${activeCategory.label.toUpperCase()}`}
          </button>
        </section>

        {/* Nearby People Needing Help vs Safe Feed */}
        <section className="flex flex-col rounded-2xl border border-slate-800 bg-[#0E1729] p-5 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-white">Emergency & Safe Feed</h2>
              <p className="text-xs text-slate-400">
                Store-and-forward packets & synced beacons
              </p>
            </div>
            <button
              type="button"
              onClick={() => setScreen('location')}
              className="min-h-[38px] rounded-lg border border-slate-700 bg-[#152238] px-3 text-xs font-medium text-slate-200 hover:border-sky-400"
            >
              View Map
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto">
            {sosMessages.map((msg) => {
              const isSafe = msg.category === 'safe';
              return (
                <div
                  key={msg.msgId}
                  className="space-y-2 rounded-xl border border-slate-800 bg-[#070D19] p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        {isSafe ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        ) : (
                          <AlertTriangle className="h-4 w-4 text-[#FF5A1F]" />
                        )}
                        <span className="text-sm font-bold text-white">{msg.userName}</span>
                      </div>
                      <div className="mt-0.5 text-xs font-medium text-slate-400">
                        {msg.category.replace('_', ' ')} ·{' '}
                        {new Date(msg.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>
                    <span
                      className={`text-xs font-semibold ${
                        msg.syncStatus === 'synced'
                          ? 'text-emerald-400'
                          : msg.syncStatus === 'relayed'
                            ? 'text-sky-400'
                            : 'text-amber-400'
                      }`}
                    >
                      {msg.syncStatus === 'synced'
                        ? 'Synced'
                        : msg.syncStatus === 'relayed'
                          ? 'BLE Relayed'
                          : 'Queued'}
                    </span>
                  </div>

                  <p className="text-xs leading-relaxed text-slate-300">{msg.details}</p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 font-mono text-[11px] text-slate-400">
                    <span>
                      {msg.latitude !== null && msg.longitude !== null
                        ? `${msg.latitude.toFixed(4)}, ${msg.longitude.toFixed(4)}`
                        : 'No GPS'}{' '}
                      · Hops: {msg.relayHops}
                    </span>
                    <button
                      type="button"
                      onClick={() => relaySosThroughMesh(msg.msgId)}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-700 bg-[#152238] px-2.5 text-[11px] font-medium text-sky-300 hover:border-sky-400"
                    >
                      <Radio className="h-3 w-3" />
                      Relay Hop
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
