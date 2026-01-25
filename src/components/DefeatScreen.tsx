import { motion } from "framer-motion";
import { Skull } from "lucide-react";
import { Button } from "./ui/button";
import { useFeedback } from "@/hooks/useFeedback";
import { useEffect } from "react";

interface DefeatScreenProps {
  winnerName: string;
  onBackToMenu: () => void;
}

const DefeatScreen = ({ winnerName, onBackToMenu }: DefeatScreenProps) => {
  const feedback = useFeedback();

  useEffect(() => {
    // Déclencher le feedback de défaite
    feedback.trigger('defeat', { volume: 0.6 });
  }, [feedback]);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background/90 backdrop-blur-sm p-6"
    >
      <motion.div
        initial={{ y: -100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.2, type: "spring", stiffness: 100 }}
        className="text-center"
      >
        <Skull className="w-24 h-24 text-red-500 mx-auto" />
        <h1 className="font-display text-7xl text-destructive mt-4">
          DÉFAITE
        </h1>
        <p className="font-mono text-xl text-muted-foreground mt-2">
          Le vainqueur est <span className="text-primary">{winnerName}</span>.
        </p>
        <p className="text-sm text-muted-foreground">
          Vous aurez plus de chance la prochaine fois !
        </p>
      </motion.div>

      <motion.div
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.5 }}
        className="mt-12"
      >
        <Button variant="cyber" size="xl" onClick={onBackToMenu}>
          RETOUR AU MENU
        </Button>
      </motion.div>
    </div>
  );
};

export default DefeatScreen;
