import React from 'react';
import {
  BatteryCharging,
  Home,
  QrCode,
  ShieldAlert,
  Sliders,
  User,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { BrandMark } from './components/BrandMark';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HackathonDemoPanel } from './components/HackathonDemoPanel';
import { DisasterLinkProvider, useDisasterLink } from './context/DisasterLinkContext';
import { ChargingScreen } from './screens/ChargingScreen';
import { HomeDashboardScreen } from './screens/HomeDashboardScreen';
import { LocationScreen } from './screens/LocationScreen';
import { NearbyDevicesScreen, SyncDashboardScreen } from './screens/NetworkAndSyncScreens';
import { PaymentsScreen } from './screens/PaymentsScreen';
import { AuthScreen, OnboardingScreen, SplashScreen } from './screens/PreAuthScreens';
import { ProfileScreen } from './screens/ProfileScreen';
import { SosScreen } from './screens/SosScreen';
import type { BottomTab, ScreenId } from './types/disasterlink';

const BOTTOM_TABS: Array<{
  id: BottomTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'payments', label: 'Payments', icon: QrCode },
  { id: 'sos', label: 'SOS', icon: ShieldAlert },
  { id: 'charging', label: 'Charging', icon: BatteryCharging },
  { id: 'profile', label: 'Profile', icon: User },
];

const DESKTOP_LINKS: Array<{ id: ScreenId; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'payments', label: 'Payments' },
  { id: 'sos', label: 'SOS' },
  { id: 'location', label: 'Map' },
  { id: 'charging', label: 'Charging' },
  { id: 'nearby', label: 'Mesh' },
  { id: 'sync', label: 'Sync' },
];

const AppShell: React.FC = () => {
  const {
    screen,
    setScreen,
    user,
    hardware,
    toggleSimulatedOffline,
    setDemoPanelOpen,
    toasts,
    dismissToast,
  } = useDisasterLink();
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = React.useState(false);

  React.useEffect(() => {
    const handleQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  if (screen === 'splash') return <SplashScreen />;
  if (screen === 'onboarding') return <OnboardingScreen />;
  if (screen === 'auth' || !user) return <AuthScreen />;

  const activeBottomTab: BottomTab =
    screen === 'location' || screen === 'nearby' || screen === 'sync'
      ? 'home'
      : (screen as BottomTab);

  return (
    <div className="min-h-screen bg-[#070D19] text-slate-100">
      {mapsQuotaExceeded && (
        <div className="sticky top-0 z-50 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs text-amber-900 shadow-sm md:text-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-amber-950 underline hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Compact Top App Bar (3-zone contract, <=56px height) */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#070D19]/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-6 px-4">
          <button
            type="button"
            onClick={() => setScreen('home')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 text-left"
          >
            <BrandMark size={30} />
            <span className="font-display text-base font-bold tracking-tight text-white">
              DisasterLink
            </span>
          </button>

          <nav className="hidden items-center gap-5 lg:flex" aria-label="Primary Navigation">
            {DESKTOP_LINKS.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => setScreen(link.id)}
                className={`whitespace-nowrap shrink-0 text-sm font-medium transition-colors ${
                  screen === link.id
                    ? 'text-[#FF5A1F]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {link.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => toggleSimulatedOffline()}
              aria-label="Toggle Online or Simulated Offline Mode"
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                hardware.isOnline
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'bg-amber-500/20 text-amber-300'
              }`}
            >
              {hardware.isOnline ? (
                <Wifi className="h-3.5 w-3.5" />
              ) : (
                <WifiOff className="h-3.5 w-3.5" />
              )}
              <span>{hardware.isOnline ? 'Online' : 'Offline'}</span>
            </button>

            <button
              type="button"
              onClick={() => setDemoPanelOpen(true)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#FF5A1F] px-3 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-[#FF6E38]"
            >
              <Sliders className="h-3.5 w-3.5" />
              <span>Demo Mode</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 pb-24 pt-5 lg:pb-12">
        {screen === 'home' && <HomeDashboardScreen />}
        {screen === 'payments' && <PaymentsScreen />}
        {screen === 'sos' && <SosScreen />}
        {screen === 'location' && <LocationScreen />}
        {screen === 'charging' && <ChargingScreen />}
        {screen === 'nearby' && <NearbyDevicesScreen />}
        {screen === 'sync' && <SyncDashboardScreen />}
        {screen === 'profile' && <ProfileScreen />}
      </main>

      {/* Fixed Bottom Tab Bar (Mobile & Tablet thumb zone) */}
      <nav
        aria-label="Bottom Navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-800 bg-[#070D19]/95 backdrop-blur-md lg:hidden pb-safe"
      >
        <div className="mx-auto grid h-16 max-w-lg grid-cols-5 items-center">
          {BOTTOM_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeBottomTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setScreen(tab.id)}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-1 transition-colors ${
                  active ? 'text-[#FF5A1F]' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[11px] font-medium tracking-tight">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Non-blocking Toast Stack */}
      {toasts.length > 0 && (
        <div className="pointer-events-none fixed right-4 top-16 z-50 flex w-full max-w-sm flex-col gap-2 pl-8">
          {toasts.map((t) => (
            <div
              key={t.id}
              className="pointer-events-auto flex items-start justify-between gap-3 rounded-xl border border-slate-700 bg-[#0E1729]/95 p-3.5 shadow-xl backdrop-blur-md"
            >
              <div className="space-y-0.5">
                <div
                  className={`text-xs font-bold ${
                    t.tone === 'danger'
                      ? 'text-[#FF5A1F]'
                      : t.tone === 'success'
                        ? 'text-emerald-400'
                        : t.tone === 'warning'
                          ? 'text-amber-300'
                          : 'text-sky-300'
                  }`}
                >
                  {t.title}
                </div>
                <p className="text-xs text-slate-300">{t.detail}</p>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="text-slate-400 hover:text-white"
                aria-label="Dismiss notification"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      <HackathonDemoPanel />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <DisasterLinkProvider>
        <AppShell />
      </DisasterLinkProvider>
    </ErrorBoundary>
  );
}
