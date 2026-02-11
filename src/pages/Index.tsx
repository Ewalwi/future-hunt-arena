import BackgroundMusic from "@/components/BackgroundMusic"; // Added import
import CalibrationCountdown from "@/components/CalibrationCountdown";
import DefeatScreen from "@/components/DefeatScreen";
import GameLobby from "@/components/GameLobby";
import GameSettingsDialog, {
  GameSettings,
} from "@/components/GameSettingsDialog";
import LiveGame from "@/components/LiveGame";
import NetworkIndicator from "@/components/NetworkIndicator";
import GameTutorial from "@/components/tutorial/GameTutorial";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import VictoryScreen from "@/components/VictoryScreen";
import { useMultiplayerContext } from "@/contexts/MultiplayerContext";
import { useClickSound } from "@/hooks/useClickSound";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  ChevronRight,
  Copy,
  LogIn,
  MapPin,
  Plus,
  User,
  Users,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

const RANDOM_PLAYER_NAMES = [
  "ShadowX", "NightVex", "PhantomRift", "VoidCipher", "DarkNova", "SilentHex", "ObscuraX", "FrostShade", "EclipseRaze", "CrypticFlux", "GhostVector", "RavenByte", "NebulaFang", "GrimPulse", "NoirSpecter", "BlackOrbit", "EchoDrift", "LunarGlitch", "ZenithPhantom", "AbyssCore", "SilentOnyx", "RiftWalker", "ShadowVire", "DarkLoom", "HexNova", "NightCipher", "SpectralX", "VoidReign", "StormShade", "CryptX", "ObsidianDrift", "MysticRift", "PhantomByte", "NullFrost", "RavenHex", "LunarVoid", "BlackSignal", "ArcaneFlux", "DarkSpectra", "GhostReaver", "EclipseHex", "ShadowPulse", "SilentRaven", "FrostPhantom", "VoidXen", "NebulaShade", "GrimNova", "OnyxCipher", "NightReign", "SpecterFlux", "AbyssX"
];

const generateRandomPlayerName = () => {
  const randomIndex = Math.floor(Math.random() * RANDOM_PLAYER_NAMES.length);
  return RANDOM_PLAYER_NAMES[randomIndex].toUpperCase();
};

type GameState =
  | "menu"
  | "create"
  | "join"
  | "lobby"
  | "calibrating"
  | "playing";

const Index = () => {
  const [gameState, setGameState] = useState<GameState>("menu");
  const [showTutorial, setShowTutorial] = useState(() => {
    // Afficher le tutoriel seulement si c'est la première fois
    const hasSeenTutorial = localStorage.getItem("hasSeenTutorial");
    return !hasSeenTutorial;
  });
  const [playerName, setPlayerName] = useState(generateRandomPlayerName());
  const [joinCode, setJoinCode] = useState("");
  const [copied, setCopied] = useState(false);
  const [audioSrc, setAudioSrc] = useState("/audio/futuristic-synthwave.mp3"); // New state for audio source

  useEffect(() => {
    if (gameState === "menu") {
      setAudioSrc("/audio/futuristic-synthwave.mp3");
    } else if (gameState === "lobby") {
      setAudioSrc("/audio/cyberpunk-futuristic.mp3");
    } else if (gameState === "calibrating") {
      setAudioSrc("");
    } else if (gameState === "playing") {
      setAudioSrc("/audio/cyberpunk-futuristic.mp3");
    }
  }, [gameState]);

  const [gameSettings, setGameSettings] = useState<GameSettings>({
    gameDuration: 30,
    hunterVisionRadius: 500,
    trapsEnabled: true,
  });
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const multiplayer = useMultiplayerContext();
  const {
    game,
    players,
    currentPlayer,
    isHost,
    createGame,
    joinGame,
    startGame,
    leaveGame,
    loading,
    error,
  } = multiplayer;

  const { playType } = useClickSound();

  const handleCreateGame = async () => {
    const nameToUse = playerName.trim() === "" ? generateRandomPlayerName() : playerName.trim();
    const code = await createGame(nameToUse);
    if (code) {
      setGameState("lobby");
      toast.success(`Partie créée ! Code: ${code}`);
      try {
        playType("valid");
      } catch (e) {
        console.error(e);
      }
    }
  };

  const handleJoinGame = async () => {
    const nameToUse = playerName.trim() === "" ? generateRandomPlayerName() : playerName.trim();
    if (!joinCode.trim()) {
      toast.error("Entrez le code de la partie");
      return;
    }
    const success = await joinGame(joinCode.trim(), nameToUse);
    if (success) {
      setGameState("lobby");
      toast.success("Vous avez rejoint la partie !");
      try {
        playType("valid");
      } catch (e) {
        console.error(e);
      }
    } else {
      toast.error(error || "Partie non trouvée");
    }
  };

  // Sync gameState with game.status for non-host players
  useEffect(() => {
    if (!game) return;

    // If we're in lobby locally but game started on server, transition to calibrating
    if (gameState === "lobby" && game.status === "playing") {
      setGameState("calibrating");
    }

    // If game finished, handle it
    if (
      game.status === "finished" &&
      (gameState === "playing" || gameState === "calibrating")
    ) {
      // The victory/defeat screen will be shown by the existing logic
    }
  }, [game, game?.status, gameState]);

  const handleStartGame = async () => {
    // Pass the settings when starting the game
    const success = await startGame(gameSettings);
    if (success) {
      setGameState("calibrating");
    }
  };

  const handleCalibrationComplete = () => {
    setGameState("playing");
  };

  const handleLeaveGame = async () => {
    await leaveGame();
    setGameState("menu");
  };

  const handleSaveSettings = () => {
    // Here, you could also update the game settings on the server via the multiplayer hook
    toast.success("Paramètres de la partie sauvegardés !");
    try {
      playType("valid");
    } catch (e) {
      /* ignore */
    }
    setIsSettingsOpen(false);
  };

  const copyCode = () => {
    if (game?.code) {
      navigator.clipboard.writeText(game.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast.success("Code copié !");
      try {
        playType("valid");
      } catch (e) {
        console.error(e);
      }
    }
  };

  // Map players for lobby
  const lobbyPlayers = players.map((p) => ({
    id: p.id,
    name: p.player_name,
    role: p.role as "hunter" | "prey" | "waiting",
    status:
      p.status === "alive"
        ? ("online" as const)
        : p.status === "eliminated"
          ? ("eliminated" as const)
          : ("winner" as const),
  }));

  const winner = useMemo(() => {
    if (game?.status !== "finished" || !game.winner_id) return null;
    return players.find((p) => p.id === game.winner_id);
  }, [game?.status, game?.winner_id, players]);

  const handleTutorialComplete = () => {
    localStorage.setItem("hasSeenTutorial", "true");
    setShowTutorial(false);
  };

  const handleTutorialSkip = () => {
    localStorage.setItem("hasSeenTutorial", "true");
    setShowTutorial(false);
  };

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* Network Indicator */}
      <NetworkIndicator position="top-right" showOnlyWhenPoor={false} />
      {/* Tutorial */}
      {showTutorial && (
        <GameTutorial
          onComplete={handleTutorialComplete}
          onSkip={handleTutorialSkip}
        />
      )}
      <BackgroundMusic src={audioSrc} />{" "}
      {/* Added BackgroundMusic with dynamic src */}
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
            scale: [1, 1.2, 1],
          }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute bottom-20 right-10 w-96 h-96 rounded-full bg-secondary/5 blur-3xl"
          animate={{
            x: [0, -30, 0],
            y: [0, -50, 0],
            scale: [1, 1.1, 1],
          }}
          transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>
      <AnimatePresence mode="wait">
        {gameState === "menu" && (
          <motion.div
            key="menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="relative z-10 min-h-screen flex flex-col items-center justify-center p-6 pb-32"
          >
            {/* Logo */}
            <motion.div
              initial={{ y: -50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              className="text-center mb-12"
            >
              <motion.img
                className="inline-flex items-center justify-center w-56 h-56 mb-4"
                animate={{ rotate: [0, 5, -5, 0] }}
                transition={{ duration: 4, repeat: Infinity }}
                src="/logo.png"
              ></motion.img>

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
              Traquez. Chassez. Survivez.
              <br />
              <span className="text-primary">
                La ville est votre terrain de jeu.
              </span>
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
                onClick={() => setGameState("create")}
              >
                <Plus className="w-5 h-5 mr-2" />
                CREER UNE PARTIE
                <ChevronRight className="w-5 h-5 ml-auto group-hover:translate-x-1 transition-transform" />
              </Button>

              <Button
                variant="cyber"
                size="xl"
                className="w-full group"
                onClick={() => setGameState("join")}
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
              className="mt-16 flex items-start justify-center w-full gap-10 sm:gap-6 text-center"
            >
              {[
                { icon: Users, label: "MULTIJOUEUR", desc: "2-8 joueurs" },
                {
                  icon: MapPin,
                  label: "GPS TEMPS RÉEL",
                  desc: "Tracking précis",
                },
                { icon: Zap, label: "PIÈGES", desc: "Trolls & capacités" },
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
                  <div className="font-display text-xs text-foreground tracking-wide">
                    {feature.label}
                  </div>
                  <div className="text-xs text-muted-foreground font-mono">
                    {feature.desc}
                  </div>
                </motion.div>
              ))}
            </motion.div>
          </motion.div>
        )}

        {(gameState === "create" || gameState === "join") && (
          <motion.div
            key="form"
            initial={{ opacity: 0, x: 100 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -100 }}
            className="relative z-10 min-h-screen flex flex-col items-center justify-center p-6"
          >
            <div className="w-full max-w-sm space-y-6">
              <Button variant="ghost" onClick={() => setGameState("menu")}>
                ← RETOUR
              </Button>

              <div className="text-center mb-8">
                <h2 className="font-display text-3xl text-foreground tracking-wide mb-2">
                  {gameState === "create" ? "CRÉER" : "REJOINDRE"}
                </h2>
                <p className="text-sm text-muted-foreground font-mono">
                  {gameState === "create"
                    ? "Configurez votre partie"
                    : "Entrez le code de la partie"}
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
                      onChange={(e) =>
                        setPlayerName(e.target.value.toUpperCase())
                      }
                      placeholder="SHADOW_X"
                      className="pl-10 bg-card/50 border-primary/30 focus:border-primary font-mono uppercase"
                      maxLength={20}
                    />
                  </div>
                </div>

                {gameState === "join" && (
                  <div>
                    <label className="text-xs text-muted-foreground font-mono mb-2 block">
                      CODE PARTIE
                    </label>
                    <Input
                      value={joinCode}
                      onChange={(e) =>
                        setJoinCode(e.target.value.toUpperCase())
                      }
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
                  onClick={
                    gameState === "create" ? handleCreateGame : handleJoinGame
                  }
                  disabled={loading}
                >
                  {loading
                    ? "CHARGEMENT..."
                    : gameState === "create"
                      ? "CRÉER LA PARTIE"
                      : "REJOINDRE"}
                </Button>
              </div>
            </div>
          </motion.div>
        )}

        {game?.status === "lobby" && (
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
                <div className="text-xs text-muted-foreground font-mono mb-2">
                  CODE PARTIE
                </div>
                <div className="flex items-center justify-center gap-3">
                  <span className="font-display text-4xl text-primary tracking-widest neon-text">
                    {game.code}
                  </span>
                  <Button variant="ghost" size="icon" onClick={copyCode}>
                    {copied ? (
                      <Check className="w-5 h-5 text-neon-green" />
                    ) : (
                      <Copy className="w-5 h-5" />
                    )}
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
                onOpenSettings={() => setIsSettingsOpen(true)}
                currentPlayerId={currentPlayer?.id}
                onSetRole={async (playerId, role) => {
                  const res = await multiplayer.setPlayerRole(playerId, role);
                  if (!res) {
                    toast.error("Changement de rôle impossible.");
                  }
                  return res;
                }}
              />
            </div>
            {isHost && (
              <GameSettingsDialog
                isOpen={isSettingsOpen}
                onClose={() => setIsSettingsOpen(false)}
                settings={gameSettings}
                onSettingsChange={setGameSettings}
                onSave={handleSaveSettings}
              />
            )}
          </motion.div>
        )}

        {game?.status === "playing" && gameState === "calibrating" && (
          <motion.div
            key="calibrating"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <CalibrationCountdown
              duration={20}
              onComplete={handleCalibrationComplete}
            />
          </motion.div>
        )}

        {game?.status === "playing" && gameState === "playing" && (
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

        {game?.status === "finished" && winner && (
          <motion.div
            key="finished"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
          >
            {winner.id === currentPlayer?.id ? (
              <VictoryScreen
                winnerName={winner.player_name}
                onBackToMenu={handleLeaveGame}
              />
            ) : (
              <DefeatScreen
                winnerName={winner.player_name}
                onBackToMenu={handleLeaveGame}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Index;
