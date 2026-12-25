import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  buildUserIdentity,
  clearLocalSnapshot,
  createSeedChargingProviders,
  createSeedNearbyPeers,
  createSeedSosMessages,
  createSeedTransactions,
  DEMO_PERSONAS,
  loadLocalSnapshot,
  saveLocalSnapshot,
} from '../services/localDb';
import { generateUniqueId, sha256Hex, signOfflineRecord } from '../services/crypto';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { auth, logOutFirebase, signInWithGoogle } from '../lib/firebase';
import {
  fetchSharedFirestoreDirectory,
  syncRecordsToFirestore,
} from '../services/firestoreSync';
import { resetCloudDemoState, syncPendingWithCloud } from '../services/syncEngine';
import type {
  ChargingProviderNode,
  ChargingRequest,
  EmergencyCategory,
  HardwareStatus,
  NearbyPeerDevice,
  OfflineTransaction,
  ScreenId,
  SOSMessage,
  SyncAuditEntry,
  UserIdentity,
} from '../types/disasterlink';

interface NotificationToast {
  id: string;
  title: string;
  detail: string;
  tone: 'info' | 'success' | 'warning' | 'danger';
}

interface DisasterLinkContextValue {
  hydrated: boolean;
  screen: ScreenId;
  setScreen: (screen: ScreenId) => void;
  user: UserIdentity | null;
  firebaseUser: FirebaseUser | null;
  signInGoogle: () => Promise<void>;
  signOutGoogle: () => Promise<void>;
  onboardingCompleted: boolean;
  completeOnboarding: () => void;
  registerUser: (params: {
    name: string;
    phone: string;
    role: 'Civilian' | 'Medic' | 'Responder';
    customId?: string;
  }) => Promise<void>;
  switchDemoPersona: (personaId: string) => Promise<void>;
  updateUserSettings: (patch: Partial<UserIdentity>) => void;
  logoutUser: () => Promise<void>;

  hardware: HardwareStatus;
  toggleSimulatedOffline: (forceOffline?: boolean) => void;
  setSimulatedBattery: (percent: number) => void;
  refreshGpsLocation: () => void;

  transactions: OfflineTransaction[];
  sendOfflinePayment: (params: {
    receiverId: string;
    receiverName: string;
    amount: number;
    note: string;
    channel?: 'offline_qr' | 'mesh_relay' | 'online';
    nonceOverride?: string;
  }) => Promise<{ ok: boolean; error?: string; tx?: OfflineTransaction }>;

  sosMessages: SOSMessage[];
  sendSosAlert: (params: {
    category: EmergencyCategory;
    details: string;
  }) => Promise<SOSMessage | null>;
  relaySosThroughMesh: (msgId: string) => void;

  chargingProviders: ChargingProviderNode[];
  chargingRequests: ChargingRequest[];
  requestChargingAssistance: (params: {
    providerId: string;
    connectorNeeded: string;
    urgencyNote: string;
  }) => Promise<ChargingRequest | null>;
  respondToChargingRequest: (requestId: string, decision: 'accepted' | 'rejected' | 'completed') => void;

  nearbyPeers: NearbyPeerDevice[];
  scanNearbyPeersSim: () => void;
  simulateIncomingSosFromPeer: () => Promise<void>;
  simulateIncomingChargeRequest: () => void;

  auditLog: SyncAuditEntry[];
  lastSyncedAt: string | null;
  isSyncing: boolean;
  syncNow: () => Promise<void>;
  resetDemoEnvironment: () => Promise<void>;

  demoPanelOpen: boolean;
  setDemoPanelOpen: (open: boolean) => void;
  toasts: NotificationToast[];
  dismissToast: (id: string) => void;
  pushToast: (toast: Omit<NotificationToast, 'id'>) => void;
}

const DisasterLinkContext = createContext<DisasterLinkContextValue | null>(null);

export const DisasterLinkProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [hydrated, setHydrated] = useState(false);
  const [screen, setScreen] = useState<ScreenId>('splash');
  const [user, setUser] = useState<UserIdentity | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [onboardingCompleted, setOnboardingCompleted] = useState(false);

  const [transactions, setTransactions] = useState<OfflineTransaction[]>([]);
  const [sosMessages, setSosMessages] = useState<SOSMessage[]>([]);
  const [chargingProviders, setChargingProviders] = useState<ChargingProviderNode[]>([]);
  const [chargingRequests, setChargingRequests] = useState<ChargingRequest[]>([]);
  const [nearbyPeers, setNearbyPeers] = useState<NearbyPeerDevice[]>([]);
  const [auditLog, setAuditLog] = useState<SyncAuditEntry[]>([]);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const [demoPanelOpen, setDemoPanelOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [toasts, setToasts] = useState<NotificationToast[]>([]);

  const [hardware, setHardware] = useState<HardwareStatus>({
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    browserOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    simulatedOffline: false,
    batteryPercent: 34,
    batteryCharging: false,
    batterySource: 'simulated',
    gpsLat: 12.9716,
    gpsLng: 77.5946,
    gpsAccuracy: 15,
    gpsSource: 'simulated_gps',
    bluetoothSupported: false,
    wifiDirectSupported: false,
  });

  const pushToast = useCallback((toast: Omit<NotificationToast, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [{ ...toast, id }, ...prev].slice(0, 4));
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 5200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Hydrate from IndexedDB on boot
  useEffect(() => {
    let mounted = true;
    loadLocalSnapshot().then((snap) => {
      if (!mounted) return;
      setUser(snap.user);
      setOnboardingCompleted(snap.onboardingCompleted);
      setTransactions(snap.transactions);
      setSosMessages(snap.sosMessages);
      setChargingProviders(snap.chargingProviders);
      setChargingRequests(snap.chargingRequests);
      setNearbyPeers(snap.nearbyPeers);
      setAuditLog(snap.auditLog);
      setLastSyncedAt(snap.lastSyncedAt);
      setHydrated(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Subscribe to Firebase Authentication state (Auth Readiness Gate)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUser(fbUser);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  const signInGoogle = useCallback(async () => {
    try {
      const cred = await signInWithGoogle();
      pushToast({
        title: 'Signed in with Google',
        detail: `Cloud sync enabled for ${cred.user.email || cred.user.displayName || 'your account'}.`,
        tone: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Sign-In Cancelled',
        detail: err instanceof Error ? err.message : 'Unable to complete Google sign-in.',
        tone: 'warning',
      });
    }
  }, [pushToast]);

  const signOutGoogle = useCallback(async () => {
    try {
      await logOutFirebase();
      pushToast({
        title: 'Signed Out',
        detail: 'Offline mode remains active on this device.',
        tone: 'info',
      });
    } catch (err) {
      pushToast({
        title: 'Sign-Out Error',
        detail: err instanceof Error ? err.message : 'Unable to sign out.',
        tone: 'danger',
      });
    }
  }, [pushToast]);

  // Persist changes back to IndexedDB
  useEffect(() => {
    if (!hydrated) return;
    saveLocalSnapshot({
      user,
      onboardingCompleted,
      transactions,
      sosMessages,
      chargingProviders,
      chargingRequests,
      nearbyPeers,
      auditLog,
      lastSyncedAt,
    });
  }, [
    hydrated,
    user,
    onboardingCompleted,
    transactions,
    sosMessages,
    chargingProviders,
    chargingRequests,
    nearbyPeers,
    auditLog,
    lastSyncedAt,
  ]);

  // Real browser connectivity & battery probes
  useEffect(() => {
    const handleOnline = () => {
      setHardware((prev) => ({
        ...prev,
        browserOnline: true,
        isOnline: !prev.simulatedOffline,
      }));
    };
    const handleOffline = () => {
      setHardware((prev) => ({
        ...prev,
        browserOnline: false,
        isOnline: false,
      }));
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const navAny = navigator as Navigator & {
      getBattery?: () => Promise<{
        level: number;
        charging: boolean;
        addEventListener: (ev: string, cb: () => void) => void;
      }>;
      bluetooth?: unknown;
    };

    if (typeof navAny.getBattery === 'function') {
      navAny
        .getBattery()
        .then((battery) => {
          const update = () => {
            setHardware((prev) => ({
              ...prev,
              batteryPercent: Math.round(battery.level * 100),
              batteryCharging: battery.charging,
              batterySource: 'device_api',
            }));
          };
          update();
          battery.addEventListener('levelchange', update);
          battery.addEventListener('chargingchange', update);
        })
        .catch(() => {
          // Keep simulated battery fallback
        });
    }

    setHardware((prev) => ({
      ...prev,
      bluetoothSupported: Boolean(navAny.bluetooth),
      wifiDirectSupported: false, // Browsers do not expose raw Wi-Fi Direct P2P sockets
    }));

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const refreshGpsLocation = useCallback(() => {
    if (!navigator.geolocation) {
      pushToast({
        title: 'GPS API unavailable',
        detail: 'Using simulated sector coordinates for demonstration.',
        tone: 'warning',
      });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        setHardware((prev) => ({
          ...prev,
          gpsLat: Number(latitude.toFixed(6)),
          gpsLng: Number(longitude.toFixed(6)),
          gpsAccuracy: Math.round(accuracy),
          gpsSource: 'device_gps',
        }));
        setNearbyPeers(createSeedNearbyPeers(latitude, longitude));
        setChargingProviders(createSeedChargingProviders(latitude, longitude));
        pushToast({
          title: 'Device GPS locked',
          detail: `${latitude.toFixed(4)}, ${longitude.toFixed(4)} (±${Math.round(accuracy)}m)`,
          tone: 'success',
        });
      },
      () => {
        setHardware((prev) => ({
          ...prev,
          gpsSource: 'simulated_gps',
        }));
        pushToast({
          title: 'Simulated GPS coordinates active',
          detail: 'Location permission denied or unavailable; using disaster sector demo coordinates.',
          tone: 'info',
        });
      },
      { enableHighAccuracy: true, timeout: 6000 },
    );
  }, [pushToast]);

  const completeOnboarding = useCallback(() => {
    setOnboardingCompleted(true);
    setScreen(user ? 'home' : 'auth');
  }, [user]);

  const registerUser = useCallback(
    async (params: {
      name: string;
      phone: string;
      role: 'Civilian' | 'Medic' | 'Responder';
      customId?: string;
    }) => {
      const userId = params.customId || generateUniqueId('DL');
      const identity = await buildUserIdentity({
        userId,
        name: params.name,
        phone: params.phone,
        role: params.role,
      });
      const seededTxs = await createSeedTransactions(identity.userId, identity.name);
      setUser(identity);
      setTransactions(seededTxs);
      setOnboardingCompleted(true);
      setScreen('home');
      pushToast({
        title: 'Digital Identity & ECDSA Keys Ready',
        detail: `Registered ${identity.name} (${identity.userId}) for offline operations.`,
        tone: 'success',
      });
    },
    [pushToast],
  );

  const switchDemoPersona = useCallback(
    async (personaId: string) => {
      const persona = DEMO_PERSONAS.find((p) => p.id === personaId) || DEMO_PERSONAS[0];
      const identity = await buildUserIdentity({
        userId: persona.id,
        name: persona.name,
        phone: persona.phone,
        role: persona.role,
        balance: persona.balance,
        isChargingProvider: persona.isChargingProvider,
        connectors: persona.connectors,
      });
      const seededTxs = await createSeedTransactions(identity.userId, identity.name);
      setUser(identity);
      setTransactions(seededTxs);
      setHardware((prev) => ({
        ...prev,
        batteryPercent: persona.battery,
        batterySource: 'simulated',
      }));
      setOnboardingCompleted(true);
      setScreen('home');
      pushToast({
        title: 'Switched Demo Persona',
        detail: `Now acting as ${persona.name} (${persona.battery}% battery).`,
        tone: 'info',
      });
    },
    [pushToast],
  );

  const updateUserSettings = useCallback((patch: Partial<UserIdentity>) => {
    setUser((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  const logoutUser = useCallback(async () => {
    setUser(null);
    setScreen('auth');
  }, []);

  const sendOfflinePayment = useCallback(
    async (params: {
      receiverId: string;
      receiverName: string;
      amount: number;
      note: string;
      channel?: 'offline_qr' | 'mesh_relay' | 'online';
      nonceOverride?: string;
    }): Promise<{ ok: boolean; error?: string; tx?: OfflineTransaction }> => {
      if (!user) return { ok: false, error: 'Please register an identity first.' };
      const amount = Math.round(Number(params.amount));
      if (!Number.isFinite(amount) || amount <= 0) {
        return { ok: false, error: 'Enter a valid positive amount.' };
      }
      if (params.receiverId.trim() === user.userId) {
        return { ok: false, error: 'Cannot send an offline payment to your own ID.' };
      }
      if (amount > user.balance) {
        return { ok: false, error: 'Insufficient simulated wallet balance.' };
      }
      if (!hardware.isOnline && amount > user.offlineTxLimit) {
        return {
          ok: false,
          error: `Offline single-transaction limit is ₹${user.offlineTxLimit.toLocaleString()} credits.`,
        };
      }
      if (!hardware.isOnline && user.dailyOfflineSpent + amount > user.dailyOfflineLimit) {
        return {
          ok: false,
          error: `Exceeds daily offline limit of ₹${user.dailyOfflineLimit.toLocaleString()} credits.`,
        };
      }

      const nonce = params.nonceOverride || generateUniqueId('NONCE');
      const duplicateNonce = transactions.some(
        (t) => t.nonce === nonce && t.senderId === user.userId,
      );
      if (duplicateNonce) {
        setAuditLog((prev) => [
          {
            id: `AUD-DUP-${Date.now()}`,
            timestamp: new Date().toISOString(),
            recordType: 'transaction',
            recordId: nonce,
            outcome: 'duplicate_blocked',
            summary: `Blocked duplicate payment attempt with nonce ${nonce}.`,
          },
          ...prev,
        ]);
        return { ok: false, error: 'Duplicate transaction nonce blocked for replay protection.' };
      }

      const txId = generateUniqueId('TX');
      const timestamp = new Date().toISOString();
      const canonical = `${txId}|${nonce}|${user.userId}|${params.receiverId.trim()}|${amount}|${timestamp}`;
      const payloadHash = await sha256Hex(canonical);
      const signature = await signOfflineRecord(canonical, user.encryptedPrivateKeyPayload);

      const newTx: OfflineTransaction = {
        txId,
        nonce,
        senderId: user.userId,
        senderName: user.name,
        receiverId: params.receiverId.trim(),
        receiverName: params.receiverName.trim() || params.receiverId.trim(),
        amount,
        note: params.note.trim() || 'Emergency relief payment (Simulated)',
        timestamp,
        signature,
        payloadHash,
        channel: params.channel || (hardware.isOnline ? 'online' : 'offline_qr'),
        syncStatus: 'pending',
        isSimulated: true,
      };

      setTransactions((prev) => [newTx, ...prev]);
      setUser((prev) =>
        prev
          ? {
              ...prev,
              balance: prev.balance - amount,
              dailyOfflineSpent: hardware.isOnline
                ? prev.dailyOfflineSpent
                : prev.dailyOfflineSpent + amount,
            }
          : prev,
      );

      pushToast({
        title: hardware.isOnline ? 'Payment Signed & Queued' : 'Offline Payment Stored Locally',
        detail: `₹${amount} to ${newTx.receiverName} signed with ECDSA (${txId}).`,
        tone: 'success',
      });

      return { ok: true, tx: newTx };
    },
    [user, hardware.isOnline, transactions, pushToast],
  );

  const sendSosAlert = useCallback(
    async (params: { category: EmergencyCategory; details: string }): Promise<SOSMessage | null> => {
      if (!user) return null;
      const msgId = generateUniqueId('SOS');
      const timestamp = new Date().toISOString();
      const lat = user.locationPermissionGranted ? hardware.gpsLat : null;
      const lng = user.locationPermissionGranted ? hardware.gpsLng : null;
      const canonical = `${msgId}|${user.userId}|${params.category}|${lat}|${lng}|${timestamp}`;
      const signature = await signOfflineRecord(canonical, user.encryptedPrivateKeyPayload);

      const relayPeers = nearbyPeers.slice(0, 2).map((p) => p.userId);
      const newSos: SOSMessage = {
        msgId,
        userId: user.userId,
        userName: user.name,
        category: params.category,
        details: params.details.trim() || `Emergency alert: ${params.category.replace('_', ' ')}`,
        latitude: lat,
        longitude: lng,
        gpsAccuracy: lat !== null ? hardware.gpsAccuracy : null,
        gpsSource: lat !== null ? hardware.gpsSource : 'unavailable',
        timestamp,
        signature,
        transport: hardware.isOnline
          ? 'cloud_internet'
          : nearbyPeers.length > 0
            ? 'ble_sim'
            : 'local_queue',
        relayHops: nearbyPeers.length > 0 ? 1 : 0,
        relayedBy: relayPeers,
        syncStatus: hardware.isOnline ? 'pending' : nearbyPeers.length > 0 ? 'relayed' : 'pending',
      };

      setSosMessages((prev) => [newSos, ...prev]);
      setAuditLog((prev) => [
        {
          id: `AUD-SOS-LOCAL-${Date.now()}`,
          timestamp,
          recordType: 'sos',
          recordId: msgId,
          outcome: nearbyPeers.length > 0 && !hardware.isOnline ? 'relayed' : 'synced',
          summary: hardware.isOnline
            ? `SOS ${msgId} created and queued for cloud upload.`
            : `SOS ${msgId} stored offline and forwarded via simulated BLE mesh to ${relayPeers.length} peers.`,
        },
        ...prev,
      ]);

      pushToast({
        title: params.category === 'safe' ? 'Safe Status Broadcast' : 'Emergency SOS Broadcast',
        detail: hardware.isOnline
          ? 'Stored locally & ready to sync with rescue responders.'
          : `Queued offline & relayed via simulated BLE mesh (${relayPeers.length} nearby nodes).`,
        tone: params.category === 'safe' ? 'success' : 'danger',
      });

      return newSos;
    },
    [user, hardware, nearbyPeers, pushToast],
  );

  const relaySosThroughMesh = useCallback(
    (msgId: string) => {
      setSosMessages((prev) =>
        prev.map((msg) => {
          if (msg.msgId !== msgId) return msg;
          const nextHopPeer = nearbyPeers[msg.relayHops % Math.max(nearbyPeers.length, 1)];
          const relayedBy = nextHopPeer
            ? Array.from(new Set([...msg.relayedBy, nextHopPeer.userId]))
            : msg.relayedBy;
          return {
            ...msg,
            relayHops: msg.relayHops + 1,
            relayedBy,
            transport: msg.relayHops % 2 === 0 ? 'ble_sim' : 'wifi_direct_sim',
            syncStatus: msg.syncStatus === 'synced' ? 'synced' : 'relayed',
          };
        }),
      );
      pushToast({
        title: 'Store-and-Forward Relay Simulated',
        detail: `Packet ${msgId} forwarded to next participating peer node.`,
        tone: 'info',
      });
    },
    [nearbyPeers, pushToast],
  );

  const requestChargingAssistance = useCallback(
    async (params: {
      providerId: string;
      connectorNeeded: string;
      urgencyNote: string;
    }): Promise<ChargingRequest | null> => {
      if (!user) return null;
      const provider = chargingProviders.find((p) => p.providerId === params.providerId);
      if (!provider) return null;

      const req: ChargingRequest = {
        requestId: generateUniqueId('CHG'),
        requesterId: user.userId,
        requesterName: user.name,
        requesterBatteryPercent: hardware.batteryPercent,
        providerId: provider.providerId,
        providerName: provider.providerName,
        connectorNeeded: params.connectorNeeded,
        urgencyNote: params.urgencyNote.trim() || 'Low battery — need emergency top-up',
        distanceMeters: provider.distanceMeters,
        status: 'pending',
        timestamp: new Date().toISOString(),
        syncStatus: 'pending',
      };

      setChargingRequests((prev) => [req, ...prev]);
      pushToast({
        title: 'Charging Request Sent',
        detail: `Waiting for ${provider.providerName} (${provider.distanceMeters}m away) to accept.`,
        tone: 'info',
      });

      // If targeting a simulated peer host, simulate a realistic response after 2.2s
      if (provider.isSimulated) {
        window.setTimeout(() => {
          setChargingRequests((prev) =>
            prev.map((item) =>
              item.requestId === req.requestId && item.status === 'pending'
                ? { ...item, status: 'accepted' }
                : item,
            ),
          );
          pushToast({
            title: 'Charging Provider Found & Accepted',
            detail: `${provider.providerName} accepted your ${params.connectorNeeded} hardware charge request at ${provider.locationLabel}.`,
            tone: 'success',
          });
        }, 2200);
      }

      return req;
    },
    [user, chargingProviders, hardware.batteryPercent, pushToast],
  );

  const respondToChargingRequest = useCallback(
    (requestId: string, decision: 'accepted' | 'rejected' | 'completed') => {
      setChargingRequests((prev) =>
        prev.map((r) =>
          r.requestId === requestId ? { ...r, status: decision, syncStatus: 'pending' } : r,
        ),
      );
      pushToast({
        title: `Request ${decision}`,
        detail: `Charging coordination request ${requestId} marked as ${decision}.`,
        tone: decision === 'rejected' ? 'warning' : 'success',
      });
    },
    [pushToast],
  );

  const scanNearbyPeersSim = useCallback(() => {
    setNearbyPeers((prev) =>
      prev.map((p) => ({
        ...p,
        rssi: Math.max(-88, Math.min(-42, p.rssi + Math.round((Math.random() - 0.5) * 8))),
        lastSeen: new Date().toISOString(),
      })),
    );
    pushToast({
      title: 'Simulated BLE / Wi-Fi Direct Scan Complete',
      detail: `Refreshed ${nearbyPeers.length} nearby simulated disaster mesh nodes.`,
      tone: 'info',
    });
  }, [nearbyPeers.length, pushToast]);

  const simulateIncomingSosFromPeer = useCallback(async () => {
    const msgId = generateUniqueId('SOS-SIM');
    const newSos: SOSMessage = {
      msgId,
      userId: 'DL-7741-FARHAN',
      userName: 'Farhan Sheikh',
      category: 'trapped',
      details: 'Stairwell blocked by fallen concrete on 1st floor, Block C. 3 people inside.',
      latitude: Number((hardware.gpsLat + 0.0019).toFixed(6)),
      longitude: Number((hardware.gpsLng + 0.0021).toFixed(6)),
      gpsAccuracy: 12,
      gpsSource: 'simulated_gps',
      timestamp: new Date().toISOString(),
      signature: 'SIM-BLE-MESH-RELAY',
      transport: 'ble_sim',
      relayHops: 2,
      relayedBy: ['DL-3104-ROHAN'],
      syncStatus: 'relayed',
    };
    setSosMessages((prev) => [newSos, ...prev]);
    pushToast({
      title: 'Incoming Simulated BLE Mesh SOS',
      detail: `Received relayed trapped-person alert (${msgId}) via Rohan Verma.`,
      tone: 'danger',
    });
  }, [hardware.gpsLat, hardware.gpsLng, pushToast]);

  const simulateIncomingChargeRequest = useCallback(() => {
    if (!user) return;
    const reqId = generateUniqueId('CHG-SIM');
    const incoming: ChargingRequest = {
      requestId: reqId,
      requesterId: 'DL-6620-PRIYA',
      requesterName: 'Priya Deshmukh',
      requesterBatteryPercent: 7,
      providerId: user.userId,
      providerName: user.name,
      connectorNeeded: 'USB-C PD',
      urgencyNote: 'Phone at 7% — waiting to contact family after rescue.',
      distanceMeters: 85,
      status: 'pending',
      timestamp: new Date().toISOString(),
      syncStatus: 'pending',
    };
    setChargingRequests((prev) => [incoming, ...prev]);
    pushToast({
      title: 'Incoming Charging Assistance Request',
      detail: 'Priya Deshmukh (7% battery, 85m away) requested a USB-C physical charge.',
      tone: 'warning',
    });
  }, [user, pushToast]);

  const syncNow = useCallback(async () => {
    if (!user) return;
    if (!hardware.isOnline) {
      pushToast({
        title: 'Cannot Sync While Offline',
        detail: 'Records remain safely encrypted in IndexedDB until internet returns.',
        tone: 'warning',
      });
      return;
    }
    if (!firebaseUser) {
      pushToast({
        title: 'Sign In Required for Cloud Sync',
        detail: 'Please sign in with Google on Profile or Sync Dashboard to back up records.',
        tone: 'warning',
      });
      return;
    }

    setIsSyncing(true);
    try {
      const { response, newAuditEntries } = await syncPendingWithCloud({
        user,
        batteryPercent: hardware.batteryPercent,
        gpsLat: hardware.gpsLat,
        gpsLng: hardware.gpsLng,
        transactions,
        sosMessages,
        chargingRequests,
      });

      let fsSyncedCount = 0;
      let fsSosAlerts: SOSMessage[] = [];
      let fsProviders: ChargingProviderNode[] = [];
      if (authReady && firebaseUser?.emailVerified) {
        const fsRes = await syncRecordsToFirestore({
          user,
          batteryPercent: hardware.batteryPercent,
          gpsLat: hardware.gpsLat,
          gpsLng: hardware.gpsLng,
          transactions,
          sosMessages,
          chargingRequests,
        });
        fsSyncedCount = fsRes.syncedCount;
        const shared = await fetchSharedFirestoreDirectory();
        fsSosAlerts = shared.sosAlerts;
        fsProviders = shared.chargingProviders;
      }

      setTransactions((prev) =>
        prev.map((tx) => {
          if (response.acceptedTxIds.includes(tx.txId)) {
            return { ...tx, syncStatus: 'synced' };
          }
          if (response.duplicateTxIds.includes(tx.txId)) {
            return {
              ...tx,
              syncStatus: 'conflict_resolved',
              conflictReason: 'Duplicate ID blocked on cloud',
            };
          }
          const rej = response.rejectedTxIds.find((r) => r.txId === tx.txId);
          if (rej) {
            return { ...tx, syncStatus: 'conflict_resolved', conflictReason: rej.reason };
          }
          return tx;
        }),
      );

      setSosMessages((prev) => {
        const merged: SOSMessage[] = prev.map((s) => ({ ...s, syncStatus: 'synced' }));
        for (const cloudSos of [...response.cloudSosMessages, ...fsSosAlerts]) {
          if (!merged.some((m) => m.msgId === cloudSos.msgId)) {
            merged.push(cloudSos);
          }
        }
        return merged.sort(
          (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
        );
      });

      setChargingProviders((prev) => {
        const merged = [...prev];
        for (const cp of [...response.cloudChargingProviders, ...fsProviders]) {
          if (cp.providerId === user.userId) continue;
          const idx = merged.findIndex((m) => m.providerId === cp.providerId);
          if (idx >= 0) merged[idx] = cp;
          else merged.push(cp);
        }
        return merged;
      });

      setChargingRequests((prev) =>
        prev.map((r) =>
          response.acceptedChargingRequestIds.includes(r.requestId)
            ? { ...r, syncStatus: 'synced' }
            : r,
        ),
      );

      setAuditLog((prev) => [...newAuditEntries, ...prev].slice(0, 40));
      setLastSyncedAt(response.syncedAt);

      pushToast({
        title: 'Cloud Synchronization Complete',
        detail: `${response.acceptedTxIds.length} payments & ${response.acceptedSosIds.length} SOS alerts synced (${fsSyncedCount} backed up to Firestore).`,
        tone: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Sync Error',
        detail: err instanceof Error ? err.message : 'Unable to reach DisasterLink cloud server.',
        tone: 'danger',
      });
    } finally {
      setIsSyncing(false);
    }
  }, [
    user,
    authReady,
    firebaseUser,
    hardware.isOnline,
    hardware.batteryPercent,
    hardware.gpsLat,
    hardware.gpsLng,
    transactions,
    sosMessages,
    chargingRequests,
    pushToast,
  ]);

  // Automatic sync when connectivity transitions from Offline -> Online
  const prevOnlineRef = useRef<boolean>(hardware.isOnline);
  useEffect(() => {
    const wasOnline = prevOnlineRef.current;
    prevOnlineRef.current = hardware.isOnline;
    if (!wasOnline && hardware.isOnline && user?.autoSyncOnReconnect && firebaseUser) {
      const hasPending =
        transactions.some((t) => t.syncStatus === 'pending') ||
        sosMessages.some((s) => s.syncStatus !== 'synced') ||
        chargingRequests.some((r) => r.syncStatus === 'pending');
      if (hasPending) {
        syncNow();
      }
    }
  }, [
    hardware.isOnline,
    user?.autoSyncOnReconnect,
    firebaseUser,
    transactions,
    sosMessages,
    chargingRequests,
    syncNow,
  ]);

  const toggleSimulatedOffline = useCallback(
    (forceOffline?: boolean) => {
      setHardware((prev) => {
        const nextSimOffline =
          typeof forceOffline === 'boolean' ? forceOffline : !prev.simulatedOffline;
        const nextOnline = prev.browserOnline && !nextSimOffline;
        return {
          ...prev,
          simulatedOffline: nextSimOffline,
          isOnline: nextOnline,
        };
      });
    },
    [],
  );

  const setSimulatedBattery = useCallback((percent: number) => {
    const clamped = Math.max(1, Math.min(100, Math.round(percent)));
    setHardware((prev) => ({
      ...prev,
      batteryPercent: clamped,
      batterySource: 'simulated',
    }));
  }, []);

  const resetDemoEnvironment = useCallback(async () => {
    await clearLocalSnapshot();
    try {
      await resetCloudDemoState();
    } catch {
      // ignore if offline
    }
    const persona = DEMO_PERSONAS[0];
    const identity = await buildUserIdentity({
      userId: persona.id,
      name: persona.name,
      phone: persona.phone,
      role: persona.role,
      balance: persona.balance,
      isChargingProvider: persona.isChargingProvider,
      connectors: persona.connectors,
    });
    const seededTxs = await createSeedTransactions(identity.userId, identity.name);
    setUser(identity);
    setTransactions(seededTxs);
    setSosMessages(createSeedSosMessages());
    setChargingProviders(createSeedChargingProviders());
    setChargingRequests([]);
    setNearbyPeers(createSeedNearbyPeers());
    setAuditLog([]);
    setLastSyncedAt(null);
    setHardware((prev) => ({
      ...prev,
      simulatedOffline: false,
      isOnline: prev.browserOnline,
      batteryPercent: persona.battery,
      batterySource: 'simulated',
    }));
    setScreen('home');
    pushToast({
      title: 'Hackathon Demo Environment Reset',
      detail: 'Restored clean initial disaster scenario state.',
      tone: 'info',
    });
  }, [pushToast]);

  return (
    <DisasterLinkContext.Provider
      value={{
        hydrated,
        screen,
        setScreen,
        user,
        firebaseUser,
        signInGoogle,
        signOutGoogle,
        onboardingCompleted,
        completeOnboarding,
        registerUser,
        switchDemoPersona,
        updateUserSettings,
        logoutUser,
        hardware,
        toggleSimulatedOffline,
        setSimulatedBattery,
        refreshGpsLocation,
        transactions,
        sendOfflinePayment,
        sosMessages,
        sendSosAlert,
        relaySosThroughMesh,
        chargingProviders,
        chargingRequests,
        requestChargingAssistance,
        respondToChargingRequest,
        nearbyPeers,
        scanNearbyPeersSim,
        simulateIncomingSosFromPeer,
        simulateIncomingChargeRequest,
        auditLog,
        lastSyncedAt,
        isSyncing,
        syncNow,
        resetDemoEnvironment,
        demoPanelOpen,
        setDemoPanelOpen,
        toasts,
        dismissToast,
        pushToast,
      }}
    >
      {children}
    </DisasterLinkContext.Provider>
  );
};

export function useDisasterLink(): DisasterLinkContextValue {
  const ctx = useContext(DisasterLinkContext);
  if (!ctx) {
    throw new Error('useDisasterLink must be used inside DisasterLinkProvider');
  }
  return ctx;
}
