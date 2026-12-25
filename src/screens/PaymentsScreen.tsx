import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  QrCode,
  ScanLine,
  ShieldCheck,
} from 'lucide-react';
import { QrCodeDisplay, QrScannerModal } from '../components/QrWidgets';
import { useDisasterLink } from '../context/DisasterLinkContext';
import { DEMO_PERSONAS } from '../services/localDb';

export const PaymentsScreen: React.FC = () => {
  const { user, hardware, transactions, sendOfflinePayment, syncNow, isSyncing } = useDisasterLink();

  const [mode, setMode] = useState<'send' | 'receive'>('send');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'pending' | 'synced'>('all');
  const [scannerOpen, setScannerOpen] = useState(false);

  const [receiverId, setReceiverId] = useState('DL-5502-MEERA');
  const [receiverName, setReceiverName] = useState('Dr. Meera Nair');
  const [amount, setAmount] = useState('250');
  const [note, setNote] = useState('Emergency medicine & clean water');
  const [requestAmount, setRequestAmount] = useState('250');
  const [scanSourceLabel, setScanSourceLabel] = useState<string | null>(null);
  const [formMessage, setFormMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null,
  );

  const receiveQrPayload = useMemo(() => {
    if (!user) return '';
    return JSON.stringify({
      type: 'DISASTERLINK_PAY_REQ',
      userId: user.userId,
      name: user.name,
      keyFingerprint: user.keyFingerprint,
      amount: Number(requestAmount) || undefined,
      note: 'Offline relief credit request (Simulated)',
      timestamp: new Date().toISOString(),
    });
  }, [user, requestAmount]);

  const filteredTxs = useMemo(() => {
    return transactions.filter((t) => {
      if (historyFilter === 'pending') return t.syncStatus === 'pending';
      if (historyFilter === 'synced') return t.syncStatus === 'synced';
      return true;
    });
  }, [transactions, historyFilter]);

  if (!user) return null;

  const dailyPct = Math.min(100, Math.round((user.dailyOfflineSpent / user.dailyOfflineLimit) * 100));
  const pendingCount = transactions.filter((t) => t.syncStatus === 'pending').length;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormMessage(null);
    const res = await sendOfflinePayment({
      receiverId,
      receiverName,
      amount: Number(amount),
      note,
      channel: hardware.isOnline ? 'online' : 'offline_qr',
    });
    if (!res.ok) {
      setFormMessage({ type: 'error', text: res.error || 'Transaction failed validation.' });
      return;
    }
    setFormMessage({
      type: 'success',
      text: `Signed offline voucher ${res.tx?.txId} stored locally (${res.tx?.syncStatus}).`,
    });
  };

  return (
    <div className="space-y-6">
      {/* Clear Simulation Notice */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
          <div className="text-xs leading-relaxed text-amber-100">
            <strong className="font-semibold">Simulated Offline Relief Wallet:</strong> Uses local IndexedDB ledger + ECDSA P-256 signatures for prototype demonstration. Not connected to real bank accounts or UPI rails.
          </div>
        </div>
        {pendingCount > 0 && hardware.isOnline && (
          <button
            type="button"
            onClick={syncNow}
            disabled={isSyncing}
            className="min-h-[40px] shrink-0 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            {isSyncing ? 'Syncing...' : `Sync ${pendingCount} Pending`}
          </button>
        )}
      </div>

      {/* Top Wallet Balance & Offline Limits */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-800 bg-[#0E1729] p-5 lg:col-span-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Available Simulated Balance</span>
            <span className="font-mono">{user.userId}</span>
          </div>
          <div className="mt-2 text-3xl font-extrabold text-white tabular-nums">
            ₹{user.balance.toLocaleString()}{' '}
            <span className="text-sm font-medium text-slate-400">credits</span>
          </div>

          <div className="mt-5 space-y-2 border-t border-slate-800 pt-4">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Daily Offline Cap Usage</span>
              <span className="font-mono text-slate-200 tabular-nums">
                ₹{user.dailyOfflineSpent.toLocaleString()} / ₹{user.dailyOfflineLimit.toLocaleString()}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-[#FF5A1F] transition-all"
                style={{ width: `${dailyPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>Max single offline tx: ₹{user.offlineTxLimit.toLocaleString()}</span>
              <span>Key: {user.keyFingerprint}</span>
            </div>
          </div>
        </div>

        {/* Send / Receive Workspace */}
        <div className="rounded-2xl border border-slate-800 bg-[#0E1729] p-5 lg:col-span-7">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div className="inline-flex rounded-xl bg-[#070D19] p-1">
              <button
                type="button"
                onClick={() => setMode('send')}
                className={`min-h-[40px] rounded-lg px-4 text-xs font-semibold transition-colors ${
                  mode === 'send' ? 'bg-[#FF5A1F] text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                Send Payment
              </button>
              <button
                type="button"
                onClick={() => setMode('receive')}
                className={`min-h-[40px] rounded-lg px-4 text-xs font-semibold transition-colors ${
                  mode === 'receive' ? 'bg-[#FF5A1F] text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                Receive via QR
              </button>
            </div>

            {mode === 'send' && (
              <button
                type="button"
                onClick={() => setScannerOpen(true)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-700 bg-[#152238] px-3.5 text-xs font-semibold text-white hover:border-[#FF5A1F]"
              >
                <ScanLine className="h-4 w-4 text-[#FF5A1F]" />
                Scan QR
              </button>
            )}
          </div>

          {mode === 'send' ? (
            <form onSubmit={handleSend} className="space-y-4">
              {scanSourceLabel && (
                <div className="text-xs text-sky-300">
                  Loaded recipient from: {scanSourceLabel}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Recipient User ID
                  </label>
                  <input
                    type="text"
                    value={receiverId}
                    onChange={(e) => setReceiverId(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-[#070D19] px-3 font-mono text-xs text-white focus:border-[#FF5A1F] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Recipient Name
                  </label>
                  <input
                    type="text"
                    value={receiverName}
                    onChange={(e) => setReceiverName(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-[#070D19] px-3 text-sm text-white focus:border-[#FF5A1F] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {DEMO_PERSONAS.filter((p) => p.id !== user.userId).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setReceiverId(p.id);
                      setReceiverName(p.name);
                      setScanSourceLabel('Quick-select nearby demo user');
                    }}
                    className="min-h-[36px] rounded-lg border border-slate-700 bg-[#152238] px-3 text-xs text-slate-300 hover:border-slate-500 hover:text-white"
                  >
                    Pay {p.name}
                  </button>
                ))}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Amount (Simulated Credits)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={user.offlineTxLimit}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-[#070D19] px-3 font-mono text-sm text-white tabular-nums focus:border-[#FF5A1F] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Supply / Purpose Note
                  </label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-[#070D19] px-3 text-sm text-white focus:border-[#FF5A1F] focus:outline-none"
                  />
                </div>
              </div>

              {formMessage && (
                <p
                  className={`text-xs ${
                    formMessage.type === 'error' ? 'text-rose-400' : 'text-emerald-400'
                  }`}
                >
                  {formMessage.text}
                </p>
              )}

              <button
                type="submit"
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#FF5A1F] px-5 text-sm font-semibold text-white hover:bg-[#FF6E38]"
              >
                <QrCode className="h-4 w-4" />
                {hardware.isOnline
                  ? 'Sign & Queue Payment'
                  : 'Sign & Store Offline Payment Locally'}
              </button>
            </form>
          ) : (
            <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
              <QrCodeDisplay value={receiveQrPayload} size={184} label="Receive Offline Payment QR" />
              <div className="flex-1 space-y-3">
                <h3 className="text-base font-bold text-white">Your Signed Receive QR</h3>
                <p className="text-xs leading-relaxed text-slate-400">
                  Nearby users can scan this QR offline using DisasterLink to sign and issue a limited-value credit voucher directly to your ID.
                </p>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Requested Amount (Credits)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={requestAmount}
                    onChange={(e) => setRequestAmount(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-[#070D19] px-3 font-mono text-sm text-white tabular-nums focus:border-[#FF5A1F] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Local Transaction Ledger */}
      <section className="rounded-2xl border border-slate-800 bg-[#0E1729] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white">Local Transaction Ledger</h2>
            <p className="text-xs text-slate-400">
              Tamper-evident SHA-256 hashed entries with replay protection.
            </p>
          </div>
          <div className="inline-flex rounded-xl bg-[#070D19] p-1">
            {(['all', 'pending', 'synced'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setHistoryFilter(f)}
                className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold capitalize transition-colors ${
                  historyFilter === f ? 'bg-[#152238] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {filteredTxs.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">
            No transactions match this filter yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-800">
            {filteredTxs.map((tx) => {
              const isOutgoing = tx.senderId === user.userId;
              return (
                <div
                  key={tx.txId}
                  className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        isOutgoing ? 'bg-[#FF5A1F]/15 text-[#FF5A1F]' : 'bg-emerald-500/15 text-emerald-400'
                      }`}
                    >
                      {isOutgoing ? (
                        <ArrowUpRight className="h-4 w-4" />
                      ) : (
                        <ArrowDownLeft className="h-4 w-4" />
                      )}
                    </div>
                    <div className="space-y-0.5">
                      <div className="text-sm font-semibold text-white">
                        {isOutgoing ? `To ${tx.receiverName}` : `From ${tx.senderName}`}
                      </div>
                      <div className="text-xs text-slate-300">{tx.note}</div>
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-400">
                        <span>{tx.txId}</span>
                        <span aria-hidden="true">·</span>
                        <span>{new Date(tx.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-sky-400">
                          <ShieldCheck className="h-3 w-3" />
                          ECDSA Verified
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end sm:gap-1">
                    <div
                      className={`font-mono text-base font-bold tabular-nums ${
                        isOutgoing ? 'text-white' : 'text-emerald-400'
                      }`}
                    >
                      {isOutgoing ? '-' : '+'}₹{tx.amount.toLocaleString()}
                    </div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-medium">
                      {tx.syncStatus === 'synced' ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                          <span className="text-emerald-300">Synced</span>
                        </>
                      ) : (
                        <>
                          <Clock className="h-3.5 w-3.5 text-amber-400" />
                          <span className="text-amber-300">
                            {tx.syncStatus === 'conflict_resolved' ? 'Resolved' : 'Pending Sync'}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <QrScannerModal
        open={scannerOpen}
        currentUserId={user.userId}
        onClose={() => setScannerOpen(false)}
        onDecoded={(parsed, source) => {
          setReceiverId(parsed.receiverId);
          setReceiverName(parsed.receiverName);
          if (parsed.amount) setAmount(String(parsed.amount));
          if (parsed.note) setNote(parsed.note);
          setScanSourceLabel(source);
        }}
      />
    </div>
  );
};
