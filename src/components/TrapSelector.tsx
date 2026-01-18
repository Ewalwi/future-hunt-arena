import { motion } from "framer-motion";
import { Ghost, Radio, Target, Zap, Eye, Lock, CheckCircle2 } from "lucide-react";
import { Button } from "./ui/button";

interface TrapType {
  id: 'fake_position' | 'radar_jam' | 'decoy' | 'speed_boost' | 'invisibility';
  name: string;
  description: string;
  icon: React.ReactNode;
  duration: number;
  cooldown: number;
}

const TRAP_TYPES: TrapType[] = [
  {
    id: 'fake_position',
    name: 'Leurre GPS',
    description: 'Affiche une fausse position aux chasseurs',
    icon: <Ghost className="w-5 h-5" />,
    duration: 5,
    cooldown: 60,
  },
  {
    id: 'radar_jam',
    name: 'Brouilleur',
    description: 'Désactive le radar des chasseurs proches',
    icon: <Radio className="w-5 h-5" />,
    duration: 3,
    cooldown: 90,
  },
  {
    id: 'decoy',
    name: 'Hologramme',
    description: 'Crée un clone holographique de vous',
    icon: <Target className="w-5 h-5" />,
    duration: 2,
    cooldown: 120,
  },
  {
    id: 'speed_boost',
    name: 'Boost',
    description: 'Double vos points de fuite pendant 30s',
    icon: <Zap className="w-5 h-5" />,
    duration: 0.5,
    cooldown: 180,
  },
  {
    id: 'invisibility',
    name: 'Invisibilité',
    description: 'Disparaît du radar pendant 1 minute',
    icon: <Eye className="w-5 h-5" />,
    duration: 1,
    cooldown: 300,
  },
];

interface TrapSelectorProps {
  onSelectTrap: (trapType: TrapType['id']) => void;
  activeCooldowns?: Record<string, number>;
  canPlaceTraps?: boolean;
  usedTrapTypes?: Set<string>; // NOUVEAU: Liste des types de pièges déjà utilisés
}

const TrapSelector = ({ 
  onSelectTrap, 
  activeCooldowns = {}, 
  canPlaceTraps = true,
  usedTrapTypes = new Set() // Par défaut, aucun piège utilisé
}: TrapSelectorProps) => {
  return (
    <div className="space-y-3">
      <div className="text-center mb-4">
        <h3 className="font-display text-lg text-secondary tracking-wide">PIÈGES & TROLLS</h3>
        <p className="text-xs text-muted-foreground font-mono">
          {usedTrapTypes.size > 0 
            ? `${usedTrapTypes.size}/5 types utilisés - Chaque type ne peut être utilisé qu'une fois`
            : "Touchez la carte pour placer - Chaque type utilisable une seule fois"}
        </p>
      </div>
      
      <div className="grid grid-cols-1 gap-2">
        {TRAP_TYPES.map((trap, index) => {
          const isOnCooldown = (activeCooldowns[trap.id] || 0) > 0;
          const cooldownRemaining = activeCooldowns[trap.id] || 0;
          const isUsed = usedTrapTypes.has(trap.id); // Vérifier si ce type a déjà été utilisé
          const isDisabled = !canPlaceTraps || isOnCooldown || isUsed;
          
          return (
            <motion.div
              key={trap.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <Button
                variant="cyber"
                className={`w-full justify-start gap-3 h-auto py-3 relative overflow-hidden ${
                  isUsed ? 'opacity-60' : ''
                }`}
                onClick={() => !isUsed && onSelectTrap(trap.id)}
                disabled={isDisabled}
              >
                <div className={`p-2 rounded-lg ${
                  isUsed 
                    ? 'bg-green-500/20 border border-green-500/50' 
                    : 'bg-secondary/20 border border-secondary/50'
                } ${isOnCooldown || isUsed ? 'opacity-50' : ''}`}>
                  {isUsed ? (
                    <CheckCircle2 className="w-5 h-5 text-green-500" />
                  ) : isOnCooldown ? (
                    <Lock className="w-5 h-5 text-muted-foreground" />
                  ) : (
                    trap.icon
                  )}
                </div>
                
                <div className="flex-1 text-left">
                  <div className="font-display text-sm tracking-wide">
                    {trap.name}
                  </div>
                  <div className="text-xs text-muted-foreground font-mono">
                    {isUsed 
                      ? '✓ Déjà utilisé dans cette partie'
                      : isOnCooldown 
                      ? `Disponible dans ${cooldownRemaining}s` 
                      : trap.description}
                  </div>
                </div>
                
                <div className={`text-xs font-mono ${
                  isUsed ? 'text-green-500' : 'text-secondary'
                }`}>
                  {isUsed ? '✓ UTILISÉ' : `${trap.duration}min`}
                </div>
                
                {/* Cooldown overlay */}
                {isOnCooldown && !isUsed && (
                  <motion.div
                    className="absolute inset-0 bg-muted/50"
                    initial={{ scaleX: 1 }}
                    animate={{ scaleX: cooldownRemaining / trap.cooldown }}
                    style={{ transformOrigin: 'left' }}
                  />
                )}
              </Button>
            </motion.div>
          );
        })}
      </div>
      
      {!canPlaceTraps && (
        <div className="text-center text-xs text-destructive font-mono mt-2">
          Activez le GPS pour placer des pièges
        </div>
      )}
      
      {usedTrapTypes.size === TRAP_TYPES.length && (
        <div className="text-center text-xs text-green-500 font-mono mt-2 p-2 bg-green-500/10 rounded border border-green-500/30">
          ✓ Tous les types de pièges ont été utilisés
        </div>
      )}
    </div>
  );
};

export default TrapSelector;
