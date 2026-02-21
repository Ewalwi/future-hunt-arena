/**
 * Mode Selection Screen
 * Allows user to choose between game modes
 */

import { useGameModes } from "@/contexts/GameModesContext";
import { GAME_MODE_DESCRIPTIONS, GameMode } from "@/types/gameModes";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "./ui/card";

interface ModeSelectionProps {
  onModeSelected: (mode: GameMode) => void;
  isLoading?: boolean;
}

const ModeSelection = ({
  onModeSelected,
  isLoading = false,
}: ModeSelectionProps) => {
  const { setCurrentMode } = useGameModes();

  const handleSelectMode = (mode: GameMode) => {
    setCurrentMode(mode);
    onModeSelected(mode);
  };

  const modes: GameMode[] = ["classic", "teaming", "battle_royale"];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="min-h-screen cyberpunk-background p-4 flex flex-col items-center justify-center"
    >
      <div className="max-w-4xl w-full space-y-8">
        {/* Header */}
        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="text-center space-y-3"
        >
          <h1 className="font-display text-4xl md:text-5xl text-primary tracking-wider">
            CHOISIR LE MODE DE JEU
          </h1>
          <p className="text-muted-foreground font-mono text-sm tracking-widest">
            SÉLECTIONNEZ VOTRE EXPÉRIENCE
          </p>
        </motion.div>

        {/* Mode Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {modes.map((mode, index) => {
            const modeInfo = GAME_MODE_DESCRIPTIONS[mode];
            return (
              <motion.div
                key={mode}
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.3 + index * 0.1 }}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <Card
                  className="h-full bg-card/30 backdrop-blur-sm border-primary/30 hover:border-primary/70 hover:shadow-[0_0_20px_hsl(180_100%_50%_/_0.2)] transition-all cursor-pointer"
                  onClick={() => !isLoading && handleSelectMode(mode)}
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between mb-3">
                      <div className="text-4xl">{modeInfo.icon}</div>
                      <div className="text-xs bg-primary/20 text-primary px-2 py-1 rounded-full font-mono">
                        {modeInfo.minPlayers}+ joueurs
                      </div>
                    </div>
                    <CardTitle className="font-display text-xl text-foreground">
                      {modeInfo.title}
                    </CardTitle>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    <CardDescription className="text-muted-foreground min-h-12">
                      {modeInfo.description}
                    </CardDescription>

                    {/* Stats */}
                    <div className="space-y-2 py-3 border-t border-primary/20">
                      <div className="flex justify-between text-xs font-mono">
                        <span className="text-muted-foreground">Durée:</span>
                        <span className="text-primary">
                          {modeInfo.duration}
                        </span>
                      </div>
                    </div>

                    {/* Mode-specific notes */}
                    <div className="text-xs text-muted-foreground italic space-y-1">
                      {mode === "classic" && (
                        <>
                          <p>✓ Survie classique</p>
                          <p>✓ Intensité modérée</p>
                        </>
                      )}
                      {mode === "teaming" && (
                        <>
                          <p>✓ Coopération d'équipe</p>
                          <p>✓ Formation libre</p>
                        </>
                      )}
                      {mode === "battle_royale" && (
                        <>
                          <p>✓ Chasseur initial aléatoire</p>
                          <p>✓ Infection progressive</p>
                          <p>✓ Chacun pour soi</p>
                        </>
                      )}
                    </div>

                    {/* Select Button */}
                    <motion.button
                      className="w-full mt-4 py-2 bg-primary/20 hover:bg-primary/40 text-primary font-mono text-sm border border-primary/50 rounded-lg transition-all flex items-center justify-center gap-2 group"
                      whileHover={{ gap: 3 }}
                      disabled={isLoading}
                    >
                      CHOISIR
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </motion.button>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>

        {/* Info footer */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
          className="text-center text-xs text-muted-foreground font-mono"
        >
          Sélectionnez un mode pour créer ou rejoindre une partie
        </motion.div>
      </div>
    </motion.div>
  );
};

export default ModeSelection;
