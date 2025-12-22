import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Crosshair, Users, Zap, MapPin, ChevronRight, Plus, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import GameLobby from "@/components/GameLobby";
import GameDashboard from "@/components/GameDashboard";

type GameState = 'menu' | 'lobby' | 'playing';

const Index = () => {
  const [gameState, setGameState] = useState<GameState>('menu');
  const [playerRole, setPlayerRole] = useState<'hunter' | 'prey'>('hunter');

  const mockPlayers = [
    { id: '1', name: 'SHADOW_X', role: 'waiting' as const, status: 'online' as const },
    { id: '2', name: 'CYBER_GHOST', role: 'waiting' as const, status: 'online' as const },
    { id: '3', name: 'NEON_HUNTER', role: 'waiting' as const, status: 'online' as const },
  ];

  const handleStartGame = () => {
    setPlayerRole(Math.random() > 0.5 ? 'hunter' : 'prey');
    setGameState('playing');
  };

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* Background effects */}
      <div className="fixed inset-0 cyber-grid" />
      <div className="fixed inset-0 bg-gradient-to-b from-background via-background/95 to-background" />
      
      {/* Animated background elements */}
      <div className="fixed inset-0 pointer-events-none">
        <motion.div
          className="absolute top-20 left-10 w-64 h-64 rounded-full bg-primary/5 blur-3xl"
          animate={{ 
            x: [0, 50, 0], 
            y: [0, 30, 0],
            scale: [1, 1.2, 1] 
          }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute bottom-20 right-10 w-96 h-96 rounded-full bg-secondary/5 blur-3xl"
          animate={{ 
            x: [0, -30, 0], 
            y: [0, -50, 0],
            scale: [1, 1.1, 1] 
          }}
          transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>

      <AnimatePresence mode="wait">
        {gameState === 'menu' && (
          <motion.div
            key="menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="relative z-10 min-h-screen flex flex-col items-center justify-center p-6"
          >
            {/* Logo */}
            <motion.div
              initial={{ y: -50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              className="text-center mb-12"
            >
              <motion.div 
                className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-primary/10 border-2 border-primary mb-6 neon-border"
                animate={{ rotate: [0, 5, -5, 0] }}
                transition={{ duration: 4, repeat: Infinity }}
              >
                <Crosshair className="w-12 h-12 text-primary" />
              </motion.div>
              
              <h1 className="font-display text-5xl md:text-7xl tracking-wider mb-2">
                <span className="text-gradient-neon">MANHUNT</span>
              </h1>
              <div className="font-mono text-lg text-muted-foreground tracking-[0.3em] glitch">
                URBAN PURSUIT SYSTEM
              </div>
            </motion.div>

            {/* Tagline */}
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.5 }}
              className="text-center text-muted-foreground max-w-md mb-12 font-mono"
            >
              Traquez. Chassez. Survivez.<br/>
              <span className="text-primary">La ville est votre terrain de jeu.</span>
            </motion.p>

            {/* Menu buttons */}
            <motion.div
              initial={{ y: 50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.3, duration: 0.6 }}
              className="space-y-4 w-full max-w-sm"
            >
              <Button 
                variant="neon" 
                size="xl" 
                className="w-full group"
                onClick={() => setGameState('lobby')}
              >
                <Plus className="w-5 h-5 mr-2" />
                CRÉER UNE PARTIE
                <ChevronRight className="w-5 h-5 ml-auto group-hover:translate-x-1 transition-transform" />
              </Button>
              
              <Button 
                variant="cyber" 
                size="xl" 
                className="w-full group"
                onClick={() => setGameState('lobby')}
              >
                <LogIn className="w-5 h-5 mr-2" />
                REJOINDRE
                <ChevronRight className="w-5 h-5 ml-auto group-hover:translate-x-1 transition-transform" />
              </Button>
            </motion.div>

            {/* Features */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.8 }}
              className="mt-16 grid grid-cols-3 gap-6 text-center"
            >
              {[
                { icon: Users, label: 'MULTIJOUEUR', desc: '2-8 joueurs' },
                { icon: MapPin, label: 'GPS EN TEMPS RÉEL', desc: 'Tracking précis' },
                { icon: Zap, label: 'CAPACITÉS', desc: 'Pouvoirs uniques' },
              ].map((feature, index) => (
                <motion.div
                  key={feature.label}
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.9 + index * 0.1 }}
                  className="group"
                >
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-lg bg-muted/50 border border-primary/30 mb-2 group-hover:border-primary transition-colors">
                    <feature.icon className="w-5 h-5 text-primary" />
                  </div>
                  <div className="font-display text-xs text-foreground tracking-wide">{feature.label}</div>
                  <div className="text-xs text-muted-foreground font-mono">{feature.desc}</div>
                </motion.div>
              ))}
            </motion.div>

            {/* Version */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1.2 }}
              className="absolute bottom-6 left-1/2 -translate-x-1/2 font-mono text-xs text-muted-foreground"
            >
              v2.0.47 // SYSTÈME OPÉRATIONNEL
            </motion.div>
          </motion.div>
        )}

        {gameState === 'lobby' && (
          <motion.div
            key="lobby"
            initial={{ opacity: 0, x: 100 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -100 }}
            className="relative z-10 min-h-screen flex flex-col items-center justify-center p-6"
          >
            <div className="w-full max-w-md">
              <Button
                variant="ghost"
                className="mb-6"
                onClick={() => setGameState('menu')}
              >
                ← RETOUR
              </Button>
              
              <GameLobby
                players={mockPlayers}
                gameCode="XK7-P9M"
                onStartGame={handleStartGame}
                isHost
              />
            </div>
          </motion.div>
        )}

        {gameState === 'playing' && (
          <motion.div
            key="playing"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="relative z-10"
          >
            <GameDashboard
              role={playerRole}
              target={{
                name: playerRole === 'hunter' ? 'CYBER_GHOST' : 'SHADOW_X',
                distance: 234,
                direction: 45,
              }}
              timeRemaining={1800}
              onUseAbility={() => console.log('Ability used')}
            />
            
            {/* Back button for demo */}
            <div className="fixed top-4 left-4 z-50">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setGameState('menu')}
              >
                ← QUITTER
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Index;
