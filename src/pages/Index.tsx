import BackgroundMusic from "@/components/BackgroundMusic";
import CalibrationCountdown from "@/components/CalibrationCountdown";
import CheaterDetectedScreen from "@/components/CheaterDetectedScreen";
import DefeatScreen from "@/components/DefeatScreen";
import GameLobby from "@/components/GameLobby";
import GameSettingsDialog, {
  GameSettings,
} from "@/components/GameSettingsDialog";
import LegalConsent from "@/components/LegalConsent";
import LiveGame from "@/components/LiveGame";
import NetworkIndicator from "@/components/NetworkIndicator";
import GameTutorial from "@/components/tutorial/GameTutorial";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import VictoryScreen from "@/components/VictoryScreen";
import { useMultiplayerContext } from "@/contexts/MultiplayerContext";
import { useClickSound } from "@/hooks/useClickSound";
import { useGameStats } from "@/hooks/useGameStats";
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
  "ShadowX",
  "NightVex",
  "PhantomRift",
  "VoidCipher",
  "DarkNova",
  "SilentHex",
  "ObscuraX",
  "FrostShade",
  "EclipseRaze",
  "CrypticFlux",
  "GhostVector",
  "RavenByte",
  "NebulaFang",
  "GrimPulse",
  "NoirSpecter",
  "BlackOrbit",
  "EchoDrift",
  "LunarGlitch",
  "ZenithPhantom",
  "AbyssCore",
  "SilentOnyx",
  "RiftWalker",
  "ShadowVire",
  "DarkLoom",
  "HexNova",
  "NightCipher",
  "SpectralX",
  "VoidReign",
  "StormShade",
  "CryptX",
  "ObsidianDrift",
  "MysticRift",
  "PhantomByte",
  "NullFrost",
  "RavenHex",
  "LunarVoid",
  "BlackSignal",
  "ArcaneFlux",
  "DarkSpectra",
  "GhostReaver",
  "EclipseHex",
  "ShadowPulse",
  "SilentRaven",
  "FrostPhantom",
  "VoidXen",
  "NebulaShade",
  "GrimNova",
  "OnyxCipher",
  "NightReign",
  "SpecterFlux",
  "AbyssX",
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
  // Versionner la clé du tutoriel : si la version change, les anciens joueurs
  // voient le tutoriel mis à jour une seule fois.
  const TUTORIAL_VERSION = "v2";
  const TUTORIAL_KEY = `hasSeenTutorial_${TUTORIAL_VERSION}`;
  const [showTutorial, setShowTutorial] = useState(() => {
    return !localStorage.getItem(TUTORIAL_KEY);
  });
  const [playerName, setPlayerName] = useState(generateRandomPlayerName());
  const [joinCode, setJoinCode] = useState("");
  const [copied, setCopied] = useState(false);
  const [audioSrc, setAudioSrc] = useState("/audio/futuristic-synthwave.mp3");

  useEffect(() => {
    if (gameState === "menu") {
      setAudioSrc("/audio/futuristic-synthwave.mp3");
    } else if (gameState === "lobby") {
      setAudioSrc("/audio/cyberpunk-futuristic.mp3");
    } else if (gameState === "calibrating") {
      setAudioSrc("/audio/cyberpunk-futuristic.mp3"); // même piste que le lobby, pas de coupure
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
  const gameStats = useGameStats();

  const handleCreateGame = async () => {
    const nameToUse =
      playerName.trim() === "" ? generateRandomPlayerName() : playerName.trim();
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
    const nameToUse =
      playerName.trim() === "" ? generateRandomPlayerName() : playerName.trim();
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
    role: p.role as "hunter" | "prey" | "waiting" | "spectator",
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

  // Détecter si la fin de partie est due à l'anti-cheat
  const antiCheatFinish = useMemo(() => {
    if (game?.status !== "finished") return null;
    // Chercher un event anticheat dans les events récents
    const abortEvent = multiplayer.events.find(
      (e) => e.event_type === "anticheat_abort"
    );
    const elimEvent = multiplayer.events.find(
      (e) =>
        e.event_type === "anticheat_elimination" &&
        e.player_id === currentPlayer?.id
    );
    if (abortEvent) {
      return {
        isCheater: elimEvent?.player_id === currentPlayer?.id,
        violationType: (abortEvent as { data?: { violation_type?: string } }).data?.violation_type,
        details: (abortEvent as { data?: { details?: string } }).data?.details,
      };
    }
    if (elimEvent) {
      return {
        isCheater: true,
        violationType: (elimEvent as { data?: { violation_type?: string } }).data?.violation_type,
        details: (elimEvent as { data?: { details?: string } }).data?.details,
      };
    }
    return null;
  }, [game?.status, multiplayer.events, currentPlayer?.id]);

  const handleTutorialComplete = () => {
    localStorage.setItem(TUTORIAL_KEY, "true");
    setShowTutorial(false);
  };

  const handleTutorialSkip = () => {
    localStorage.setItem(TUTORIAL_KEY, "true");
    setShowTutorial(false);
  };

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* Legal Consent 2026 */}
      <LegalConsent onAccept={() => toast.success("Consentement enregistré")} />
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
              className="text-center mb-8 sm:mb-12"
            >
              <motion.img
                className="inline-flex items-center justify-center w-32 sm:w-40 md:w-56 h-32 sm:h-40 md:h-56 mb-4"
                animate={{ rotate: [0, 5, -5, 0] }}
                transition={{ duration: 4, repeat: Infinity }}
                src="/logo.png"
              ></motion.img>

              <h1 className="font-display text-3xl sm:text-4xl md:text-5xl lg:text-7xl tracking-wider mb-2">
                <span className="text-gradient-neon">MANHUNT</span>
              </h1>
              <div className="font-mono text-xs sm:text-sm md:text-lg text-muted-foreground tracking-[0.3em] glitch">
                URBAN PURSUIT SYSTEM
              </div>
            </motion.div>

            {/* Tagline */}
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.5 }}
              className="text-center text-muted-foreground max-w-md mb-8 sm:mb-12 font-mono text-xs sm:text-sm"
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
              className="space-y-2 sm:space-y-4 w-full max-w-sm"
            >
              <Button
                variant="neon"
                size="lg"
                className="w-full group ripple btn-glow scale-interact text-sm sm:text-base"
                onClick={() => setGameState("create")}
              >
                <Plus className="w-4 h-4 sm:w-5 sm:h-5 mr-2 group-hover:rotate-180 transition-transform duration-300" />
                CREER UNE PARTIE
                <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5 ml-auto group-hover:translate-x-1 transition-transform" />
              </Button>

              <Button
                variant="cyber"
                size="lg"
                className="w-full group ripple btn-glow scale-interact text-sm sm:text-base"
                onClick={() => setGameState("join")}
              >
                <LogIn className="w-4 h-4 sm:w-5 sm:h-5 mr-2 group-hover:rotate-12 transition-transform duration-300" />
                REJOINDRE
                <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5 ml-auto group-hover:translate-x-1 transition-transform" />
              </Button>
            </motion.div>

            {/* Features */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.8 }}
              className="mt-12 sm:mt-16 flex items-start justify-center w-full gap-3 sm:gap-6 text-center flex-wrap"
            >
              {[
                {
                  icon: Users,
                  label: "MULTIJOUEUR",
                  desc: "2-8 joueurs",
                  fullDesc:
                    "Jouez avec vos amis en temps réel. Jusqu'à 8 joueurs simultanés.",
                },
                {
                  icon: MapPin,
                  label: "GPS TEMPS RÉEL",
                  desc: "Tracking précis",
                  fullDesc:
                    "Votre position est mise à jour en continu. Traquez et soyez traqué.",
                },
                {
                  icon: Zap,
                  label: "PIÈGES TACTIQUES",
                  desc: "Roublardise & stratégie",
                  fullDesc:
                    "5 pièges uniques pour contrôler le champ de bataille. Utilisez-les à bon escient.",
                },
              ].map((feature, index) => (
                <motion.div
                  key={feature.label}
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.9 + index * 0.1 }}
                  className="group hidden sm:block min-w-fit"
                >
                  <motion.div
                    whileHover={{ scale: 1.08, rotateZ: 2 }}
                    whileTap={{ scale: 0.95 }}
                    className="relative inline-block"
                  >
                    <div className="absolute inset-0 bg-gradient-to-r from-primary/0 via-primary/20 to-primary/0 rounded-lg blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                    <div className="relative inline-flex items-center justify-center w-12 h-12 sm:w-16 sm:h-16 rounded-lg bg-gradient-to-br from-card/50 to-card/30 border border-primary/30 mb-2 sm:mb-4 group-hover:border-primary/80 transition-all duration-300 glow-neon scale-interact">
                      <feature.icon className="w-5 h-5 sm:w-7 sm:h-7 text-primary group-hover:text-cyan-300 transition-colors duration-300" />
                    </div>
                  </motion.div>
                  <div className="font-display text-xs sm:text-sm font-bold text-foreground tracking-wide mb-2">
                    {feature.label}
                  </div>
                  <div className="text-xs text-muted-foreground font-mono mb-1">
                    {feature.desc}
                  </div>
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    whileHover={{ height: "auto", opacity: 1 }}
                    transition={{ duration: 0.2 }}
                    className="text-xs text-primary/80 overflow-hidden"
                  >
                    {feature.fullDesc}
                  </motion.div>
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
            className="relative z-10 w-full min-h-screen sm:flex sm:flex-col sm:items-center sm:justify-center p-3 sm:p-4 md:p-6 py-6 sm:py-8"
          >
            <div className="w-full max-w-sm sm:max-w-md">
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
            <LiveGame onExit={handleLeaveGame} gameStats={gameStats} />
          </motion.div>
        )}

        {/* ── Écran anti-triche pour le joueur responsable ── */}
        {game?.status === "finished" &&
          antiCheatFinish &&
          antiCheatFinish.isCheater &&
          currentPlayer?.role !== "spectator" && (
            <motion.div
              key="anticheat"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="relative z-50"
            >
              <CheaterDetectedScreen
                isCheater={true}
                violationType={antiCheatFinish.violationType}
                details={antiCheatFinish.details}
                onBackToMenu={handleLeaveGame}
              />
            </motion.div>
          )}

        {/* ── Écran spectateur en fin de partie ── */}
        {game?.status === "finished" &&
          currentPlayer?.role === "spectator" && (
            <motion.div
              key="spectator-finished"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background/95 backdrop-blur-sm"
            >
              <div className="fixed inset-0 pointer-events-none opacity-[0.03] bg-[repeating-linear-gradient(0deg,transparent,transparent_2px,rgba(0,255,255,0.5)_2px,rgba(0,255,255,0.5)_4px)]" />
              <div className="relative z-10 flex flex-col items-center gap-6 px-6 text-center">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 200, damping: 18, delay: 0.2 }}
                  className="text-6xl"
                >
                  👁
                </motion.div>
                <motion.h1
                  initial={{ y: -20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.4 }}
                  className="font-display text-4xl sm:text-5xl text-primary tracking-widest"
                  style={{ textShadow: "0 0 30px rgba(0,255,255,0.5)" }}
                >
                  PARTIE TERMINÉE
                </motion.h1>
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.6 }}
                  className="font-mono text-muted-foreground"
                >
                  {winner
                    ? <>Vainqueur : <span className="text-primary font-bold">{winner.player_name}</span></>
                    : "Aucun vainqueur — partie annulée."}
                </motion.p>
                <motion.div
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.9 }}
                >
                  <Button
                    variant="cyber"
                    size="lg"
                    onClick={handleLeaveGame}
                    className="ripple btn-glow"
                  >
                    RETOUR AU MENU
                  </Button>
                </motion.div>
              </div>
            </motion.div>
          )}

        {/* ── Écrans Victory / Defeat normaux (modifiable si abort par anti-cheat) ── */}
        {game?.status === "finished" &&
          winner &&
          currentPlayer?.role !== "spectator" &&
          // don't show normal screens if this player is the cheater responsible
          !(antiCheatFinish && antiCheatFinish.isCheater) && (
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
                  stats={gameStats.stats}
                  playerRole={
                    currentPlayer?.role as "hunter" | "prey" | undefined
                  }
                  antiCheatReport={
                    antiCheatFinish && !antiCheatFinish.isCheater
                      ? {
                          violationType: antiCheatFinish.violationType,
                          details: antiCheatFinish.details,
                        }
                      : undefined
                  }
                />
              ) : (
                <DefeatScreen
                  winnerName={winner.player_name}
                  onBackToMenu={handleLeaveGame}
                  stats={gameStats.stats}
                  playerRole={
                    currentPlayer?.role as "hunter" | "prey" | undefined
                  }
                />
              )}
            </motion.div>
          )}
      </AnimatePresence>
    </div>
  );
};

export default Index;
