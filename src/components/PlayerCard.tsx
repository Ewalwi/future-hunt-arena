import { motion } from "framer-motion";
import { Crosshair, Eye, User } from "lucide-react";

import { useClickSound } from "@/hooks/useClickSound";
import { toast } from "sonner";
import { Button } from "./ui/button";

interface PlayerCardProps {
  id?: string;
  name: string;
  avatar?: string;
  role: "hunter" | "prey" | "waiting" | "spectator";
  status: "online" | "eliminated" | "winner";
  distance?: number;
  canChangeRole?: boolean;
  onChangeRole?: (
    playerId: string | undefined,
    role: "hunter" | "prey" | "waiting" | "spectator",
  ) => Promise<boolean> | boolean;
  teamName?: string | null;
  teamColor?: string | null;
}

const PlayerCard = ({
  id,
  name,
  avatar,
  role,
  status,
  distance,
  canChangeRole = false,
  onChangeRole,
  teamName,
  teamColor,
}: PlayerCardProps) => {
  const roleConfig = {
    hunter: {
      icon: Crosshair,
      color: "neon-red",
      label: "CHASSEUR",
      borderClass: "border-neon-red/50 hover:border-neon-red",
      glowClass: "hover:shadow-[0_0_20px_hsl(0_100%_55%_/_0.3)]",
    },
    prey: {
      icon: Eye,
      color: "neon-green",
      label: "PROIE",
      borderClass: "border-neon-green/50 hover:border-neon-green",
      glowClass: "hover:shadow-[0_0_20px_hsl(150_100%_45%_/_0.3)]",
    },
    waiting: {
      icon: User,
      color: "primary",
      label: "EN ATTENTE",
      borderClass: "border-primary/50 hover:border-primary",
      glowClass: "hover:shadow-[0_0_20px_hsl(180_100%_50%_/_0.3)]",
    },
    spectator: {
      icon: User,
      color: "muted",
      label: "SPECTATEUR",
      borderClass: "border-muted/50 hover:border-muted",
      glowClass: "hover:shadow-[0_0_20px_rgba(158,158,158,0.2)]",
    },
  };

  const config = roleConfig[role];
  const Icon = config.icon;

  const { playType } = useClickSound();

  const handleChangeRole = async (
    newRole: "hunter" | "prey" | "waiting" | "spectator",
  ) => {
    if (!onChangeRole) return;
    try {
      const res = await onChangeRole(id, newRole);
      if (res) {
        toast.success("Rôle mis à jour !");
        try {
          playType("valid");
        } catch (e) {
          /* ignore */
        }
      } else toast.error("Impossible de changer le rôle");
    } catch (e) {
      toast.error("Erreur lors du changement de rôle");
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className={`relative p-4 bg-card/50 backdrop-blur-sm border-2 rounded-lg transition-all duration-300 ${config.borderClass} ${config.glowClass}`}
    >
      {/* Status indicator */}
      <div
        className={`absolute top-2 right-2 w-2 h-2 rounded-full ${
          status === "online"
            ? "bg-neon-green animate-pulse"
            : status === "eliminated"
              ? "bg-neon-red"
              : "bg-neon-yellow"
        }`}
      />

      <div className="flex items-center gap-4">
        {/* Avatar */}
        <div
          className={`relative w-12 h-12 rounded-full bg-muted flex items-center justify-center border-2 border-${config.color}/50`}
        >
          {avatar ? (
            <img
              src={avatar}
              alt={name}
              className="w-full h-full rounded-full object-cover"
            />
          ) : (
            <User className={`w-6 h-6 text-${config.color}`} />
          )}
        </div>

        {/* Info */}
        <div className="flex-1">
          <h3 className="font-display text-foreground text-sm tracking-wide">
            {name}
          </h3>
          {teamName && (
            <div className="flex items-center gap-2 mt-1">
              <div
                className="w-3 h-3 rounded-full border border-white/20"
                style={{ backgroundColor: teamColor || "#999" }}
              />
              <span className="text-xs text-muted-foreground font-mono">
                {teamName}
              </span>
            </div>
          )}
          <div className="flex items-center gap-2 mt-1">
            <Icon className={`w-3 h-3 text-${config.color}`} />
            <span className={`text-xs text-${config.color} font-mono`}>
              {config.label}
            </span>
          </div>
        </div>

        {/* Distance */}
        {distance !== undefined && (
          <div className="text-right">
            <div className={`text-lg font-display text-${config.color}`}>
              {distance}m
            </div>
            <div className="text-xs text-muted-foreground">DISTANCE</div>
          </div>
        )}
      </div>

      {/* Role change controls (only in lobby / when allowed) */}
      {canChangeRole && (
        <div className="flex gap-2 mt-3">
          <Button
            size="sm"
            variant={role === "hunter" ? "hunter" : "outline"}
            onClick={() => handleChangeRole("hunter")}
          >
            CH
          </Button>
          <Button
            size="sm"
            variant={role === "prey" ? "prey" : "outline"}
            onClick={() => handleChangeRole("prey")}
          >
            PR
          </Button>
          <Button
            size="sm"
            variant={role === "waiting" ? "neon" : "outline"}
            onClick={() => handleChangeRole("waiting")}
          >
            WT
          </Button>
        </div>
      )}

      {/* Scanline effect */}
      <div className="absolute inset-0 scanline rounded-lg pointer-events-none" />
    </motion.div>
  );
};

export default PlayerCard;
