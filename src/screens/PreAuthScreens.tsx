import React, { useEffect, useState } from 'react';
import { ArrowRight, BatteryCharging, QrCode, Radio, ShieldCheck, UserPlus } from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { useDisasterLink } from '../context/DisasterLinkContext';
import { DEMO_PERSONAS } from '../services/localDb';

export const SplashScreen: React.FC = () => {
  const { hydrated, user, onboardingCompleted, setScreen } = useDisasterLink();

  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => {
      if (user) {
        setScreen('home');
      } else if (onboardingCompleted) {
        setScreen('auth');
      } else {
        setScreen('onboarding');
      }
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [hydrated, user, onboardingCompleted, setScreen]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#070D19] px-6 text-center">
      <div className="flex flex-col items-center gap-5">
        <BrandMark size={76} />
        <div className="space-y-2">
          <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
            DisasterLink
          </h1>
          <p className="text-base font-medium text-[#FF5A1F] sm:text-lg">
            Stay Connected. Stay Safe. Stay Alive.
          </p>
        </div>
        <p className="max-w-md text-sm leading-relaxed text-slate-400">
          Offline-first emergency coordination, cryptographic QR relief payments, and peer-relayed SOS beacons.
        </p>
        <button
          type="button"
          onClick={() => setScreen(user ? 'home' : onboardingCompleted ? 'auth' : 'onboarding')}
          className="mt-4 inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#FF5A1F] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#FF6E38]"
        >
          Continue
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

const ONBOARDING_SLIDES = [
  {
    icon: QrCode,
    title: '01. Offline QR Digital Payments',
    body: 'Exchange limited-value relief credits using cryptographically signed QR codes even during total telecom blackouts. Every transaction is stored locally and automatically reconciled when internet returns.',
    note: 'Prototype uses a simulated emergency wallet with ECDSA signatures — separate from bank or UPI networks.',
  },
  {
    icon: Radio,
    title: '02. Store-and-Forward SOS & Location',
    body: 'Broadcast medical, trapped, supply, or safe-status alerts with GPS coordinates. When networks are down, messages queue locally and relay across nearby participating devices.',
    note: 'Browser sandboxes use clearly labelled Simulated BLE & Wi-Fi Direct relays alongside real Geolocation APIs.',
  },
  {
    icon: BatteryCharging,
    title: '03. Community Hardware Charging',
    body: 'Locate nearby citizens and responders willing to share USB-C, reverse wireless, or power-bank charging. Coordinate safe handoffs when device batteries run critically low.',
    note: 'Coordinates physical hardware charging only — electricity is never transferred digitally.',
  },
];

export const OnboardingScreen: React.FC = () => {
  const { completeOnboarding } = useDisasterLink();
  const [step, setStep] = useState(0);
  const current = ONBOARDING_SLIDES[step];
  const Icon = current.icon;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#070D19] px-4 py-8">
      <div className="w-full max-w-xl rounded-3xl border border-slate-800 bg-[#0E1729] p-6 shadow-2xl sm:p-8">
        <div className="mb-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BrandMark size={36} />
            <span className="text-base font-bold text-white">DisasterLink</span>
          </div>
          <button
            type="button"
            onClick={completeOnboarding}
            className="min-h-[40px] px-3 text-xs font-medium text-slate-400 hover:text-white"
          >
            Skip
          </button>
        </div>

        <div className="mb-8 space-y-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FF5A1F]/15 text-[#FF5A1F]">
            <Icon className="h-7 w-7" />
          </div>
          <h2 className="text-2xl font-bold text-white sm:text-3xl">{current.title}</h2>
          <p className="text-sm leading-relaxed text-slate-300 sm:text-base">{current.body}</p>
          <p className="rounded-xl border border-slate-700/70 bg-[#070D19] px-4 py-3 text-xs text-slate-400">
            {current.note}
          </p>
        </div>

        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            {ONBOARDING_SLIDES.map((s, idx) => (
              <button
                key={s.title}
                type="button"
                aria-label={`Slide ${idx + 1}`}
                onClick={() => setStep(idx)}
                className={`h-2.5 rounded-full transition-all ${
                  idx === step ? 'w-8 bg-[#FF5A1F]' : 'w-2.5 bg-slate-700 hover:bg-slate-600'
                }`}
              />
            ))}
          </div>

          {step < ONBOARDING_SLIDES.length - 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s + 1)}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#FF5A1F] px-6 text-sm font-semibold text-white hover:bg-[#FF6E38]"
            >
              Next
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={completeOnboarding}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#FF5A1F] px-6 text-sm font-semibold text-white hover:bg-[#FF6E38]"
            >
              Set Up Identity
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export const AuthScreen: React.FC = () => {
  const { registerUser, switchDemoPersona, firebaseUser, signInGoogle } = useDisasterLink();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<'Civilian' | 'Medic' | 'Responder'>('Civilian');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (phone.trim().length < 6) {
      setError('Please enter a valid contact phone number.');
      return;
    }
    setSubmitting(true);
    try {
      await registerUser({ name, phone, role });
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleContinue = async () => {
    await signInGoogle();
    if (!name && firebaseUser?.displayName) {
      setName(firebaseUser.displayName);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#070D19] px-4 py-8">
      <div className="grid w-full max-w-4xl gap-6 lg:grid-cols-12">
        <div className="rounded-3xl border border-slate-800 bg-[#0E1729] p-6 sm:p-8 lg:col-span-7">
          <div className="mb-6 flex items-center gap-3">
            <BrandMark size={40} />
            <div>
              <h1 className="text-xl font-bold text-white">Create Offline Digital Identity</h1>
              <p className="text-xs text-slate-400">
                Generates local ECDSA P-256 keys & encrypted IndexedDB storage.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Full Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Ananya Rao"
                className="min-h-[48px] w-full rounded-xl border border-slate-700 bg-[#070D19] px-4 text-sm text-white placeholder-slate-500 focus:border-[#FF5A1F] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Phone Number</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. +91 98765 43210"
                className="min-h-[48px] w-full rounded-xl border border-slate-700 bg-[#070D19] px-4 text-sm text-white placeholder-slate-500 focus:border-[#FF5A1F] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Community Role</label>
              <div className="grid grid-cols-3 gap-2">
                {(['Civilian', 'Medic', 'Responder'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={`min-h-[44px] rounded-xl border text-xs font-semibold transition-colors ${
                      role === r
                        ? 'border-[#FF5A1F] bg-[#FF5A1F]/15 text-white'
                        : 'border-slate-700 bg-[#152238] text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            {error && <p className="text-xs text-rose-400">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#FF5A1F] px-6 text-sm font-semibold text-white hover:bg-[#FF6E38] disabled:opacity-60"
            >
              <UserPlus className="h-4 w-4" />
              {submitting ? 'Generating Cryptographic Identity...' : 'Register & Enter DisasterLink'}
            </button>
          </form>

          <div className="mt-5 border-t border-slate-800 pt-4">
            {firebaseUser ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
                <span className="truncate">
                  Cloud backup linked: <strong className="font-semibold text-white">{firebaseUser.email || firebaseUser.displayName}</strong>
                </span>
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
              </div>
            ) : (
              <button
                type="button"
                onClick={handleGoogleContinue}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-[#152238] px-4 text-xs font-semibold text-slate-200 transition-colors hover:border-[#FF5A1F] hover:text-white"
              >
                <ShieldCheck className="h-4 w-4 text-[#FF5A1F]" />
                Sign in with Google for Cloud Sync
              </button>
            )}
            <p className="mt-2 text-center text-[11px] text-slate-500">
              Optional. Offline identity, payments, and SOS work locally without signing in.
            </p>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-3xl border border-slate-800 bg-[#0E1729] p-6 sm:p-8 lg:col-span-5">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
              <ShieldCheck className="h-4 w-4" />
              Hackathon Quick-Login Personas
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              Judges can jump straight into pre-seeded disaster scenarios with one tap, or switch users anytime from Demo Mode.
            </p>
            <div className="space-y-2.5">
              {DEMO_PERSONAS.map((persona) => (
                <button
                  key={persona.id}
                  type="button"
                  onClick={() => switchDemoPersona(persona.id)}
                  className="flex min-h-[52px] w-full items-center justify-between rounded-xl border border-slate-700/80 bg-[#152238] px-4 py-3 text-left transition-colors hover:border-[#FF5A1F]"
                >
                  <div>
                    <div className="text-sm font-semibold text-white">{persona.name}</div>
                    <div className="text-xs text-slate-400">
                      {persona.role} · {persona.battery}% Battery · ₹{persona.balance}
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-[#FF5A1F]" />
                </button>
              ))}
            </div>
          </div>

          <p className="mt-6 text-[11px] leading-relaxed text-slate-500">
            Even when disaster disconnects the world, people should still be able to help each other.
          </p>
        </div>
      </div>
    </div>
  );
};
