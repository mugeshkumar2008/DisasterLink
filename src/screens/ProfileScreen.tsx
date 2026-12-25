import React, { useMemo } from 'react';
import {
  KeyRound,
  Lock,
  LogOut,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import { QrCodeDisplay } from '../components/QrWidgets';
import { useDisasterLink } from '../context/DisasterLinkContext';

export const ProfileScreen: React.FC = () => {
  const {
    user,
    firebaseUser,
    signInGoogle,
    signOutGoogle,
    hardware,
    updateUserSettings,
    setDemoPanelOpen,
    setScreen,
    logoutUser,
  } = useDisasterLink();

  const identityQr = useMemo(() => {
    if (!user) return '';
    return JSON.stringify({
      type: 'DISASTERLINK_ID',
      userId: user.userId,
      name: user.name,
      role: user.role,
      keyFingerprint: user.keyFingerprint,
    });
  }, [user]);

  if (!user) return null;

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Digital Identity & Scannable QR */}
        <section className="flex flex-col items-center rounded-2xl border border-slate-800 bg-[#0E1729] p-6 text-center lg:col-span-5">
          <QrCodeDisplay value={identityQr} size={188} label="DisasterLink Digital Identity QR" />
          <h1 className="mt-4 text-xl font-bold text-white">{user.name}</h1>
          <div className="mt-1 font-mono text-xs text-[#FF5A1F]">{user.userId}</div>
          <div className="mt-1 text-xs text-slate-400">
            {user.phone} · {user.role}
          </div>

          <div className="mt-5 w-full space-y-2 rounded-xl border border-slate-800 bg-[#070D19] p-3.5 text-left text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-slate-400">
                <KeyRound className="h-3.5 w-3.5 text-sky-400" />
                ECDSA P-256 Key Fingerprint
              </span>
              <span className="font-mono font-semibold text-white">{user.keyFingerprint}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-slate-400">
                <Lock className="h-3.5 w-3.5 text-emerald-400" />
                Local Key Vault
              </span>
              <span className="font-semibold text-emerald-400">AES-GCM Encrypted</span>
            </div>
          </div>
        </section>

        {/* Privacy, Hardware Permissions & App Controls */}
        <section className="space-y-4 rounded-2xl border border-slate-800 bg-[#0E1729] p-6 lg:col-span-7">
          <div>
            <h2 className="text-lg font-bold text-white">Security & Hardware Preferences</h2>
            <p className="text-xs text-slate-400">
              Private keys remain sealed in local browser storage and are never transmitted to the server.
            </p>
          </div>

          <div className="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-[#070D19]">
            <div className="flex items-center justify-between gap-4 p-4">
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-4 w-4 text-sky-400" />
                <div>
                  <div className="text-sm font-semibold text-white">Cloud Backup Account</div>
                  <div className="text-xs text-slate-400">
                    {firebaseUser
                      ? `Signed in as ${firebaseUser.email || firebaseUser.displayName}`
                      : 'Sign in with Google to synchronize offline records securely'}
                  </div>
                </div>
              </div>
              {firebaseUser ? (
                <button
                  type="button"
                  onClick={signOutGoogle}
                  className="min-h-[38px] shrink-0 rounded-lg border border-slate-700 bg-[#152238] px-3.5 text-xs font-semibold text-slate-200 hover:border-slate-500"
                >
                  Sign Out
                </button>
              ) : (
                <button
                  type="button"
                  onClick={signInGoogle}
                  className="min-h-[38px] shrink-0 rounded-lg bg-[#FF5A1F] px-3.5 text-xs font-semibold text-white hover:bg-[#FF6E38]"
                >
                  Sign in with Google
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-4 p-4">
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 text-sky-400" />
                <div>
                  <div className="text-sm font-semibold text-white">Location Sharing Permission</div>
                  <div className="text-xs text-slate-400">
                    Attach GPS coordinates to SOS alerts and live sector map
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateUserSettings({
                    locationPermissionGranted: !user.locationPermissionGranted,
                    shareLiveLocation: !user.locationPermissionGranted,
                  })
                }
                className={`min-h-[38px] shrink-0 rounded-lg px-3.5 text-xs font-semibold ${
                  user.locationPermissionGranted
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {user.locationPermissionGranted ? 'Granted' : 'Disabled'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-4 p-4">
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-4 w-4 text-amber-400" />
                <div>
                  <div className="text-sm font-semibold text-white">Voluntary Battery Share</div>
                  <div className="text-xs text-slate-400">
                    Display your battery ({hardware.batteryPercent}%) when hosting charging
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => updateUserSettings({ shareBatteryLevel: !user.shareBatteryLevel })}
                className={`min-h-[38px] shrink-0 rounded-lg px-3.5 text-xs font-semibold ${
                  user.shareBatteryLevel
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {user.shareBatteryLevel ? 'Shared' : 'Private'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-4 p-4">
              <div className="flex items-start gap-3">
                <RefreshCw className="mt-0.5 h-4 w-4 text-[#FF5A1F]" />
                <div>
                  <div className="text-sm font-semibold text-white">Auto-Sync on Reconnect</div>
                  <div className="text-xs text-slate-400">
                    Automatically flush queued transactions & SOS when internet returns
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => updateUserSettings({ autoSyncOnReconnect: !user.autoSyncOnReconnect })}
                className={`min-h-[38px] shrink-0 rounded-lg px-3.5 text-xs font-semibold ${
                  user.autoSyncOnReconnect
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {user.autoSyncOnReconnect ? 'Enabled' : 'Manual'}
              </button>
            </div>
          </div>

          <div className="grid gap-3 pt-2 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => setScreen('nearby')}
              className="min-h-[44px] rounded-xl border border-slate-700 bg-[#152238] px-3 text-xs font-semibold text-white hover:border-sky-400"
            >
              Nearby Devices
            </button>
            <button
              type="button"
              onClick={() => setScreen('sync')}
              className="min-h-[44px] rounded-xl border border-slate-700 bg-[#152238] px-3 text-xs font-semibold text-white hover:border-emerald-400"
            >
              Sync Dashboard
            </button>
            <button
              type="button"
              onClick={() => setDemoPanelOpen(true)}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#FF5A1F]/50 bg-[#FF5A1F]/15 px-3 text-xs font-semibold text-[#FF5A1F] hover:bg-[#FF5A1F]/25"
            >
              <Sliders className="h-3.5 w-3.5" />
              Demo Mode
            </button>
          </div>

          <button
            type="button"
            onClick={logoutUser}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-[#070D19] text-xs font-semibold text-slate-300 hover:border-rose-500/60 hover:text-rose-300"
          >
            <LogOut className="h-4 w-4" />
            Switch Account / Return to Registration
          </button>
        </section>
      </div>
    </div>
  );
};
