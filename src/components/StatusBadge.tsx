import { motion } from "framer-motion";
import { Crosshair, Eye, Shield, AlertTriangle } from "lucide-react";

interface StatusBadgeProps {
  role: 'hunter' | 'prey';
  isActive?: boolean;
}

const StatusBadge = ({ role, isActive = true }: StatusBadgeProps) => {
  const config = {
    hunter: {
      icon: Crosshair,
      label: 'CHASSEUR',
      sublabel: 'Traquez votre cible',
      colorClass: 'text-neon-red',
      bgClass: 'bg-neon-red/10',
      borderClass: 'border-neon-red',
      glowStyle: '0 0 30px hsl(0 100% 55% / 0.4)',
    },
    prey: {
      icon: Eye,
      label: 'PROIE',
      sublabel: 'Restez caché',
      colorClass: 'text-neon-green',
      bgClass: 'bg-neon-green/10',
      borderClass: 'border-neon-green',
      glowStyle: '0 0 30px hsl(150 100% 45% / 0.4)',
    },
  };

  const { icon: Icon, label, sublabel, colorClass, bgClass, borderClass, glowStyle } = config[role];

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className={`relative inline-flex items-center gap-4 px-6 py-4 rounded-lg border-2 ${bgClass} ${borderClass} backdrop-blur-sm`}
      style={{ boxShadow: isActive ? glowStyle : 'none' }}
    >
      {/* Icon container */}
      <motion.div
        animate={isActive ? { rotate: role === 'hunter' ? [0, 10, -10, 0] : [0, 5, -5, 0] } : {}}
        transition={{ duration: 2, repeat: Infinity }}
        className={`p-3 rounded-full ${bgClass} border ${borderClass}`}
      >
        <Icon className={`w-6 h-6 ${colorClass}`} />
      </motion.div>
      
      {/* Text */}
      <div>
        <div className={`font-display text-xl tracking-wider ${colorClass}`}>
          {label}
        </div>
        <div className="text-xs text-muted-foreground font-mono">
          {sublabel}
        </div>
      </div>
      
      {/* Active pulse */}
      {isActive && (
        <motion.div
          className={`absolute -top-1 -right-1 w-3 h-3 rounded-full ${role === 'hunter' ? 'bg-neon-red' : 'bg-neon-green'}`}
          animate={{ scale: [1, 1.5, 1], opacity: [1, 0.5, 1] }}
          transition={{ duration: 1.5, repeat: Infinity }}
        />
      )}
      
      {/* Scanline */}
      <div className="absolute inset-0 scanline rounded-lg pointer-events-none" />
    </motion.div>
  );
};

export default StatusBadge;
