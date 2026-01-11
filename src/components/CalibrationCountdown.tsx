import { motion, AnimatePresence } from "framer-motion";
import { Satellite, Navigation, MapPin, Radio, AlertCircle, CheckCircle2 } from "lucide-react";
import { useEffect, useState, useRef } from "react";
import { useGeolocation } from "@/hooks/useGeolocation";

interface CalibrationCountdownProps {
  duration?: number; // Duration in seconds, default 20
  onComplete: () => void;
}

const CalibrationCountdown = ({ 
  duration = 20, 
  onComplete 
}: CalibrationCountdownProps) => {
  const [timeLeft, setTimeLeft] = useState(duration);
  const [progress, setProgress] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [gpsStatus, setGpsStatus] = useState<'requesting' | 'calibrating' | 'ready'>('requesting');
  const [accuracyReadings, setAccuracyReadings] = useState<number[]>([]);
  const geo = useGeolocation(true, false); // Enable high accuracy

  // Request GPS permission on mount
  useEffect(() => {
    const initGPS = async () => {
      console.log('🛰️ Requesting GPS permission for calibration...');
      const permission = await geo.requestPermission();
      
      if (permission === 'granted') {
        console.log('✅ GPS permission granted, starting calibration');
        setGpsStatus('calibrating');
      } else {
        console.error('❌ GPS permission denied');
        setGpsStatus('calibrating'); // Continue anyway, will be handled later
      }
    };

    initGPS();
  }, []);

  // Monitor GPS accuracy
  useEffect(() => {
    if (geo.accuracy !== null && gpsStatus === 'calibrating') {
      setAccuracyReadings(prev => [...prev, geo.accuracy!].slice(-10)); // Keep last 10 readings
      
      // Check if GPS is stable (accuracy < 20m and consistent)
      if (accuracyReadings.length >= 5) {
        const avgAccuracy = accuracyReadings.reduce((a, b) => a + b, 0) / accuracyReadings.length;
        const isStable = avgAccuracy < 20 && Math.max(...accuracyReadings) - Math.min(...accuracyReadings) < 10;
        
        if (isStable && gpsStatus !== 'ready') {
          console.log('✅ GPS calibrated! Average accuracy:', avgAccuracy.toFixed(1) + 'm');
          setGpsStatus('ready');
        }
      }
    }
  }, [geo.accuracy, gpsStatus, accuracyReadings]);

  // Use a ref to store the onComplete callback to prevent unnecessary re-runs of the effect
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    // Create and play audio
    const audio = new Audio("/audio/cyberpunk-futuristic.mp3");
    audio.loop = true;
    audio.volume = 0.6;

    const playPromise = audio.play();
    if (playPromise !== undefined) {
      playPromise.catch(error => {
        console.log("Audio autoplay prevented:", error);
      });
    }

    audioRef.current = audio;

    // Cleanup
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    // If the duration is 0 or less, immediately complete.
    if (duration <= 0) {
      setTimeLeft(0);
      setProgress(100);
      onCompleteRef.current();
      return;
    }

    // Set up the interval for the countdown
    const interval = setInterval(() => {
      setTimeLeft(prev => {
        // If 1 second or less remains, clear the interval, complete, and return 0.
        if (prev <= 1) {
          clearInterval(interval);
          onCompleteRef.current(); // Use the ref to call the latest onComplete
          return 0;
        }
        return prev - 1;
      });

      // Update progress. Math.min ensures it doesn't exceed 100%.
      // We use `timeLeft` directly from the state for progress calculation
      // which will be based on the current `duration` passed.
      setProgress(prevProgress => Math.min(prevProgress + (100 / duration), 100));
    }, 1000);

    // Cleanup function to clear the interval when the component unmounts
    // or when dependencies (duration) change.
    return () => clearInterval(interval);
  }, [duration]); // Only duration is a dependency, onComplete is accessed via ref.


  const getCalibrationMessage = () => {
    if (gpsStatus === 'requesting') return "DEMANDE D'ACCÈS GPS";
    if (gpsStatus === 'calibrating') {
      if (!geo.latitude) return "RECHERCHE DE SIGNAL";
      if (geo.accuracy && geo.accuracy > 50) return "AMÉLIORATION PRÉCISION";
      if (geo.accuracy && geo.accuracy > 20) return "CALIBRATION EN COURS";
      return "STABILISATION";
    }
    return "GPS CALIBRÉ";
  };

  const getSubMessage = () => {
    if (gpsStatus === 'requesting') return "Autorisation requise...";
    if (gpsStatus === 'calibrating') {
      if (!geo.latitude) return "Connexion aux satellites GPS";
      if (geo.accuracy) {
        return `Précision: ${geo.accuracy.toFixed(0)}m`;
      }
      return "Optimisation en cours...";
    }
    return "Prêt à commencer !";
  };

  const getGPSStatusIcon = () => {
    if (gpsStatus === 'requesting') return <AlertCircle className="w-6 h-6 text-yellow-500" />;
    if (gpsStatus === 'ready') return <CheckCircle2 className="w-6 h-6 text-neon-green" />;
    return null;
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 bg-background/95 backdrop-blur-xl flex items-center justify-center"
      >
        {/* Animated background grid */}
        <div className="absolute inset-0 cyber-grid opacity-30" />
        
        {/* Animated circles */}
        <motion.div
          className="absolute inset-0 flex items-center justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          {[1, 2, 3, 4].map((i) => (
            <motion.div
              key={i}
              className="absolute rounded-full border-2 border-primary/30"
              style={{
                width: `${i * 150}px`,
                height: `${i * 150}px`,
              }}
              animate={{
                scale: [1, 1.1, 1],
                opacity: [0.3, 0.6, 0.3],
              }}
              transition={{
                duration: 3,
                repeat: Infinity,
                delay: i * 0.3,
                ease: "easeInOut",
              }}
            />
          ))}
        </motion.div>

        {/* Content */}
        <div className="relative z-10 flex flex-col items-center gap-8 px-6 max-w-md">
          {/* Satellite Icon Animation */}
          <motion.div
            animate={{
              y: [0, -10, 0],
              rotate: [0, 5, -5, 0],
            }}
            transition={{
              duration: 3,
              repeat: Infinity,
              ease: "easeInOut",
            }}
            className="relative"
          >
            <div className="absolute inset-0 blur-2xl bg-primary/30 rounded-full" />
            <Satellite className="w-24 h-24 text-primary relative z-10" />
            
            {/* Orbiting icons */}
            {[Navigation, MapPin, Radio].map((Icon, index) => (
              <motion.div
                key={index}
                className="absolute"
                style={{
                  top: "50%",
                  left: "50%",
                }}
                animate={{
                  rotate: [0, 360],
                  x: Math.cos((index * 120 * Math.PI) / 180) * 60,
                  y: Math.sin((index * 120 * Math.PI) / 180) * 60,
                }}
                transition={{
                  rotate: {
                    duration: 8,
                    repeat: Infinity,
                    ease: "linear",
                  },
                  x: {
                    duration: 8,
                    repeat: Infinity,
                    ease: "linear",
                  },
                  y: {
                    duration: 8,
                    repeat: Infinity,
                    ease: "linear",
                  },
                }}
              >
                <Icon className="w-6 h-6 text-primary/60" />
              </motion.div>
            ))}
          </motion.div>

          {/* Timer */}
          <motion.div
            key={timeLeft}
            initial={{ scale: 1.2, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="relative"
          >
            {/* Glow effect */}
            <div className="absolute inset-0 blur-3xl bg-primary/40 rounded-full scale-150" />
            
            <div className="relative font-display text-8xl text-primary neon-text">
              {Math.floor(timeLeft)}
            </div>
          </motion.div>

          {/* Progress Bar */}
          <div className="w-full max-w-xs">
            <div className="h-2 bg-card/50 rounded-full overflow-hidden border border-primary/30">
              <motion.div
                className="h-full bg-gradient-to-r from-primary via-primary/80 to-primary rounded-full"
                initial={{ width: 0 }}
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.5 }}
              />
            </div>
          </div>

          {/* Messages */}
          <div className="text-center space-y-2">
            {/* GPS Status Icon */}
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="flex justify-center mb-2"
            >
              {getGPSStatusIcon()}
            </motion.div>
            
            <motion.h2
              key={getCalibrationMessage()}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="font-display text-2xl text-foreground tracking-wider"
            >
              {getCalibrationMessage()}
            </motion.h2>
            
            <motion.p
              key={getSubMessage()}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-sm text-muted-foreground font-mono"
            >
              {getSubMessage()}
            </motion.p>

            {/* GPS Info */}
            {geo.latitude && geo.longitude && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 p-3 bg-card/50 rounded-lg border border-primary/30"
              >
                <div className="text-xs font-mono space-y-1">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Position:</span>
                    <span className="text-primary">
                      {geo.latitude.toFixed(6)}, {geo.longitude.toFixed(6)}
                    </span>
                  </div>
                  {geo.accuracy && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Précision:</span>
                      <span className={geo.accuracy < 20 ? "text-neon-green" : "text-yellow-500"}>
                        ±{geo.accuracy.toFixed(1)}m
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Statut:</span>
                    <span className={gpsStatus === 'ready' ? "text-neon-green" : "text-yellow-500"}>
                      {gpsStatus === 'ready' ? 'Calibré' : 'Calibration...'}
                    </span>
                  </div>
                </div>
              </motion.div>
            )}
          </div>

          {/* Scanning effect */}
          <div className="relative w-full max-w-xs h-1 overflow-hidden rounded-full bg-card/30">
            <motion.div
              className="absolute h-full w-20 bg-gradient-to-r from-transparent via-primary to-transparent"
              animate={{
                x: ["-100%", "400%"],
              }}
              transition={{
                duration: 2,
                repeat: Infinity,
                ease: "linear",
              }}
            />
          </div>

          {/* Signal bars - reflect GPS accuracy */}
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map((bar) => {
              // Determine if bar should be lit based on GPS accuracy
              let isLit = false;
              if (gpsStatus === 'requesting') {
                isLit = bar === 1; // Only first bar while requesting
              } else if (gpsStatus === 'calibrating') {
                if (!geo.accuracy) {
                  isLit = bar <= 2; // Two bars while acquiring signal
                } else if (geo.accuracy > 50) {
                  isLit = bar <= 2; // Poor accuracy
                } else if (geo.accuracy > 20) {
                  isLit = bar <= 3; // Medium accuracy
                } else {
                  isLit = bar <= 4; // Good accuracy
                }
              } else if (gpsStatus === 'ready') {
                isLit = true; // All bars lit when ready
              }

              return (
                <motion.div
                  key={bar}
                  className="w-3 rounded-full bg-primary"
                  style={{ height: `${bar * 8}px` }}
                  animate={{
                    opacity: isLit ? 1 : 0.3,
                  }}
                  transition={{ duration: 0.3 }}
                />
              );
            })}
          </div>

          {/* Bottom text */}
          <motion.div className="text-center space-y-1">
            <motion.p
              animate={{ opacity: [0.5, 1, 0.5] }}
              transition={{ duration: 2, repeat: Infinity }}
              className="text-xs text-muted-foreground font-mono"
            >
              {gpsStatus === 'requesting' && "VEUILLEZ AUTORISER L'ACCÈS GPS"}
              {gpsStatus === 'calibrating' && "NE BOUGEZ PAS PENDANT LA CALIBRATION"}
              {gpsStatus === 'ready' && "GPS CALIBRÉ - PRÊT À COMMENCER"}
            </motion.p>
            
            {geo.error && (
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-xs text-destructive font-mono flex items-center justify-center gap-2"
              >
                <AlertCircle className="w-3 h-3" />
                {geo.error}
              </motion.p>
            )}
          </motion.div>
        </div>

        {/* Corner decorations */}
        <div className="absolute top-4 left-4 w-12 h-12 border-l-2 border-t-2 border-primary/50 rounded-tl-lg" />
        <div className="absolute top-4 right-4 w-12 h-12 border-r-2 border-t-2 border-primary/50 rounded-tr-lg" />
        <div className="absolute bottom-4 left-4 w-12 h-12 border-l-2 border-b-2 border-primary/50 rounded-bl-lg" />
        <div className="absolute bottom-4 right-4 w-12 h-12 border-r-2 border-b-2 border-primary/50 rounded-br-lg" />
      </motion.div>
    </AnimatePresence>
  );
};

export default CalibrationCountdown;
