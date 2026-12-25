import React, { useState } from 'react';
import {
  AlertCircle,
  Battery,
  BatteryCharging,
  Check,
  MapPin,
  PlugZap,
  X,
} from 'lucide-react';
import { useDisasterLink } from '../context/DisasterLinkContext';

export const ChargingScreen: React.FC = () => {
  const {
    user,
    hardware,
    chargingProviders,
    chargingRequests,
    requestChargingAssistance,
    respondToChargingRequest,
    updateUserSettings,
    simulateIncomingChargeRequest,
  } = useDisasterLink();

  const [connectorNeeded, setConnectorNeeded] = useState('USB-C PD');
  const [urgencyNote, setUrgencyNote] = useState('Low battery — need 15 min emergency top-up');
  const [selectedProviderId, setSelectedProviderId] = useState<string>(
    chargingProviders[0]?.providerId || '',
  );

  if (!user) return null;

  const incomingForMe = chargingRequests.filter((r) => r.providerId === user.userId);
  const myOutgoing = chargingRequests.filter((r) => r.requesterId === user.userId);

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = selectedProviderId || chargingProviders[0]?.providerId;
    if (!targetId) return;
    await requestChargingAssistance({
      providerId: targetId,
      connectorNeeded,
      urgencyNote,
    });
  };

  return (
    <div className="space-y-6">
      {/* Honest Hardware Boundary Notice */}
      <div className="flex items-start gap-3 rounded-2xl border border-sky-500/30 bg-sky-500/10 p-4">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-sky-300" />
        <p className="text-xs leading-relaxed text-sky-100">
          <strong className="font-semibold">Physical Hardware Coordination Only:</strong> DisasterLink locates nearby charging volunteers and manages handoff requests. Actual electricity transfer requires physical hardware (USB-C cable, power bank, or reverse wireless charging).
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Request Charging Assistance */}
        <section className="rounded-2xl border border-slate-800 bg-[#0E1729] p-5 lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-white">Request Charging Assistance</h1>
              <p className="text-xs text-slate-400">
                Your battery: <span className="font-mono font-semibold text-amber-300 tabular-nums">{hardware.batteryPercent}%</span>
              </p>
            </div>
            <Battery className="h-6 w-6 text-amber-400" />
          </div>

          <form onSubmit={handleRequestSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Select Nearby Charging Host
              </label>
              <div className="space-y-2">
                {chargingProviders.map((provider) => {
                  const selected =
                    (selectedProviderId || chargingProviders[0]?.providerId) ===
                    provider.providerId;
                  return (
                    <button
                      key={provider.providerId}
                      type="button"
                      onClick={() => setSelectedProviderId(provider.providerId)}
                      className={`flex min-h-[64px] w-full items-center justify-between rounded-xl border p-3.5 text-left transition-colors ${
                        selected
                          ? 'border-[#FF5A1F] bg-[#FF5A1F]/15'
                          : 'border-slate-700/80 bg-[#070D19] hover:border-slate-500'
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="text-sm font-bold text-white">{provider.providerName}</div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3 text-sky-400" />
                            {provider.locationLabel} ({provider.distanceMeters}m)
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{provider.connectors.join(', ')}</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div
                          className={`text-xs font-semibold capitalize ${
                            provider.status === 'available'
                              ? 'text-emerald-400'
                              : provider.status === 'busy'
                                ? 'text-amber-400'
                                : 'text-slate-500'
                          }`}
                        >
                          {provider.status}
                        </div>
                        {provider.shareBattery && provider.batteryPercent !== null && (
                          <div className="font-mono text-xs text-slate-300 tabular-nums">
                            {provider.batteryPercent}% bat
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Required Connector
                </label>
                <select
                  value={connectorNeeded}
                  onChange={(e) => setConnectorNeeded(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-[#070D19] px-3 text-sm text-white focus:border-[#FF5A1F] focus:outline-none"
                >
                  <option value="USB-C PD">USB-C PD</option>
                  <option value="Lightning">Lightning</option>
                  <option value="Micro-USB">Micro-USB</option>
                  <option value="Power Bank Loan">Power Bank Loan</option>
                  <option value="Reverse Wireless">Reverse Wireless</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Urgency Note
                </label>
                <input
                  type="text"
                  value={urgencyNote}
                  onChange={(e) => setUrgencyNote(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-[#070D19] px-3 text-sm text-white focus:border-[#FF5A1F] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#FF5A1F] px-5 text-sm font-semibold text-white hover:bg-[#FF6E38]"
            >
              <PlugZap className="h-4 w-4" />
              Send Physical Charging Request
            </button>
          </form>

          {myOutgoing.length > 0 && (
            <div className="mt-5 space-y-2 border-t border-slate-800 pt-4">
              <h3 className="text-xs font-semibold text-slate-300">Your Outgoing Requests</h3>
              {myOutgoing.map((req) => (
                <div
                  key={req.requestId}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#070D19] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <div className="font-semibold text-white">
                      {req.providerName} · {req.connectorNeeded}
                    </div>
                    <div className="text-slate-400">
                      {req.distanceMeters}m away · {req.requestId}
                    </div>
                  </div>
                  <span
                    className={`font-semibold capitalize ${
                      req.status === 'accepted'
                        ? 'text-emerald-400'
                        : req.status === 'rejected'
                          ? 'text-rose-400'
                          : 'text-amber-300'
                    }`}
                  >
                    {req.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Right: Offer Charge & Manage Incoming Requests */}
        <section className="space-y-5 rounded-2xl border border-slate-800 bg-[#0E1729] p-5 lg:col-span-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-white">Offer Community Charging</h2>
              <p className="text-xs text-slate-400">
                Register as a provider if you have spare power bank capacity, solar pack, or generator access.
              </p>
            </div>
            <BatteryCharging className="h-6 w-6 text-emerald-400" />
          </div>

          <div className="space-y-3 rounded-xl border border-slate-800 bg-[#070D19] p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold text-white">Provider Availability</div>
                <div className="text-xs text-slate-400">
                  Broadcast your charging point to nearby low-battery users
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateUserSettings({
                    isChargingProvider: !user.isChargingProvider,
                    chargingStatus: !user.isChargingProvider ? 'available' : 'offline',
                  })
                }
                className={`min-h-[40px] rounded-xl px-4 text-xs font-semibold transition-colors ${
                  user.isChargingProvider
                    ? 'bg-emerald-600 text-white'
                    : 'border border-slate-700 bg-[#152238] text-slate-300'
                }`}
              >
                {user.isChargingProvider ? 'Hosting Active' : 'Enable Hosting'}
              </button>
            </div>

            {user.isChargingProvider && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-3">
                <div className="flex items-center gap-2">
                  {(['available', 'busy', 'offline'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => updateUserSettings({ chargingStatus: status })}
                      className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold capitalize ${
                        user.chargingStatus === status
                          ? 'bg-[#FF5A1F] text-white'
                          : 'bg-[#152238] text-slate-300'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    updateUserSettings({ shareBatteryLevel: !user.shareBatteryLevel })
                  }
                  className="text-xs text-sky-300 underline-offset-2 hover:underline"
                >
                  {user.shareBatteryLevel
                    ? `Sharing Battery (${hardware.batteryPercent}%)`
                    : 'Battery % Hidden'}
                </button>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Incoming Requests to You</h3>
              <button
                type="button"
                onClick={simulateIncomingChargeRequest}
                className="min-h-[36px] rounded-lg border border-slate-700 bg-[#152238] px-3 text-xs font-medium text-amber-300 hover:border-amber-400"
              >
                Simulate Request
              </button>
            </div>

            {incomingForMe.length === 0 ? (
              <p className="rounded-xl border border-slate-800 bg-[#070D19] py-6 text-center text-xs text-slate-400">
                No incoming charging requests right now. Tap "Simulate Request" to test accept/reject flow.
              </p>
            ) : (
              <div className="space-y-2.5">
                {incomingForMe.map((req) => (
                  <div
                    key={req.requestId}
                    className="space-y-2.5 rounded-xl border border-slate-800 bg-[#070D19] p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-white">
                          {req.requesterName}{' '}
                          <span className="font-mono text-xs text-rose-400 tabular-nums">
                            ({req.requesterBatteryPercent}% bat)
                          </span>
                        </div>
                        <div className="text-xs text-slate-400">
                          Needs {req.connectorNeeded} · {req.distanceMeters}m away
                        </div>
                        <p className="mt-1 text-xs text-slate-300">{req.urgencyNote}</p>
                      </div>
                      <span className="text-xs font-semibold capitalize text-amber-300">
                        {req.status}
                      </span>
                    </div>

                    {req.status === 'pending' && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => respondToChargingRequest(req.requestId, 'accepted')}
                          className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 text-xs font-semibold text-white hover:bg-emerald-500"
                        >
                          <Check className="h-4 w-4" />
                          Accept Handoff
                        </button>
                        <button
                          type="button"
                          onClick={() => respondToChargingRequest(req.requestId, 'rejected')}
                          className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-[#152238] text-xs font-semibold text-slate-300 hover:border-rose-500 hover:text-rose-300"
                        >
                          <X className="h-4 w-4" />
                          Decline
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
