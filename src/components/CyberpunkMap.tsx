import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";

interface MapPlayer {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  role: "hunter" | "prey" | "waiting";
  isCurrentPlayer?: boolean;
}

interface MapTrap {
  id: string;
  latitude: number;
  longitude: number;
  trap_type: string;
  radius_meters: number;
}

interface CyberpunkMapProps {
  players: MapPlayer[];
  traps?: MapTrap[];
  currentPosition?: { latitude: number; longitude: number };
  onMapClick?: (lat: number, lng: number) => void;
  showAllPlayers?: boolean;
  currentPlayerRole?: "hunter" | "prey";
}

// Custom cyberpunk styled icons
const createCustomIcon = (
  role: "hunter" | "prey" | "waiting",
  isCurrentPlayer: boolean
) => {
  const colors = {
    hunter: { primary: "#ff3366", glow: "rgba(255,51,102,0.5)" },
    prey: { primary: "#00ff88", glow: "rgba(0,255,136,0.5)" },
    waiting: { primary: "#00d4ff", glow: "rgba(0,212,255,0.5)" },
  };

  const color = colors[role];
  const size = isCurrentPlayer ? 20 : 14;

  return L.divIcon({
    className: "custom-marker",
    html: `
      <div style="
        width: ${size}px;
        height: ${size}px;
        background: ${color.primary};
        border-radius: 50%;
        border: 2px solid white;
        box-shadow: 0 0 15px ${color.glow}, 0 0 30px ${color.glow};
        animation: pulse 2s infinite;
      "></div>
      <style>
        @keyframes pulse {
          0%, 100% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.2); opacity: 0.8; }
        }
      </style>
    `,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
};

const createTrapIcon = (trapType: string) => {
  const icons: Record<string, string> = {
    fake_position: "👻",
    radar_jam: "📡",
    decoy: "🎯",
    speed_boost: "⚡",
    invisibility: "🌫️",
  };

  return L.divIcon({
    className: "trap-marker",
    html: `
      <div style="
        width: 30px;
        height: 30px;
        background: rgba(255,0,255,0.3);
        border: 2px solid #ff00ff;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 16px;
        box-shadow: 0 0 20px rgba(255,0,255,0.5);
        animation: trapPulse 1.5s infinite;
      ">${icons[trapType] || "⚠️"}</div>
      <style>
        @keyframes trapPulse {
          0%, 100% { box-shadow: 0 0 20px rgba(255,0,255,0.5); }
          50% { box-shadow: 0 0 40px rgba(255,0,255,0.8); }
        }
      </style>
    `,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
};

const CyberpunkMap = ({
  players,
  traps = [],
  currentPosition,
  onMapClick,
  showAllPlayers = false,
  currentPlayerRole,
}: CyberpunkMapProps) => {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());
  const trapMarkersRef = useRef<Map<string, L.Marker>>(new Map());
  const [isReady, setIsReady] = useState(false);

  // Initialize map
  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return;

    const defaultCenter: L.LatLngExpression = currentPosition
      ? [currentPosition.latitude, currentPosition.longitude]
      : [48.8566, 2.3522]; // Paris default

    const map = L.map(mapRef.current, {
      center: defaultCenter,
      zoom: 15,
      zoomControl: false,
    });

    // Cyberpunk dark map style
    L.tileLayer(
      "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
      {
        attribution: '&copy; <a href="https://carto.com/">CARTO</a>',
        subdomains: "abcd",
        maxZoom: 19,
      }
    ).addTo(map);

    // Add zoom control
    L.control.zoom({ position: "topright" }).addTo(map);

    // Click handler
    if (onMapClick) {
      map.on("click", (e) => {
        onMapClick(e.latlng.lat, e.latlng.lng);
      });
    }

    mapInstanceRef.current = map;
    setIsReady(true);

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, [currentPosition, onMapClick]);

  // Center map on current position
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !isReady || !currentPosition) return;
    try {
      // Ensure map layout is up to date before panning — prevents leaflet internal errors
      map.invalidateSize(false);
      map.setView([currentPosition.latitude, currentPosition.longitude], 16, {
        animate: true,
      });
    } catch (e) {
      console.warn(
        "CyberpunkMap: setView failed (map may not be ready yet)",
        e
      );
    }
  }, [
    currentPosition?.latitude,
    currentPosition?.longitude,
    currentPosition,
    isReady,
  ]);

  // Update player markers
  useEffect(() => {
    if (!mapInstanceRef.current || !isReady) return;

    const map = mapInstanceRef.current;
    const existingIds = new Set(markersRef.current.keys());

    players.forEach((player) => {
      if (player.latitude === null || player.longitude === null) return;

      // Filter visibility based on role
      if (!showAllPlayers && currentPlayerRole) {
        // Prey can only see themselves
        if (currentPlayerRole === "prey" && !player.isCurrentPlayer) return;
        // Hunters can see other hunters but prey only if close
        if (
          currentPlayerRole === "hunter" &&
          player.role === "prey" &&
          !player.isCurrentPlayer
        ) {
          // Could add distance-based visibility here
        }
      }

      const marker = markersRef.current.get(player.id);
      const position: L.LatLngExpression = [player.latitude, player.longitude];

      if (marker) {
        marker.setLatLng(position);
        existingIds.delete(player.id);
      } else {
        const newMarker = L.marker(position, {
          icon: createCustomIcon(player.role, player.isCurrentPlayer || false),
        })
          .bindPopup(
            `
            <div style="
              background: #0a0a1a;
              color: #00d4ff;
              padding: 10px;
              border-radius: 8px;
              font-family: 'Share Tech Mono', monospace;
              border: 1px solid #00d4ff;
            ">
              <div style="font-weight: bold; margin-bottom: 5px;">${
                player.name
              }</div>
              <div style="font-size: 12px; color: ${
                player.role === "hunter"
                  ? "#ff3366"
                  : player.role === "prey"
                  ? "#00ff88"
                  : "#00d4ff"
              };">
                ${
                  player.role === "hunter"
                    ? "🎯 CHASSEUR"
                    : player.role === "prey"
                    ? "👁️ PROIE"
                    : "⏳ EN ATTENTE"
                }
              </div>
            </div>
          `
          )
          .addTo(map);

        markersRef.current.set(player.id, newMarker);
      }
    });

    // Remove old markers
    existingIds.forEach((id) => {
      const marker = markersRef.current.get(id);
      if (marker) {
        marker.remove();
        markersRef.current.delete(id);
      }
    });
  }, [players, isReady, showAllPlayers, currentPlayerRole]);

  // Update trap markers
  useEffect(() => {
    if (!mapInstanceRef.current || !isReady) return;

    const map = mapInstanceRef.current;
    const existingIds = new Set(trapMarkersRef.current.keys());

    traps.forEach((trap) => {
      const marker = trapMarkersRef.current.get(trap.id);
      const position: L.LatLngExpression = [trap.latitude, trap.longitude];

      if (marker) {
        marker.setLatLng(position);
        existingIds.delete(trap.id);
      } else {
        const newMarker = L.marker(position, {
          icon: createTrapIcon(trap.trap_type),
        }).addTo(map);

        // Add radius circle
        L.circle(position, {
          radius: trap.radius_meters,
          color: "#ff00ff",
          fillColor: "#ff00ff",
          fillOpacity: 0.1,
          weight: 1,
        }).addTo(map);

        trapMarkersRef.current.set(trap.id, newMarker);
      }
    });

    // Remove old markers
    existingIds.forEach((id) => {
      const marker = trapMarkersRef.current.get(id);
      if (marker) {
        marker.remove();
        trapMarkersRef.current.delete(id);
      }
    });
  }, [traps, isReady]);

  return (
    <div className="relative w-full h-full rounded-xl overflow-hidden border-2 border-primary/30 neon-border">
      <div ref={mapRef} className="w-full h-full" />

      {/* Overlay effects */}
      <div className="absolute inset-0 pointer-events-none">
        {/* Scanlines */}
        <div className="absolute inset-0 scanline opacity-30" />

        {/* Vignette */}
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-background/50" />

        {/* Corner decorations */}
        <div className="absolute top-2 left-2 w-8 h-8 border-t-2 border-l-2 border-primary" />
        <div className="absolute top-2 right-2 w-8 h-8 border-t-2 border-r-2 border-primary" />
        <div className="absolute bottom-2 left-2 w-8 h-8 border-b-2 border-l-2 border-secondary" />
        <div className="absolute bottom-2 right-2 w-8 h-8 border-b-2 border-r-2 border-secondary" />
      </div>

      {/* Status bar */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-card/80 backdrop-blur-sm px-4 py-2 rounded-lg border border-primary/50">
        <div className="text-xs font-mono text-primary flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-neon-green animate-pulse" />
          GPS ACTIF
        </div>
      </div>
    </div>
  );
};

export default CyberpunkMap;
