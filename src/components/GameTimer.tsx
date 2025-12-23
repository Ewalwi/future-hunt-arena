import { motion } from "framer-motion";
import { useEffect, useState } from "react";

interface GameTimerProps {
  initialSeconds: number;
  isRunning?: boolean;
  onComplete?: () => void;
}

const GameTimer = ({
  initialSeconds,
  isRunning = true,
  onComplete,
}: GameTimerProps) => {
  const [seconds, setSeconds] = useState(initialSeconds);

  // Reset seconds when initialSeconds changes (e.g., new game started)
  useEffect(() => {
    setSeconds(initialSeconds);
  }, [initialSeconds]);

  useEffect(() => {
    if (!isRunning || initialSeconds <= 0) return;

    const interval = setInterval(() => {
      setSeconds((prev) => {
        if (prev <= 1) {
          onComplete?.();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isRunning, onComplete, initialSeconds]);

  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;
  const progress = initialSeconds > 0 ? (seconds / initialSeconds) * 100 : 0;
  const isLow = seconds < 60;

  return (
    <motion.div
      initial={{ scale: 0.9, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      className="relative"
    >
      {/* Background container */}
      <div
        className={`relative px-8 py-4 bg-card/50 backdrop-blur-sm border-2 rounded-lg transition-colors duration-300 ${
          isLow
            ? "border-neon-red neon-border-magenta"
            : "border-primary/50 neon-border"
        }`}
      >
        {/* Timer display */}
        <div className="text-center">
          <div className="text-xs text-muted-foreground font-mono mb-1 tracking-widest">
            TEMPS RESTANT
          </div>
          <motion.div
            className={`font-display text-5xl tracking-wider ${
              isLow ? "text-neon-red" : "text-primary"
            }`}
            animate={isLow ? { scale: [1, 1.05, 1] } : {}}
            transition={{ duration: 0.5, repeat: isLow ? Infinity : 0 }}
          >
            {String(minutes).padStart(2, "0")}:{String(secs).padStart(2, "0")}
          </motion.div>
        </div>

        {/* Progress bar */}
        <div className="mt-3 h-1 bg-muted rounded-full overflow-hidden">
          <motion.div
            className={`h-full ${isLow ? "bg-neon-red" : "bg-primary"}`}
            initial={{ width: "100%" }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.5 }}
          />
        </div>

        {/* Scanline effect */}
        <div className="absolute inset-0 scanline rounded-lg pointer-events-none" />
      </div>

      {/* Decorative corners */}
      <div className="absolute -top-1 -left-1 w-4 h-4 border-t-2 border-l-2 border-primary" />
      <div className="absolute -top-1 -right-1 w-4 h-4 border-t-2 border-r-2 border-primary" />
      <div className="absolute -bottom-1 -left-1 w-4 h-4 border-b-2 border-l-2 border-primary" />
      <div className="absolute -bottom-1 -right-1 w-4 h-4 border-b-2 border-r-2 border-primary" />
    </motion.div>
  );
};

export default GameTimer;
