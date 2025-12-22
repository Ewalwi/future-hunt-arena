import { motion } from "framer-motion";
import { User, Crosshair, Eye } from "lucide-react";

interface PlayerCardProps {
  name: string;
  avatar?: string;
  role: 'hunter' | 'prey' | 'waiting';
  status: 'online' | 'eliminated' | 'winner';
  distance?: number;
}

const PlayerCard = ({ name, avatar, role, status, distance }: PlayerCardProps) => {
  const roleConfig = {
    hunter: {
      icon: Crosshair,
      color: 'neon-red',
      label: 'CHASSEUR',
      borderClass: 'border-neon-red/50 hover:border-neon-red',
      glowClass: 'hover:shadow-[0_0_20px_hsl(0_100%_55%_/_0.3)]',
    },
    prey: {
      icon: Eye,
      color: 'neon-green',
      label: 'PROIE',
      borderClass: 'border-neon-green/50 hover:border-neon-green',
      glowClass: 'hover:shadow-[0_0_20px_hsl(150_100%_45%_/_0.3)]',
    },
    waiting: {
      icon: User,
      color: 'primary',
      label: 'EN ATTENTE',
      borderClass: 'border-primary/50 hover:border-primary',
      glowClass: 'hover:shadow-[0_0_20px_hsl(180_100%_50%_/_0.3)]',
    },
  };

  const config = roleConfig[role];
  const Icon = config.icon;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className={`relative p-4 bg-card/50 backdrop-blur-sm border-2 rounded-lg transition-all duration-300 ${config.borderClass} ${config.glowClass}`}
    >
      {/* Status indicator */}
      <div className={`absolute top-2 right-2 w-2 h-2 rounded-full ${
        status === 'online' ? 'bg-neon-green animate-pulse' :
        status === 'eliminated' ? 'bg-neon-red' : 'bg-neon-yellow'
      }`} />
      
      <div className="flex items-center gap-4">
        {/* Avatar */}
        <div className={`relative w-12 h-12 rounded-full bg-muted flex items-center justify-center border-2 border-${config.color}/50`}>
          {avatar ? (
            <img src={avatar} alt={name} className="w-full h-full rounded-full object-cover" />
          ) : (
            <User className={`w-6 h-6 text-${config.color}`} />
          )}
        </div>
        
        {/* Info */}
        <div className="flex-1">
          <h3 className="font-display text-foreground text-sm tracking-wide">{name}</h3>
          <div className="flex items-center gap-2 mt-1">
            <Icon className={`w-3 h-3 text-${config.color}`} />
            <span className={`text-xs text-${config.color} font-mono`}>{config.label}</span>
          </div>
        </div>
        
        {/* Distance */}
        {distance !== undefined && (
          <div className="text-right">
            <div className={`text-lg font-display text-${config.color}`}>{distance}m</div>
            <div className="text-xs text-muted-foreground">DISTANCE</div>
          </div>
        )}
      </div>
      
      {/* Scanline effect */}
      <div className="absolute inset-0 scanline rounded-lg pointer-events-none" />
    </motion.div>
  );
};

export default PlayerCard;
