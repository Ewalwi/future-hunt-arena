import { motion } from "framer-motion";
import { Crown } from "lucide-react";
import { Button } from "./ui/button";

interface VictoryScreenProps {
  winnerName: string;
  onBackToMenu: () => void;
}

const VictoryScreen = ({ winnerName, onBackToMenu }: VictoryScreenProps) => {
  return (
    <motion.div
      key="victory"
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.8 }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background/90 backdrop-blur-sm p-6"
    >
      <motion.div
        initial={{ y: -100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.2, type: "spring", stiffness: 100 }}
        className="text-center"
      >
        <Crown className="w-24 h-24 text-yellow-400 mx-auto animate-pulse" />
        <h1 className="font-display text-7xl text-gradient-neon mt-4">
          VICTOIRE
        </h1>
        <p className="font-mono text-xl text-muted-foreground mt-2">
          Félicitations, <span className="text-primary">{winnerName}</span>!
        </p>
        <p className="text-sm text-muted-foreground">
          Vous avez remporté la partie.
        </p>
      </motion.div>

      <motion.div
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.5 }}
        className="mt-12"
      >
        <Button variant="neon" size="xl" onClick={onBackToMenu}>
          RETOUR AU MENU
        </Button>
      </motion.div>
    </motion.div>
  );
};

export default VictoryScreen;
