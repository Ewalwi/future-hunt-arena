import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Crosshair, Users, Zap, MapPin, ChevronRight, Plus, LogIn, User, Copy, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import GameLobby from "@/components/GameLobby";
import LiveGame from "@/components/LiveGame";
import { useMultiplayer } from "@/hooks/useMultiplayer";
import { toast } from "sonner";

type GameState = 'menu' | 'create' | 'join' | 'lobby' | 'playing';

const Index = () => {
  const [gameState, setGameState] = useState<GameState>('menu');
  const [playerName, setPlayerName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  const multiplayer = useMultiplayer();
  const { game, players, currentPlayer, isHost, createGame, joinGame, startGame, leaveGame, loading, error } = multiplayer;

  const handleCreateGame = async () => {
    if (!playerName.trim()) {
      toast.error('Entrez votre nom de joueur');
      return;
    }
    const code = await createGame(playerName.trim());
    if (code) {
      setGameState('lobby');
      toast.success(`Partie créée ! Code: ${code}`);
    }
  };

  const handleJoinGame = async () => {
    if (!playerName.trim()) {
      toast.error('Entrez votre nom de joueur');
      return;
    }
    if (!joinCode.trim()) {
      toast.error('Entrez le code de la partie');
      return;
    }
    const success = await joinGame(joinCode.trim(), playerName.trim());
    if (success) {
      setGameState('lobby');
      toast.success('Vous avez rejoint la partie !');
    } else {
      toast.error(error || 'Partie non trouvée');
    }
  };

  const handleStartGame = async () => {
    const success = await startGame();
    if (success) {
      setGameState('playing');
    }
  };

  const handleLeaveGame = async () => {
    await leaveGame();
    setGameState('menu');
  };

  const copyCode = () => {
    if (game?.code) {
      navigator.clipboard.writeText(game.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast.success('Code copié !');
    }
  };

  // Auto transition to playing when game starts
  if (game?.status === 'playing' && gameState === 'lobby') {
    setGameState('playing');
  }

  // Map players for lobby
  const lobbyPlayers = players.map(p => ({
    id: p.id,
    name: p.player_name,
    role: p.role as 'hunter' | 'prey' | 'waiting',
    status: p.status === 'alive' ? 'online' as const : p.status === 'eliminated' ? 'eliminated' as const : 'winner' as const,
  }));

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
                onClick={() => setGameState('create')}
              >
                <Plus className="w-5 h-5 mr-2" />
                CRÉER UNE PARTIE
                <ChevronRight className="w-5 h-5 ml-auto group-hover:translate-x-1 transition-transform" />
              </Button>
              
              <Button 
                variant="cyber" 
                size="xl" 
                className="w-full group"
                onClick={() => setGameState('join')}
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
                { icon: MapPin, label: 'GPS TEMPS RÉEL', desc: 'Tracking précis' },
                { icon: Zap, label: 'PIÈGES', desc: 'Trolls & capacités' },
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
              v2.1.0 // MULTIJOUEUR ACTIVÉ
            </motion.div>
          </motion.div>
        )}

        {(gameState === 'create' || gameState === 'join') && (
          <motion.div
            key="form"
            initial={{ opacity: 0, x: 100 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -100 }}
            className="relative z-10 min-h-screen flex flex-col items-center justify-center p-6"
          >
            <div className="w-full max-w-sm space-y-6">
              <Button
                variant="ghost"
                onClick={() => setGameState('menu')}
              >
                ← RETOUR
              </Button>
              
              <div className="text-center mb-8">
                <h2 className="font-display text-3xl text-foreground tracking-wide mb-2">
                  {gameState === 'create' ? 'CRÉER' : 'REJOINDRE'}
                </h2>
                <p className="text-sm text-muted-foreground font-mono">
                  {gameState === 'create' ? 'Configurez votre partie' : 'Entrez le code de la partie'}
                </p>
              </div>
              
              <div className="space-y-4">
                <div>
                  <label className="text-xs text-muted-foreground font-mono mb-2 block">
                    VOTRE NOM
                  </label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value.toUpperCase())}
                      placeholder="SHADOW_X"
                      className="pl-10 bg-card/50 border-primary/30 focus:border-primary font-mono uppercase"
                      maxLength={20}
                    />
                  </div>
                </div>
                
                {gameState === 'join' && (
                  <div>
                    <label className="text-xs text-muted-foreground font-mono mb-2 block">
                      CODE PARTIE
                    </label>
                    <Input
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="ABC123"
                      className="bg-card/50 border-primary/30 focus:border-primary font-mono text-center text-2xl tracking-widest uppercase"
                      maxLength={6}
                    />
                  </div>
                )}
                
                <Button
                  variant="neon"
                  size="xl"
                  className="w-full"
                  onClick={gameState === 'create' ? handleCreateGame : handleJoinGame}
                  disabled={loading}
                >
                  {loading ? 'CHARGEMENT...' : gameState === 'create' ? 'CRÉER LA PARTIE' : 'REJOINDRE'}
                </Button>
              </div>
            </div>
          </motion.div>
        )}

        {gameState === 'lobby' && game && (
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
                onClick={handleLeaveGame}
              >
                ← QUITTER
              </Button>
              
              {/* Game code display */}
              <div className="text-center mb-6 p-4 bg-card/50 rounded-xl border border-primary/30">
                <div className="text-xs text-muted-foreground font-mono mb-2">CODE PARTIE</div>
                <div className="flex items-center justify-center gap-3">
                  <span className="font-display text-4xl text-primary tracking-widest neon-text">
                    {game.code}
                  </span>
                  <Button variant="ghost" size="icon" onClick={copyCode}>
                    {copied ? <Check className="w-5 h-5 text-neon-green" /> : <Copy className="w-5 h-5" />}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground font-mono mt-2">
                  Partagez ce code avec vos amis
                </p>
              </div>
              
              <GameLobby
                players={lobbyPlayers}
                gameCode={game.code}
                onStartGame={handleStartGame}
                isHost={isHost}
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
            <LiveGame onExit={handleLeaveGame} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Index;
