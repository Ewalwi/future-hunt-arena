import { useFeedback } from "@/hooks/useFeedback";
import type { GameStats } from "@/hooks/useGameStats";
import { useGameBadges, RARITY_CONFIG } from "@/hooks/useGameBadges";
import { motion, AnimatePresence } from "framer-motion";
import { AlertCircle, Clock, MapPin, Skull, Zap, Shield, Trophy, Target } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "./ui/button";

interface DefeatScreenProps {
  winnerName: string;
  onBackToMenu: () => void;
  stats?: GameStats;
  playerRole?: "hunter" | "prey";
}

const DefeatScreen = ({
  winnerName,
  onBackToMenu,
  stats,
  playerRole,
}: DefeatScreenProps) => {
  const { trigger } = useFeedback();
  const [badgesVisible, setBadgesVisible] = useState(false);

  const badges = useGameBadges({
    stats: stats ?? {
      distanceTraveled: 0,
      trapsUsed: 0,
      trapsCaught: 0,
      duration: 0,
      capturesAttempted: 0,
      capturesSuccessful: 0,
      playersEliminated: 0,
    },
    playerRole,
    isWinner: false,
  });

  useEffect(() => {
    trigger("defeat", { volume: 0.6 });
    const badgeTimer = setTimeout(() => setBadgesVisible(true), 1000);
    return () => clearTimeout(badgeTimer);
  }, [trigger]);

  const formatDistance = (meters: number) => {
    if (meters > 1000) return `${(meters / 1000).toFixed(2)} km`;
    return `${Math.round(meters)} m`;
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs.toString().padStart(2, "0")}s`;
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-start bg-background/95 backdrop-blur-sm overflow-y-auto">
      {/* Scanline overlay */}
      <div className="fixed inset-0 pointer-events-none z-10 opacity-[0.03] bg-[repeating-linear-gradient(0deg,transparent,transparent_2px,rgba(255,0,0,0.5)_2px,rgba(255,0,0,0.5)_4px)]" />

      <div className="relative z-20 flex flex-col items-center w-full max-w-2xl px-4 pb-12 pt-8 sm:pt-12">
        {/* Skull */}
        <motion.div
          initial={{ scale: 0, rotate: 180 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ delay: 0.2, type: "spring", stiffness: 100, damping: 15 }}
          className="relative mb-2"
        >
          <div className="absolute inset-0 bg-red-600/40 blur-3xl rounded-full" />
          <Skull className="w-20 h-20 sm:w-28 sm:h-28 text-red-500 relative z-10 drop-shadow-[0_0_20px_rgba(239,68,68,0.8)]" />
        </motion.div>

        {/* Title */}
        <motion.div
          initial={{ y: -40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="text-center mb-6 sm:mb-8"
        >
          <h1 className="font-display text-5xl sm:text-7xl text-destructive tracking-wider mb-2"
            style={{ textShadow: "0 0 30px rgba(239,68,68,0.6)" }}
          >
            DÉFAITE
          </h1>
          <p className="font-mono text-sm sm:text-base text-muted-foreground">
            Le vainqueur est{" "}
            <span className="text-primary neon-text font-bold">{winnerName}</span>
          </p>
          <p className="font-mono text-xs text-muted-foreground/60 mt-1">
            Analysez vos données et préparez votre revanche.
          </p>
        </motion.div>

        {/* Stats Grid */}
        {stats && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 }}
            className="w-full grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 mb-8"
          >
            <StatCard icon={<Clock className="w-4 h-4 text-primary" />} label="DURÉE" value={formatTime(stats.duration)} color="primary" />
            <StatCard icon={<MapPin className="w-4 h-4 text-primary" />} label="DISTANCE" value={formatDistance(stats.distanceTraveled)} color="primary" />
            {playerRole === "prey" && (
              <>
                <StatCard icon={<Zap className="w-4 h-4 text-emerald-400" />} label="PIÈGES POSÉS" value={String(stats.trapsUsed)} color="emerald" />
                <StatCard icon={<Shield className="w-4 h-4 text-emerald-400" />} label="PIÈGES ACTIFS" value={String(stats.trapsCaught)} color="emerald" />
              </>
            )}
            {playerRole === "hunter" && (
              <>
                <StatCard icon={<AlertCircle className="w-4 h-4 text-red-400" />} label="TENTATIVES" value={String(stats.capturesAttempted)} color="red" />
                <StatCard icon={<Target className="w-4 h-4 text-yellow-400" />} label="CAPTURES" value={String(stats.capturesSuccessful)} color="yellow" />
              </>
            )}
          </motion.div>
        )}

        {/* Badges Section */}
        <AnimatePresence>
          {badgesVisible && badges.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              className="w-full mb-8"
            >
              {/* Section header */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.1 }}
                className="flex items-center gap-3 mb-4"
              >
                <div className="h-px flex-1 bg-gradient-to-r from-transparent via-cyan-400/60 to-transparent" />
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-cyan-400" />
                  <span className="font-display text-sm text-cyan-400 tracking-widest">BADGES DÉBLOQUÉS</span>
                </div>
                <div className="h-px flex-1 bg-gradient-to-r from-transparent via-cyan-400/60 to-transparent" />
              </motion.div>

              {/* Badge grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3">
                {badges.map((badge, index) => (
                  <motion.div
                    key={badge.id}
                    initial={{ opacity: 0, x: -20, scale: 0.9 }}
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    transition={{ delay: index * 0.12, type: "spring", stiffness: 200, damping: 20 }}
                  >
                    <BadgeCard badge={badge} />
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* No badges message */}
        <AnimatePresence>
          {badgesVisible && badges.length === 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="w-full mb-8 py-6 rounded-xl border border-muted/20 bg-card/30 text-center"
            >
              <p className="font-mono text-xs text-muted-foreground/60 tracking-wide">
                Aucun badge cette fois-ci.<br />
                <span className="text-primary/60">Relevez le défi à la prochaine partie.</span>
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Back button */}
        <motion.div
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.9 }}
          className="w-full sm:w-auto"
        >
          <Button
            variant="cyber"
            size="lg"
            onClick={onBackToMenu}
            className="ripple btn-glow scale-interact w-full sm:w-auto min-w-[200px]"
          >
            RETOUR AU MENU
          </Button>
        </motion.div>
      </div>
    </div>
  );
};

// ─── Sub-components ───────────────────────────────────────────────────────────

const StatCard = ({
  icon,
  label,
  value,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  color: string;
}) => (
  <motion.div
    whileHover={{ scale: 1.03 }}
    className={`bg-card/60 border border-${color}-500/30 rounded-lg p-3 sm:p-4 hover:border-${color}-500/70 transition-all duration-300`}
  >
    <div className="flex items-center gap-2 mb-1">{icon}</div>
    <div className="font-mono text-[10px] text-muted-foreground tracking-widest mb-1">{label}</div>
    <div className="font-display text-base sm:text-lg text-foreground">{value}</div>
  </motion.div>
);

const BadgeCard = ({ badge }: { badge: ReturnType<typeof import("@/hooks/useGameBadges").useGameBadges>[number] }) => {
  const rarity = RARITY_CONFIG[badge.rarity];
  return (
    <div
      className={`relative flex items-center gap-3 p-3 sm:p-4 rounded-xl bg-card/70 border ${rarity.borderClass} ${rarity.glowClass} backdrop-blur-sm overflow-hidden transition-all duration-300 hover:scale-[1.02]`}
    >
      {/* Legendary shimmer */}
      {badge.rarity === "legendary" && (
        <motion.div
          className="absolute inset-0 bg-gradient-to-r from-transparent via-yellow-400/10 to-transparent"
          animate={{ x: ["-100%", "200%"] }}
          transition={{ duration: 2.5, repeat: Infinity, ease: "linear", repeatDelay: 1 }}
        />
      )}

      {/* Icon */}
      <div className="text-2xl sm:text-3xl flex-shrink-0 relative z-10">{badge.icon}</div>

      {/* Info */}
      <div className="flex-1 min-w-0 relative z-10">
        <div className="flex items-center gap-2 mb-0.5">
          <span className="font-display text-xs sm:text-sm text-foreground tracking-wide truncate">
            {badge.name}
          </span>
          <span className={`font-mono text-[9px] sm:text-[10px] ${rarity.textClass} tracking-widest flex-shrink-0`}>
            {rarity.label}
          </span>
        </div>
        <p className="font-mono text-[10px] sm:text-xs text-muted-foreground leading-tight">
          {badge.description}
        </p>
      </div>

      {/* Corner accent */}
      <div className={`absolute top-0 right-0 w-8 h-8 rounded-bl-xl ${rarity.borderClass} border-b border-l opacity-60`} />
    </div>
  );
};

export default DefeatScreen;
