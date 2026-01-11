import { motion } from "framer-motion";
import { MapPin, Navigation, Zap, Shield } from "lucide-react";
import { Button } from "./ui/button";
import Radar from "./Radar";
import GameTimer from "./GameTimer";
import StatusBadge from "./StatusBadge";
import PlayerCard from "./PlayerCard";

interface GameDashboardProps {
  role: 'hunter' | 'prey';
  target?: {
    name: string;
    distance: number;
    direction: number;
  };
  remainingSeconds: number;
  gameDurationSeconds: number;
  onUseAbility?: () => void;
}

const GameDashboard = ({ role, target, remainingSeconds, gameDurationSeconds, onUseAbility }: GameDashboardProps) => {
  return (
    <div className="min-h-screen p-4 cyber-grid">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md mx-auto space-y-6"
      >
        {/* Status */}
        <div className="flex justify-center">
          <StatusBadge role={role} isActive />
        </div>
        
        {/* Timer */}
        <GameTimer remainingSeconds={remainingSeconds} gameDurationSeconds={gameDurationSeconds} />
        
        {/* Radar */}
        <div className="relative p-6 bg-card/30 backdrop-blur-sm border-2 border-primary/30 rounded-xl">
          <div className="text-center mb-4">
            <h3 className="font-display text-lg text-foreground tracking-wide">RADAR</h3>
            <p className="text-xs text-muted-foreground font-mono">Zone de détection active</p>
          </div>
          
          <Radar 
            targets={target ? [{ 
              angle: target.direction, 
              distance: Math.min(target.distance / 1000, 1), 
              type: role === 'hunter' ? 'prey' : 'hunter' 
            }] : []} 
          />
          
          {/* Direction indicator - Seulement si direction != 0 (pas pour la proie) */}
          {target && target.direction !== 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="mt-4 flex items-center justify-center gap-2"
            >
              <Navigation 
                className="w-5 h-5 text-primary" 
                style={{ transform: `rotate(${target.direction}deg)` }}
              />
              <span className="font-mono text-sm text-foreground">
                {target.distance}m - {getDirectionLabel(target.direction)}
              </span>
            </motion.div>
          )}
          
          {/* Distance seulement (pour la proie en alerte) */}
          {target && target.direction === 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="mt-4 text-center"
            >
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-destructive/20 border-2 border-destructive rounded-lg">
                <span className="font-display text-lg text-destructive animate-pulse">
                  ⚠️ DANGER
                </span>
                <span className="font-mono text-sm text-foreground">
                  ~{target.distance.toFixed(0)}m
                </span>
              </div>
            </motion.div>
          )}
        </div>
        
        {/* Target info */}
        {target && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
          >
            <div className="text-center mb-2">
              <span className="text-xs text-muted-foreground font-mono tracking-widest">
                {role === 'hunter' ? 'CIBLE' : 'CHASSEUR'}
              </span>
            </div>
            <PlayerCard
              name={target.name}
              role={role === 'hunter' ? 'prey' : 'hunter'}
              status="online"
              distance={target.distance}
            />
          </motion.div>
        )}
        
        {/* Ability button */}
        <div className="space-y-3">
          <Button
            variant={role === 'hunter' ? 'hunter' : 'prey'}
            size="xl"
            className="w-full"
            onClick={onUseAbility}
          >
            {role === 'hunter' ? (
              <>
                <Zap className="w-5 h-5" />
                SCAN DE ZONE
              </>
            ) : (
              <>
                <Shield className="w-5 h-5" />
                MODE FURTIF
              </>
            )}
          </Button>
          
          <div className="text-center">
            <span className="text-xs text-muted-foreground font-mono">
              Rechargement: 30s
            </span>
          </div>
        </div>
        
        {/* Bottom decoration */}
        <div className="h-1 bg-gradient-to-r from-transparent via-primary/30 to-transparent" />
      </motion.div>
    </div>
  );
};

function getDirectionLabel(degrees: number): string {
  const directions = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
  const index = Math.round(((degrees + 22.5) % 360) / 45);
  return directions[index % 8];
}

export default GameDashboard;
