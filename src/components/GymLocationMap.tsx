import React, { useState } from 'react';
import { APIProvider, Map as GoogleMap, AdvancedMarker, InfoWindow, Pin } from '@vis.gl/react-google-maps';
import { MapPin, Navigation } from 'lucide-react';
import type { SiteSettings } from '../types';

interface GymLocationMapProps {
  siteSettings: SiteSettings;
}

export const GymLocationMap: React.FC<GymLocationMapProps> = ({ siteSettings }) => {
  const [infoOpen, setInfoOpen] = useState(true);
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const position = {
    lat: Number(siteSettings.latitude) || 37.7786,
    lng: Number(siteSettings.longitude) || -122.4056,
  };

  if (!apiKey) {
    return (
      <div className="h-[380px] w-full rounded-xl bg-[#121715] border border-[#222B27] flex flex-col items-center justify-center p-6 text-center">
        <MapPin className="w-8 h-8 text-[#39FF14] mb-3" />
        <p className="text-base font-semibold text-[#F2F5F3]">{siteSettings.gymName}</p>
        <p className="text-sm text-[#A1ABA6] mt-1">
          {siteSettings.address}, {siteSettings.city}
        </p>
        <p className="text-xs text-[#6B7671] mt-3 tabular-nums">
          Coordinates: {position.lat.toFixed(4)}, {position.lng.toFixed(4)}
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-[380px] w-full rounded-xl overflow-hidden border border-[#222B27] bg-[#121715]">
      <APIProvider apiKey={apiKey} language="en" region="US">
        <GoogleMap
          style={{ width: '100%', height: '100%' }}
          defaultCenter={position}
          center={position}
          defaultZoom={15}
          mapId="DEMO_MAP_ID"
          gestureHandling="cooperative"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        >
          <AdvancedMarker
            position={position}
            title={siteSettings.gymName}
            onClick={() => setInfoOpen((prev) => !prev)}
          >
            <Pin background="#39FF14" glyphColor="#080B0A" borderColor="#080B0A" />
          </AdvancedMarker>

          {infoOpen && (
            <InfoWindow position={position} onCloseClick={() => setInfoOpen(false)}>
              <div className="p-1 text-[#080B0A] max-w-[230px]">
                <p className="font-bold text-sm">{siteSettings.gymName}</p>
                <p className="text-xs text-neutral-700 mt-0.5">{siteSettings.address}</p>
                <p className="text-xs text-neutral-600">{siteSettings.city}</p>
                <p className="text-[11px] font-medium text-neutral-800 mt-1">{siteSettings.openingHours}</p>
              </div>
            </InfoWindow>
          )}
        </GoogleMap>
      </APIProvider>

      <a
        href={`https://www.google.com/maps/search/?api=1&query=${position.lat},${position.lng}`}
        target="_blank"
        rel="noopener noreferrer"
        className="absolute bottom-3 left-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#080B0A]/90 border border-[#222B27] text-xs font-medium text-[#F2F5F3] hover:border-[#39FF14] transition-colors"
      >
        <Navigation className="w-3.5 h-3.5 text-[#39FF14]" />
        Open in Google Maps
      </a>
    </div>
  );
};
