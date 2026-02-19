import { createParticleEffect, useFeedback } from "@/hooks/useFeedback";
import type { GameStats } from "@/hooks/useGameStats";
import { motion } from "framer-motion";
import { Clock, Crown, MapPin, Target, Zap } from "lucide-react";
import { useEffect } from "react";
import { Button } from "./ui/button";

interface VictoryScreenProps {
  winnerLabel: string;
  winnerColor?: string | null;
  onBackToMenu: () => void;
  onReplay?: () => void;
  stats?: GameStats;
  playerRole?: "hunter" | "prey";
}

const VictoryScreen = ({
  winnerLabel,
  winnerColor,
  onBackToMenu,
  onReplay,
  stats,
  playerRole,
}: VictoryScreenProps) => {
  const feedback = useFeedback();

  useEffect(() => {
    // Déclencher le feedback de victoire
    feedback.trigger("victory", { volume: 0.7 });

    // Effet de particules au centre
    setTimeout(() => {
      createParticleEffect({
        x: window.innerWidth / 2,
        y: window.innerHeight / 2,
        color: "#ffd700",
        count: 50,
      });
    }, 300);
  }, [feedback]);

  const formatDistance = (meters: number) => {
    if (meters > 1000) {
      return `${(meters / 1000).toFixed(2)} km`;
    }
    return `${Math.round(meters)} m`;
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs.toString().padStart(2, "0")}s`;
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background/90 backdrop-blur-sm p-4 sm:p-6 overflow-y-auto">
      {/* Crown with glow */}
      <motion.div
        initial={{ scale: 0, rotate: -180 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ delay: 0.2, type: "spring", stiffness: 100, damping: 15 }}
        className="relative"
      >
        <div className="absolute inset-0 bg-yellow-400/30 blur-2xl rounded-full hidden sm:block" />
        <Crown className="w-16 h-16 sm:w-24 sm:h-24 text-yellow-400 relative z-10 drop-shadow-lg" />
      </motion.div>

      {/* Title */}
      <motion.div
        initial={{ y: -50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.4 }}
        className="text-center mt-4 sm:mt-6"
      >
        <h1 className="font-display text-4xl sm:text-5xl md:text-7xl text-gradient-neon">
          VICTOIRE
        </h1>
        <p className="font-mono text-xs sm:text-sm md:text-lg text-muted-foreground mt-2">
          {winnerColor ? (
            <>
              L'équipe{" "}
              <span className="text-primary neon-text">{winnerLabel}</span> a
              remporté la partie !
            </>
          ) : (
            <>
              <span className="text-primary neon-text">{winnerLabel}</span> a
              remporté la partie !
            </>
          )}
        </p>
      </motion.div>

      {/* Stats Grid */}
      {stats && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="mt-6 sm:mt-8 grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-4 w-full max-w-2xl"
        >
          {/* Duration */}
          <motion.div
            whileHover={{ scale: 1.02 }}
            className="bg-card/50 border border-primary/30 rounded p-2 sm:p-4 glow-neon group hover:border-primary/80 transition-all"
          >
            <Clock className="w-4 h-4 sm:w-5 sm:h-5 text-primary mb-1 group-hover:text-cyan-300 transition-colors" />
            <div className="font-mono text-xs text-muted-foreground mb-1">
              DURÉE
            </div>
            <div className="font-display text-sm sm:text-lg text-foreground">
              {formatTime(stats.duration)}
            </div>
          </motion.div>

          {/* Distance */}
          <motion.div
            whileHover={{ scale: 1.02 }}
            className="bg-card/50 border border-primary/30 rounded p-2 sm:p-4 glow-neon group hover:border-primary/80 transition-all"
          >
            <MapPin className="w-4 h-4 sm:w-5 sm:h-5 text-primary mb-1 group-hover:text-cyan-300 transition-colors" />
            <div className="font-mono text-xs text-muted-foreground mb-1">
              DISTANCE
            </div>
            <div className="font-display text-sm sm:text-lg text-foreground">
              {formatDistance(stats.distanceTraveled)}
            </div>
          </motion.div>

          {/* Traps Used / Captures */}
          {playerRole === "prey" && (
            <motion.div
              whileHover={{ scale: 1.02 }}
              className="bg-card/50 border border-emerald-400/30 rounded p-2 sm:p-4 glow-neon group hover:border-emerald-400/80 transition-all"
            >
              <Zap className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-400 mb-1 group-hover:text-emerald-300 transition-colors" />
              <div className="font-mono text-xs text-muted-foreground mb-1">
                PIÈGES
              </div>
              <div className="font-display text-sm sm:text-lg text-foreground">
                {stats.trapsUsed}
              </div>
            </motion.div>
          )}

          {playerRole === "hunter" && (
            <>
              <motion.div
                whileHover={{ scale: 1.02 }}
                className="bg-card/50 border border-accent/30 rounded p-2 sm:p-4 glow-neon group hover:border-accent/80 transition-all"
              >
                <Target className="w-4 h-4 sm:w-5 sm:h-5 text-accent mb-1 group-hover:text-red-300 transition-colors" />
                <div className="font-mono text-xs text-muted-foreground mb-1">
                  CAPTURES
                </div>
                <div className="font-display text-sm sm:text-lg text-foreground">
                  {stats.capturesSuccessful}
                </div>
              </motion.div>

              <motion.div
                whileHover={{ scale: 1.02 }}
                className="bg-card/50 border border-yellow-400/30 rounded p-2 sm:p-4 glow-neon group hover:border-yellow-400/80 transition-all"
              >
                <Zap className="w-4 h-4 sm:w-5 sm:h-5 text-yellow-400 mb-1 group-hover:text-yellow-300 transition-colors" />
                <div className="font-mono text-xs text-muted-foreground mb-1">
                  ÉLIMINATIONS
                </div>
                <div className="font-display text-lg text-foreground">
                  {stats.playersEliminated}
                </div>
              </motion.div>
            </>
          )}
        </motion.div>
      )}

      {/* Buttons */}
      <motion.div
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.8 }}
        className="mt-8 sm:mt-12 flex flex-col sm:flex-row gap-2 sm:gap-4 w-full sm:w-auto px-4 sm:px-0"
      >
        <Button
          variant="neon"
          size="lg"
          onClick={onBackToMenu}
          className="ripple btn-glow scale-interact text-sm sm:text-base w-full sm:w-auto"
        >
          RETOUR AU MENU
        </Button>
        <Button
          variant="cyber"
          size="lg"
          onClick={onReplay}
          className="ripple btn-glow scale-interact text-sm sm:text-base w-full sm:w-auto"
        >
          🔄 REJOUER
        </Button>
      </motion.div>
    </div>
  );
};

export default VictoryScreen;
