import { motion } from "framer-motion";
import { useState, useEffect, useCallback } from "react";
import { ArrowLeft, MapPin, Navigation, Zap, Shield, Clock, Users, Crosshair, Eye } from "lucide-react";
import { Button } from "./ui/button";
import CyberpunkMap from "./CyberpunkMap";
import TrapSelector from "./TrapSelector";
import GameNotifications, { useGameNotifications } from "./GameNotifications";
import { useGeolocation, calculateDistance, calculateBearing } from "@/hooks/useGeolocation";
import { useMultiplayer } from "@/hooks/useMultiplayer";

interface LiveGameProps {
  onExit: () => void;
}

const LiveGame = ({ onExit }: LiveGameProps) => {
  const [showTraps, setShowTraps] = useState(false);
  const [trapCooldowns, setTrapCooldowns] = useState<Record<string, number>>({});
  const [selectedTrapLocation, setSelectedTrapLocation] = useState<{ lat: number; lng: number } | null>(null);
  
  const geo = useGeolocation();
  const multiplayer = useMultiplayer();
  const { notifications, addNotification, dismissNotification } = useGameNotifications();

  const { game, players, currentPlayer, traps, updatePosition, placeTrap } = multiplayer;

  // Start GPS tracking on mount
  useEffect(() => {
    geo.startTracking();
    return () => geo.stopTracking();
  }, []);

  // Update position in database
  useEffect(() => {
    if (geo.latitude && geo.longitude && currentPlayer) {
      updatePosition(geo.latitude, geo.longitude);
    }
  }, [geo.latitude, geo.longitude, currentPlayer?.id]);

  // Calculate time remaining
  const [timeRemaining, setTimeRemaining] = useState<number>(7200);
  
  useEffect(() => {
    if (!game?.ends_at) return;
    
    const updateTime = () => {
      const remaining = Math.max(0, new Date(game.ends_at!).getTime() - Date.now());
      setTimeRemaining(Math.floor(remaining / 1000));
    };
    
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, [game?.ends_at]);

  // Find target player
  const targetPlayer = players.find(p => {
    if (currentPlayer?.role === 'hunter') {
      return p.role === 'prey' && p.status === 'alive';
    }
    return p.role === 'hunter' && p.id !== currentPlayer?.id;
  });

  // Calculate distance and direction to target
  const targetInfo = targetPlayer && geo.latitude && geo.longitude && targetPlayer.latitude && targetPlayer.longitude
    ? {
        distance: calculateDistance(geo.latitude, geo.longitude, targetPlayer.latitude, targetPlayer.longitude),
        bearing: calculateBearing(geo.latitude, geo.longitude, targetPlayer.latitude, targetPlayer.longitude),
      }
    : null;

  // Handle trap placement
  const handleMapClick = useCallback((lat: number, lng: number) => {
    if (currentPlayer?.role === 'prey' && showTraps) {
      setSelectedTrapLocation({ lat, lng });
    }
  }, [currentPlayer?.role, showTraps]);

  const handlePlaceTrap = async (trapType: 'fake_position' | 'radar_jam' | 'decoy' | 'speed_boost' | 'invisibility') => {
    if (!selectedTrapLocation) {
      addNotification('warning', 'Emplacement requis', 'Touchez la carte pour choisir un emplacement');
      return;
    }

    const success = await placeTrap(trapType, selectedTrapLocation.lat, selectedTrapLocation.lng, 5);
    if (success) {
      addNotification('success', 'Piège déployé', `${trapType} activé avec succès !`);
      setSelectedTrapLocation(null);
      setShowTraps(false);
      
      // Set cooldown
      const cooldowns: Record<string, number> = {
        fake_position: 60,
        radar_jam: 90,
        decoy: 120,
        speed_boost: 180,
        invisibility: 300,
      };
      setTrapCooldowns(prev => ({ ...prev, [trapType]: cooldowns[trapType] }));
    }
  };

  // Update cooldowns
  useEffect(() => {
    const interval = setInterval(() => {
      setTrapCooldowns(prev => {
        const updated: Record<string, number> = {};
        Object.entries(prev).forEach(([key, value]) => {
          if (value > 0) updated[key] = value - 1;
        });
        return updated;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Format time
  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Prepare map players
  const mapPlayers = players
    .filter(p => p.latitude && p.longitude)
    .map(p => ({
      id: p.id,
      name: p.player_name,
      latitude: p.latitude!,
      longitude: p.longitude!,
      role: p.role as 'hunter' | 'prey' | 'waiting',
      isCurrentPlayer: p.id === currentPlayer?.id,
    }));

  const mapTraps = traps.map(t => ({
    id: t.id,
    latitude: t.latitude,
    longitude: t.longitude,
    trap_type: t.trap_type,
    radius_meters: t.radius_meters,
  }));

  const isHunter = currentPlayer?.role === 'hunter';
  const isPrey = currentPlayer?.role === 'prey';

  return (
    <div className="min-h-screen relative overflow-hidden bg-background">
      <GameNotifications notifications={notifications} onDismiss={dismissNotification} />
      
      {/* Header */}
      <motion.header
        initial={{ y: -50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="fixed top-0 left-0 right-0 z-40 bg-card/80 backdrop-blur-sm border-b border-primary/30"
      >
        <div className="flex items-center justify-between p-4">
          <Button variant="ghost" size="sm" onClick={onExit}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            QUITTER
          </Button>
          
          {/* Timer */}
          <div className={`px-4 py-2 rounded-lg border-2 ${timeRemaining < 300 ? 'border-destructive bg-destructive/20' : 'border-primary bg-primary/10'}`}>
            <div className="flex items-center gap-2">
              <Clock className={`w-4 h-4 ${timeRemaining < 300 ? 'text-destructive' : 'text-primary'}`} />
              <span className={`font-display text-lg ${timeRemaining < 300 ? 'text-destructive' : 'text-primary'}`}>
                {formatTime(timeRemaining)}
              </span>
            </div>
          </div>
          
          {/* Players count */}
          <div className="flex items-center gap-2 text-muted-foreground">
            <Users className="w-4 h-4" />
            <span className="font-mono text-sm">{players.length}</span>
          </div>
        </div>
      </motion.header>

      {/* Map */}
      <div className="fixed inset-0 pt-16 pb-48">
        <CyberpunkMap
          players={mapPlayers}
          traps={isPrey ? mapTraps : []}
          currentPosition={geo.latitude && geo.longitude ? { latitude: geo.latitude, longitude: geo.longitude } : undefined}
          onMapClick={handleMapClick}
          showAllPlayers={false}
          currentPlayerRole={currentPlayer?.role as 'hunter' | 'prey'}
        />
        
        {/* Selected trap location marker */}
        {selectedTrapLocation && (
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="w-8 h-8 rounded-full border-2 border-secondary bg-secondary/30"
            />
          </div>
        )}
      </div>

      {/* Role indicator */}
      <motion.div
        initial={{ x: -100, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        className={`fixed top-20 left-4 z-30 px-4 py-3 rounded-lg border-2 backdrop-blur-sm ${
          isHunter 
            ? 'border-neon-red bg-neon-red/10' 
            : 'border-neon-green bg-neon-green/10'
        }`}
      >
        <div className="flex items-center gap-3">
          {isHunter ? (
            <Crosshair className="w-6 h-6 text-neon-red" />
          ) : (
            <Eye className="w-6 h-6 text-neon-green" />
          )}
          <div>
            <div className={`font-display text-sm ${isHunter ? 'text-neon-red' : 'text-neon-green'}`}>
              {isHunter ? 'CHASSEUR' : 'PROIE'}
            </div>
            <div className="text-xs text-muted-foreground font-mono">
              {isHunter ? 'Traquez la proie' : 'Survivez 2h'}
            </div>
          </div>
        </div>
      </motion.div>

      {/* Target info (for hunters) */}
      {isHunter && targetInfo && (
        <motion.div
          initial={{ x: 100, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          className="fixed top-20 right-4 z-30 px-4 py-3 rounded-lg border-2 border-primary/50 bg-card/80 backdrop-blur-sm"
        >
          <div className="flex items-center gap-3">
            <Navigation 
              className="w-6 h-6 text-primary" 
              style={{ transform: `rotate(${targetInfo.bearing}deg)` }}
            />
            <div>
              <div className="font-display text-2xl text-primary">{targetInfo.distance}m</div>
              <div className="text-xs text-muted-foreground font-mono">
                Direction: {getDirectionLabel(targetInfo.bearing)}
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {/* Bottom panel */}
      <motion.div
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="fixed bottom-0 left-0 right-0 z-30 bg-card/90 backdrop-blur-sm border-t-2 border-primary/30"
      >
        <div className="p-4 max-w-md mx-auto">
          {/* GPS Status */}
          <div className="flex items-center justify-center gap-2 mb-4">
            <MapPin className={`w-4 h-4 ${geo.isTracking ? 'text-neon-green' : 'text-destructive'}`} />
            <span className="text-xs font-mono text-muted-foreground">
              {geo.isTracking 
                ? `GPS: ${geo.accuracy?.toFixed(0)}m de précision`
                : geo.error || 'GPS désactivé'
              }
            </span>
          </div>
          
          {/* Prey: Show traps panel */}
          {isPrey && (
            <>
              {showTraps ? (
                <div className="space-y-4">
                  <TrapSelector
                    onSelectTrap={handlePlaceTrap}
                    activeCooldowns={trapCooldowns}
                    canPlaceTraps={!!selectedTrapLocation}
                  />
                  <Button
                    variant="ghost"
                    className="w-full"
                    onClick={() => setShowTraps(false)}
                  >
                    Annuler
                  </Button>
                </div>
              ) : (
                <Button
                  variant="prey"
                  size="xl"
                  className="w-full"
                  onClick={() => setShowTraps(true)}
                >
                  <Shield className="w-5 h-5 mr-2" />
                  DÉPLOYER UN PIÈGE
                </Button>
              )}
            </>
          )}
          
          {/* Hunter: Show ability */}
          {isHunter && (
            <Button
              variant="hunter"
              size="xl"
              className="w-full"
              onClick={() => addNotification('info', 'Scan lancé', 'Recherche de la proie en cours...')}
            >
              <Zap className="w-5 h-5 mr-2" />
              SCAN DE ZONE
            </Button>
          )}
        </div>
      </motion.div>
    </div>
  );
};

function getDirectionLabel(degrees: number): string {
  const directions = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
  const index = Math.round(((degrees + 22.5) % 360) / 45);
  return directions[index % 8];
}

export default LiveGame;
