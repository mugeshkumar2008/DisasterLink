import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Compass, Lock, MapPin, ShieldCheck } from 'lucide-react';
import { TacticalMap } from '../components/TacticalMap';
import { useDisasterLink } from '../context/DisasterLinkContext';

export const LocationScreen: React.FC = () => {
  const {
    user,
    hardware,
    sosMessages,
    chargingProviders,
    nearbyPeers,
    refreshGpsLocation,
    updateUserSettings,
  } = useDisasterLink();

  const [filter, setFilter] = useState<'all' | 'help' | 'safe'>('all');

  if (!user) return null;

  const peopleList = sosMessages.filter((m) => {
    if (filter === 'help') return m.category !== 'safe';
    if (filter === 'safe') return m.category === 'safe';
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-800 bg-[#0E1729] p-5 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold text-white sm:text-2xl">Location Sharing & Sector Map</h1>
          <p className="text-xs text-slate-400">
            Google Maps live view when online, switching seamlessly to an offline vector coordinate grid during blackouts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() =>
              updateUserSettings({
                locationPermissionGranted: !user.locationPermissionGranted,
                shareLiveLocation: !user.locationPermissionGranted,
              })
            }
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 text-xs font-semibold transition-colors ${
              user.locationPermissionGranted
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-slate-700 bg-[#152238] text-slate-300'
            }`}
          >
            <Lock className="h-3.5 w-3.5" />
            {user.locationPermissionGranted ? 'Location Consent: Granted' : 'Location Consent: Off'}
          </button>

          <button
            type="button"
            onClick={refreshGpsLocation}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#FF5A1F] px-4 text-xs font-semibold text-white hover:bg-[#FF6E38]"
          >
            <Compass className="h-4 w-4" />
            Detect GPS
          </button>
        </div>
      </div>

      {/* Coordinates Strip */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-[#0E1729] p-4">
          <div className="text-xs text-slate-400">Current Latitude</div>
          <div className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
            {user.locationPermissionGranted ? hardware.gpsLat.toFixed(6) : 'Withheld'}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0E1729] p-4">
          <div className="text-xs text-slate-400">Current Longitude</div>
          <div className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
            {user.locationPermissionGranted ? hardware.gpsLng.toFixed(6) : 'Withheld'}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0E1729] p-4">
          <div className="text-xs text-slate-400">GPS Signal Source</div>
          <div className="mt-1 text-base font-bold text-sky-300">
            {hardware.gpsSource === 'device_gps'
              ? `Device GPS (±${hardware.gpsAccuracy ?? 15}m)`
              : 'Simulated Sector GPS'}
          </div>
        </div>
      </div>

      {/* Map */}
      <TacticalMap
        centerLat={hardware.gpsLat}
        centerLng={hardware.gpsLng}
        isOnline={hardware.isOnline}
        shareLocationEnabled={user.locationPermissionGranted && user.shareLiveLocation}
        sosMessages={sosMessages}
        chargingProviders={chargingProviders}
        nearbyPeers={nearbyPeers}
      />

      {/* Nearby People Needing Help vs Safe */}
      <section className="rounded-2xl border border-slate-800 bg-[#0E1729] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white">Nearby Citizens Status</h2>
            <p className="text-xs text-slate-400">
              People requesting emergency help and people confirmed safe & secure.
            </p>
          </div>
          <div className="inline-flex rounded-xl bg-[#070D19] p-1">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'help', label: 'Need Help' },
                { id: 'safe', label: 'Safe' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                  filter === tab.id ? 'bg-[#152238] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {peopleList.map((person) => {
            const isSafe = person.category === 'safe';
            return (
              <div
                key={person.msgId}
                className="flex items-start justify-between gap-3 rounded-xl border border-slate-800 bg-[#070D19] p-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {isSafe ? (
                      <ShieldCheck className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 text-[#FF5A1F]" />
                    )}
                    <span className="text-sm font-bold text-white">{person.userName}</span>
                  </div>
                  <p className="text-xs text-slate-300">{person.details}</p>
                  <div className="flex items-center gap-2 font-mono text-[11px] text-slate-400">
                    <MapPin className="h-3 w-3 text-sky-400" />
                    <span>
                      {person.latitude !== null && person.longitude !== null
                        ? `${person.latitude.toFixed(4)}, ${person.longitude.toFixed(4)}`
                        : 'Coordinates unavailable'}
                    </span>
                  </div>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 text-xs font-semibold ${
                    isSafe ? 'text-emerald-400' : 'text-[#FF5A1F]'
                  }`}
                >
                  {isSafe ? <CheckCircle2 className="h-3.5 w-3.5" /> : null}
                  {isSafe ? 'Safe' : person.category.replace('_', ' ')}
                </span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
