/// <reference types="google.maps" />
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APILoadingStatus,
  APIProvider,
  ColorScheme,
  InfoWindow,
  Map as GoogleMap,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import type { ChargingProviderNode, NearbyPeerDevice, SOSMessage } from '../types/disasterlink';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

type MapViewType = 'roadmap' | 'satellite' | 'hybrid' | 'terrain';

interface TacticalMapProps {
  centerLat: number;
  centerLng: number;
  isOnline: boolean;
  shareLocationEnabled: boolean;
  sosMessages: SOSMessage[];
  chargingProviders: ChargingProviderNode[];
  nearbyPeers: NearbyPeerDevice[];
}

interface MarkerPopupData {
  id: string;
  title: string;
  subtitle: string;
  detail: string;
  badge: string;
  tone: 'self' | 'sos' | 'safe' | 'charging' | 'peer';
}

const MeshRadiusCircle: React.FC<{ lat: number; lng: number }> = ({ lat, lng }) => {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const circleRef = useRef<google.maps.Circle | null>(null);

  useEffect(() => {
    if (!map || !mapsLib) return;

    if (!circleRef.current) {
      circleRef.current = new mapsLib.Circle({
        map,
        center: { lat, lng },
        radius: 600,
        strokeColor: '#38BDF8',
        strokeOpacity: 0.75,
        strokeWeight: 1.5,
        fillColor: '#38BDF8',
        fillOpacity: 0.08,
        clickable: false,
      });
    } else {
      circleRef.current.setCenter({ lat, lng });
      circleRef.current.setMap(map);
    }
  }, [map, mapsLib, lat, lng]);

  useEffect(() => {
    return () => {
      if (circleRef.current) {
        circleRef.current.setMap(null);
        circleRef.current = null;
      }
    };
  }, []);

  return null;
};

const MapCameraRecenter: React.FC<{ lat: number; lng: number }> = ({ lat, lng }) => {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    map.panTo({ lat, lng });
  }, [map, lat, lng]);

  return null;
};

interface InteractiveNodeMarkerProps {
  position: { lat: number; lng: number };
  zIndex?: number;
  isSelected: boolean;
  onSelect: () => void;
  onClose: () => void;
  popup: MarkerPopupData;
  dotClassName: string;
  title: string;
}

const InteractiveNodeMarker: React.FC<InteractiveNodeMarkerProps> = ({
  position,
  zIndex,
  isSelected,
  onSelect,
  onClose,
  popup,
  dotClassName,
  title,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={position}
        zIndex={zIndex}
        title={title}
        onClick={onSelect}
      >
        <div
          className={`flex cursor-pointer items-center justify-center rounded-full shadow-lg transition-transform hover:scale-110 ${dotClassName}`}
        />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} maxWidth={240} onCloseClick={onClose}>
          <div className="space-y-1 p-0.5 text-slate-900">
            <div className="flex items-center justify-between gap-2">
              <strong className="text-xs font-bold leading-snug">{popup.title}</strong>
              <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                {popup.badge}
              </span>
            </div>
            <div className="text-[11px] font-medium text-slate-700">{popup.subtitle}</div>
            <div className="text-[11px] leading-snug text-slate-600">{popup.detail}</div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

interface GoogleSectorMapInnerProps extends Omit<TacticalMapProps, 'isOnline'> {
  mapTypeId: MapViewType;
  selectedId: string | null;
  setSelectedId: (id: string | null) => void;
  onFallbackOffline: () => void;
}

const GoogleSectorMapInner: React.FC<GoogleSectorMapInnerProps> = ({
  centerLat,
  centerLng,
  shareLocationEnabled,
  sosMessages,
  chargingProviders,
  nearbyPeers,
  mapTypeId,
  selectedId,
  setSelectedId,
  onFallbackOffline,
}) => {
  const status = useApiLoadingStatus();

  useEffect(() => {
    if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      onFallbackOffline();
    }
  }, [status, onFallbackOffline]);

  const defaultCenter = useMemo(
    () => ({ lat: centerLat, lng: centerLng }),
    // Keep initial defaultCenter stable; recenter effect tracks primitive lat/lng
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  return (
    <div className="relative h-72 w-full sm:h-80 lg:h-96">
      <GoogleMap
        defaultCenter={defaultCenter}
        defaultZoom={15}
        mapId="DEMO_MAP_ID"
        mapTypeId={mapTypeId}
        colorScheme={ColorScheme.DARK}
        gestureHandling="greedy"
        streetViewControl={false}
        mapTypeControl={false}
        fullscreenControl={true}
        zoomControl={true}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
      >
        <MapCameraRecenter lat={centerLat} lng={centerLng} />
        <MeshRadiusCircle lat={centerLat} lng={centerLng} />

        {/* Current user marker */}
        <InteractiveNodeMarker
          position={{ lat: centerLat, lng: centerLng }}
          zIndex={40}
          isSelected={selectedId === 'self'}
          onSelect={() => setSelectedId('self')}
          onClose={() => setSelectedId(null)}
          title="Your Current Location"
          dotClassName={`h-5 w-5 border-2 border-white ${
            shareLocationEnabled ? 'bg-sky-400' : 'bg-slate-500'
          }`}
          popup={{
            id: 'self',
            title: 'You',
            badge: shareLocationEnabled ? 'Live' : 'Paused',
            subtitle: `${centerLat.toFixed(5)}, ${centerLng.toFixed(5)}`,
            detail: shareLocationEnabled
              ? 'Location broadcast active inside 600m mesh sector.'
              : 'Location sharing is currently paused.',
            tone: 'self',
          }}
        />

        {/* SOS & Safe markers */}
        {sosMessages.map((sos) => {
          if (sos.latitude === null || sos.longitude === null) return null;
          const isSafe = sos.category === 'safe';
          return (
            <InteractiveNodeMarker
              key={sos.msgId}
              position={{ lat: sos.latitude, lng: sos.longitude }}
              zIndex={isSafe ? 20 : 35}
              isSelected={selectedId === sos.msgId}
              onSelect={() => setSelectedId(sos.msgId)}
              onClose={() => setSelectedId(null)}
              title={`${sos.userName} (${sos.category.replace('_', ' ')})`}
              dotClassName={`${
                isSafe
                  ? 'h-4 w-4 border-2 border-[#070D19] bg-emerald-500'
                  : 'h-5 w-5 border-2 border-[#070D19] bg-[#FF5A1F]'
              }`}
              popup={{
                id: sos.msgId,
                title: sos.userName,
                badge: isSafe ? 'Safe' : sos.category.replace('_', ' '),
                subtitle: `Transport: ${sos.transport} · Hops: ${sos.relayHops}`,
                detail: sos.details,
                tone: isSafe ? 'safe' : 'sos',
              }}
            />
          );
        })}

        {/* Charging host markers */}
        {chargingProviders.map((host) => (
          <InteractiveNodeMarker
            key={host.providerId}
            position={{ lat: host.latitude, lng: host.longitude }}
            zIndex={25}
            isSelected={selectedId === host.providerId}
            onSelect={() => setSelectedId(host.providerId)}
            onClose={() => setSelectedId(null)}
            title={`Charging: ${host.providerName}`}
            dotClassName={`h-4 w-4 border-2 border-[#070D19] ${
              host.status === 'available' ? 'bg-amber-400' : 'bg-slate-500'
            }`}
            popup={{
              id: host.providerId,
              title: host.providerName,
              badge: host.status,
              subtitle: `${host.locationLabel} (${host.distanceMeters}m)`,
              detail: host.connectors.join(', '),
              tone: 'charging',
            }}
          />
        ))}

        {/* Nearby peer markers */}
        {nearbyPeers.map((peer) => (
          <InteractiveNodeMarker
            key={peer.deviceId}
            position={{ lat: peer.latitude, lng: peer.longitude }}
            zIndex={10}
            isSelected={selectedId === peer.deviceId}
            onSelect={() => setSelectedId(peer.deviceId)}
            onClose={() => setSelectedId(null)}
            title={peer.userName}
            dotClassName="h-3 w-3 border-2 border-sky-400 bg-[#0E1729]"
            popup={{
              id: peer.deviceId,
              title: peer.userName,
              badge: peer.role,
              subtitle: `${peer.protocol} (${peer.rssi} dBm)`,
              detail: `${peer.distanceMeters}m away · ${
                peer.batteryPercent !== null ? `${peer.batteryPercent}% battery` : 'Battery hidden'
              }`,
              tone: 'peer',
            }}
          />
        ))}
      </GoogleMap>
    </div>
  );
};

interface OfflineVectorGridProps extends Omit<TacticalMapProps, 'isOnline'> {
  reason: string;
}

const OfflineVectorGrid: React.FC<OfflineVectorGridProps> = ({
  centerLat,
  centerLng,
  shareLocationEnabled,
  sosMessages,
  chargingProviders,
  nearbyPeers,
  reason,
}) => {
  const [selected, setSelected] = useState<MarkerPopupData | null>(null);

  // Project lat/lng offsets into a 1000m x 1000m local sector grid (pure offline coordinates, no external tiles)
  const project = (lat: number, lng: number) => {
    const metersPerDegLat = 111320;
    const metersPerDegLng = 111320 * Math.cos((centerLat * Math.PI) / 180);
    const dxMeters = (lng - centerLng) * metersPerDegLng;
    const dyMeters = (lat - centerLat) * metersPerDegLat;
    const range = 750;
    const xPct = Math.max(6, Math.min(94, 50 + (dxMeters / range) * 44));
    const yPct = Math.max(8, Math.min(92, 50 - (dyMeters / range) * 42));
    return { xPct, yPct };
  };

  return (
    <div
      className="relative h-72 w-full overflow-hidden bg-[#08101E] sm:h-80 lg:h-96"
      style={{
        backgroundImage:
          'linear-gradient(to right, rgba(56, 189, 248, 0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(56, 189, 248, 0.14) 1px, transparent 1px)',
        backgroundSize: '36px 36px',
      }}
    >
      {/* 600m mesh radius visual ring */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[70%] aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-sky-400/50 bg-sky-400/5" />

      <div className="pointer-events-none absolute left-3 top-3 rounded-lg border border-slate-700/80 bg-[#0E1729]/90 px-2.5 py-1 text-[11px] font-medium text-slate-300">
        {reason}
      </div>

      {/* Nearby peers */}
      {nearbyPeers.map((peer) => {
        const { xPct, yPct } = project(peer.latitude, peer.longitude);
        return (
          <button
            key={peer.deviceId}
            type="button"
            onClick={() =>
              setSelected({
                id: peer.deviceId,
                title: peer.userName,
                badge: peer.role,
                subtitle: `${peer.protocol} (${peer.rssi} dBm)`,
                detail: `${peer.distanceMeters}m away`,
                tone: 'peer',
              })
            }
            style={{ left: `${xPct}%`, top: `${yPct}%` }}
            aria-label={peer.userName}
            className="absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-sky-400 bg-[#0E1729] transition-transform hover:scale-125"
          />
        );
      })}

      {/* Charging hosts */}
      {chargingProviders.map((host) => {
        const { xPct, yPct } = project(host.latitude, host.longitude);
        return (
          <button
            key={host.providerId}
            type="button"
            onClick={() =>
              setSelected({
                id: host.providerId,
                title: host.providerName,
                badge: host.status,
                subtitle: `${host.locationLabel} (${host.distanceMeters}m)`,
                detail: host.connectors.join(', '),
                tone: 'charging',
              })
            }
            style={{ left: `${xPct}%`, top: `${yPct}%` }}
            aria-label={`Charging: ${host.providerName}`}
            className={`absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#070D19] transition-transform hover:scale-125 ${
              host.status === 'available' ? 'bg-amber-400' : 'bg-slate-500'
            }`}
          />
        );
      })}

      {/* SOS & Safe beacons */}
      {sosMessages.map((sos) => {
        if (sos.latitude === null || sos.longitude === null) return null;
        const { xPct, yPct } = project(sos.latitude, sos.longitude);
        const isSafe = sos.category === 'safe';
        return (
          <button
            key={sos.msgId}
            type="button"
            onClick={() =>
              setSelected({
                id: sos.msgId,
                title: sos.userName,
                badge: isSafe ? 'Safe' : sos.category.replace('_', ' '),
                subtitle: `Transport: ${sos.transport} · Hops: ${sos.relayHops}`,
                detail: sos.details,
                tone: isSafe ? 'safe' : 'sos',
              })
            }
            style={{ left: `${xPct}%`, top: `${yPct}%` }}
            aria-label={`${sos.userName} ${sos.category}`}
            className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#070D19] shadow-lg transition-transform hover:scale-125 ${
              isSafe ? 'h-4 w-4 bg-emerald-500' : 'h-5 w-5 bg-[#FF5A1F]'
            }`}
          />
        );
      })}

      {/* Center user marker */}
      <button
        type="button"
        onClick={() =>
          setSelected({
            id: 'self',
            title: 'You',
            badge: shareLocationEnabled ? 'Live' : 'Paused',
            subtitle: `${centerLat.toFixed(5)}, ${centerLng.toFixed(5)}`,
            detail: shareLocationEnabled
              ? 'Local GPS plotted at grid center (600m mesh radius).'
              : 'Location sharing paused.',
            tone: 'self',
          })
        }
        aria-label="Your Current Location"
        className={`absolute left-1/2 top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-lg transition-transform hover:scale-125 ${
          shareLocationEnabled ? 'bg-sky-400' : 'bg-slate-500'
        }`}
      />

      {selected && (
        <div className="absolute bottom-3 left-3 right-3 rounded-xl border border-slate-700 bg-[#0E1729]/95 p-3 text-xs text-slate-200 shadow-xl backdrop-blur-md sm:left-auto sm:w-72">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="font-bold text-white">
                {selected.title}{' '}
                <span className="ml-1 text-[10px] font-semibold uppercase text-slate-400">
                  {selected.badge}
                </span>
              </div>
              <div className="text-[11px] text-sky-300">{selected.subtitle}</div>
              <div className="mt-1 text-[11px] text-slate-300">{selected.detail}</div>
            </div>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="px-1.5 text-slate-400 hover:text-white"
              aria-label="Close pin details"
            >
              ×
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export const TacticalMap: React.FC<TacticalMapProps> = ({
  centerLat,
  centerLng,
  isOnline,
  shareLocationEnabled,
  sosMessages,
  chargingProviders,
  nearbyPeers,
}) => {
  const [mapTypeId, setMapTypeId] = useState<MapViewType>('roadmap');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [googleFailed, setGoogleFailed] = useState(false);

  const handleFallbackOffline = useCallback(() => {
    setGoogleFailed(true);
  }, []);

  // Automatically clear fallback error when user toggles back online
  useEffect(() => {
    if (isOnline && MAPS_API_KEY) {
      setGoogleFailed(false);
    }
  }, [isOnline]);

  const useGoogleMaps = isOnline && Boolean(MAPS_API_KEY) && !googleFailed;

  const fallbackReason = !isOnline
    ? 'Offline Mode — Local Vector Coordinate Grid (Zero network tiles)'
    : !MAPS_API_KEY
      ? 'Maps API Key Missing — Local Vector Coordinate Grid'
      : 'Google Maps Unavailable — Local Vector Coordinate Grid';

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-700/70 bg-[#08101E]">
      {useGoogleMaps ? (
        <div className="relative">
          {/* Interactive Map Type Switcher */}
          <div className="absolute left-3 top-3 z-20 inline-flex rounded-xl border border-slate-700/80 bg-[#0E1729]/90 p-1 backdrop-blur-md">
            {(
              [
                { id: 'roadmap', label: 'Map' },
                { id: 'satellite', label: 'Satellite' },
                { id: 'hybrid', label: 'Hybrid' },
                { id: 'terrain', label: 'Terrain' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMapTypeId(opt.id)}
                className={`min-h-[32px] whitespace-nowrap shrink-0 rounded-lg px-2.5 text-[11px] font-semibold transition-colors ${
                  mapTypeId === opt.id
                    ? 'bg-[#FF5A1F] text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <APIProvider
            apiKey={MAPS_API_KEY}
            libraries={['marker']}
            language="en"
            region="IN"
          >
            <GoogleSectorMapInner
              centerLat={centerLat}
              centerLng={centerLng}
              shareLocationEnabled={shareLocationEnabled}
              sosMessages={sosMessages}
              chargingProviders={chargingProviders}
              nearbyPeers={nearbyPeers}
              mapTypeId={mapTypeId}
              selectedId={selectedId}
              setSelectedId={setSelectedId}
              onFallbackOffline={handleFallbackOffline}
            />
          </APIProvider>
        </div>
      ) : (
        <OfflineVectorGrid
          centerLat={centerLat}
          centerLng={centerLng}
          shareLocationEnabled={shareLocationEnabled}
          sosMessages={sosMessages}
          chargingProviders={chargingProviders}
          nearbyPeers={nearbyPeers}
          reason={fallbackReason}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-[#0E1729] px-4 py-2.5 text-xs text-slate-300">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-400" />
            You
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#FF5A1F]" />
            SOS Distress
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
            Safe
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
            Charging Host
          </span>
        </div>
        <span className="font-mono text-[11px] text-slate-400">
          {useGoogleMaps ? 'Google Maps Live View' : 'Offline Vector Grid Mode'}
        </span>
      </div>
    </div>
  );
};
