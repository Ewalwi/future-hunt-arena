import { GameMode, GameTeam } from "@/types/gameModes";
import { motion } from "framer-motion";
import { Play, Settings, Share2, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react"; // Import useMemo, useState, useEffect
import PlayerCard from "./PlayerCard";
import { Button } from "./ui/button";

// Define LobbyStep enum
enum LobbyStep {
  ROLE_SELECTION = "ROLE_SELECTION",
  GAME_CONTEXT = "GAME_CONTEXT",
  PLAYER_INFO = "PLAYER_INFO",
  FULL_LOBBY = "FULL_LOBBY",
}

interface Player {
  id: string;
  name: string;
  role: "hunter" | "prey" | "waiting" | "spectator";
  status: "online" | "eliminated" | "winner";
  teamId?: string | null;
}

interface GameLobbyProps {
  players: Player[];
  gameCode: string;
  teams?: GameTeam[];
  onStartGame: () => void;
  isHost?: boolean;
  onOpenSettings: () => void;
  currentPlayerId?: string;
  onSetRole?: (
    playerId: string,
    role: "hunter" | "prey" | "waiting" | "spectator",
  ) => Promise<boolean> | boolean;
  gameMode?: GameMode;
}

const GameLobby = ({
  players,
  gameCode,
  teams,
  onStartGame,
  isHost = false,
  onOpenSettings,
  currentPlayerId,
  onSetRole,
  gameMode,
}: GameLobbyProps) => {
  // Determine initial step
  const initialStep = useMemo(() => {
    // Teaming : les rôles sont assignés lors du TeamLobby
    // BR : les rôles sont assignés au démarrage (aléatoire) — pas de choix en lobby
    if (gameMode === "teaming" || gameMode === "battle_royale") {
      return LobbyStep.FULL_LOBBY;
    }
    if (currentPlayerId && onSetRole) {
      const player = players.find((p) => p.id === currentPlayerId);
      if (player && player.role !== "waiting") {
        return LobbyStep.GAME_CONTEXT;
      }
      return LobbyStep.ROLE_SELECTION;
    }
    return LobbyStep.FULL_LOBBY;
  }, [currentPlayerId, players, onSetRole, gameMode]);

  const [currentStep, setCurrentStep] = useState<LobbyStep>(initialStep);

  // Group players by team for display
  const grouped = useMemo(() => {
    const map = new Map<string | null, Player[]>();
    players.forEach((p) => {
      const key = p.teamId ?? null;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(p);
    });
    return map;
  }, [players]);

  // Automatic transitions
  useEffect(() => {
    if (currentStep === LobbyStep.GAME_CONTEXT) {
      const timer = setTimeout(() => {
        setCurrentStep(LobbyStep.PLAYER_INFO);
      }, 3000); // 3 seconds for game context
      return () => clearTimeout(timer);
    }
  }, [currentStep]);

  useEffect(() => {
    if (currentStep === LobbyStep.PLAYER_INFO) {
      const timer = setTimeout(() => {
        setCurrentStep(LobbyStep.FULL_LOBBY);
      }, 2000); // 2 seconds for player info
      return () => clearTimeout(timer);
    }
  }, [currentStep]);

  // Effect to block scroll when not in FULL_LOBBY
  useEffect(() => {
    if (currentStep !== LobbyStep.FULL_LOBBY) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = ""; // Reset to default
    }

    return () => {
      document.body.style.overflow = ""; // Ensure overflow is reset on unmount
    };
  }, [currentStep]);

  const renderGameContext = () => {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="flex flex-col items-center justify-center min-h-[280px] sm:min-h-[350px] md:min-h-[400px] text-center p-3 sm:p-4"
      >
        <h3 className="font-display text-3xl text-primary mb-4 neon-text">
          PRÉPARE-TOI AU DÉFI !
        </h3>
        <p className="text-lg text-muted-foreground max-w-2xl">
          Dans "Future Hunt Arena", le chasseur doit traquer la proie dans un
          environnement urbain futuriste. Utilise ton radar, pose des pièges, et
          anticipe les mouvements de ton adversaire. La proie, quant à elle,
          doit survivre en évitant les pièges et en exploitant son environnement
          pour disparaître. Chaque partie est une course contre la montre pour
          la survie ou la capture. Que la chasse commence !
        </p>
      </motion.div>
    );
  };

  const renderPlayerInfo = () => {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="flex flex-col items-center justify-center min-h-[280px] sm:min-h-[350px] md:min-h-[400px] text-center p-3 sm:p-4"
      >
        <h3 className="font-display text-3xl text-primary mb-6 neon-text">
          JOUEURS CONNECTÉS
        </h3>
        <div className="space-y-3 w-full max-w-md">
          {players.map((player, index) => (
            <motion.div
              key={player.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1 }}
              className="flex items-center justify-between p-3 bg-card/20 border border-primary/30 rounded-lg"
            >
              <span className="font-mono text-lg text-foreground">
                {player.name}
              </span>
              <span
                className={`font-mono text-sm px-2 py-1 rounded-full ${
                  player.role === "hunter"
                    ? "bg-accent/20 text-accent"
                    : player.role === "prey"
                      ? "bg-emerald-400/20 text-emerald-400"
                      : "bg-muted/20 text-muted-foreground"
                }`}
              >
                {player.role.toUpperCase()}
              </span>
            </motion.div>
          ))}
        </div>
        <p className="text-sm text-muted-foreground mt-6">
          Préparation de la partie...
        </p>
      </motion.div>
    );
  };

  const renderRoleSelection = () => {
    if (!currentPlayerId || !onSetRole) return null; // Should not happen if initialStep is ROLE_SELECTION

    const handleRoleSelect = async (role: "hunter" | "prey" | "spectator") => {
      const success = await onSetRole(currentPlayerId, role);
      if (success) {
        setCurrentStep(LobbyStep.GAME_CONTEXT);
      } else {
        // Optionally handle error, e.g., show a toast
        console.error("Failed to set role");
      }
    };

    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="flex flex-col items-center justify-center min-h-[280px] sm:min-h-[350px] md:min-h-[400px] text-center px-2 sm:px-4 lg:px-8 py-4 sm:py-6 md:py-8"
      >
        <h3 className="font-display text-2xl sm:text-3xl text-primary mb-4 sm:mb-8 neon-text">
          CHOISIS TON RÔLE
        </h3>
        <div className="flex flex-col md:flex-row gap-2 sm:gap-3 md:gap-4 lg:gap-6 w-full max-w-full">
          {/* Hunter Card */}
          <motion.div
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="flex-1 min-w-0 p-3 sm:p-4 md:p-6 bg-card/40 border-2 border-primary/50 rounded-xl cursor-pointer overflow-hidden"
            onClick={() => handleRoleSelect("hunter")}
          >
            <h4 className="font-display text-lg sm:text-xl md:text-2xl text-accent neon-text mb-2">
              CHASSEUR
            </h4>
            <p className="text-xs sm:text-xs md:text-sm text-muted-foreground mb-4 break-words line-clamp-2">
              Traque tes adversaires et tends-leur des pièges mortels.
            </p>
            <Button variant="cyber" className="w-full">
              DEVENIR CHASSEUR
            </Button>
          </motion.div>

          {/* Prey Card */}
          <motion.div
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="flex-1 min-w-0 p-3 sm:p-4 md:p-6 bg-card/40 border-2 border-secondary/50 rounded-xl cursor-pointer overflow-hidden"
            onClick={() => handleRoleSelect("prey")}
          >
            <h4 className="font-display text-lg sm:text-xl md:text-2xl text-emerald-400 neon-text mb-2">
              PROIE
            </h4>
            <p className="text-xs sm:text-xs md:text-sm text-muted-foreground mb-4 break-words line-clamp-2">
              Échappe à tes poursuivants et survit jusqu'à la fin.
            </p>
            <Button variant="outline" className="w-full">
              DEVENIR PROIE
            </Button>
          </motion.div>
          {/* Spectator Card */}
          <motion.div
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="flex-1 min-w-0 p-3 sm:p-4 md:p-6 bg-card/30 border-2 border-white/50 rounded-xl cursor-pointer overflow-hidden"
            onClick={() => handleRoleSelect("spectator")}
          >
            <h4 className="font-display text-lg sm:text-xl md:text-2xl text-white/85 neon-text mb-2">
              SPECTATEUR
            </h4>
            <p className="text-xs sm:text-xs md:text-sm text-muted-foreground mb-4 break-words line-clamp-2">
              Regarde la partie et consulte les stats des joueurs.
            </p>
            <Button variant="outline" className="w-full">
              REGARDER
            </Button>
          </motion.div>
        </div>
      </motion.div>
    );
  };

  const minPlayers = gameMode === "teaming" ? 4 : gameMode === "battle_royale" ? 3 : 2;

  // En BR, tout le monde peut être "waiting" — les rôles sont tirés au sort
  const readyPlayers = useMemo(
    () =>
      gameMode === "battle_royale"
        ? players // tous considérés prêts en BR
        : players.filter((p) => p.role !== "waiting"),
    [players, gameMode],
  );
  const hasHunters = players.some((p) => p.role === "hunter");
  const hasPreys = players.some((p) => p.role === "prey");
  const teamModeReady = gameMode !== "teaming" || (hasHunters && hasPreys);
  const allReady =
    players.length >= minPlayers &&
    readyPlayers.length === players.length &&
    teamModeReady;
  const canStart = allReady;

  const handleShare = () => {
    const shareData = {
      title: "Rejoignez ma partie de chasse !",
      text: `Rejoignez ma partie de chasse avec le code : ${gameCode}`,
      url: window.location.href,
    };

    if (navigator.canShare(shareData)) {
      navigator.share(shareData);
    }
  };

  const buttonText = useMemo(() => {
    if (players.length < minPlayers) {
      return `${minPlayers - players.length} JOUEUR(S) REQUIS`;
    }
    if (gameMode === "teaming" && !teamModeReady) {
      return "ÉQUIPES INCOMPLÈTES";
    }
    if (!allReady) {
      const playersWaiting = players.length - readyPlayers.length;
      return `${playersWaiting} JOUEUR(S) EN ATTENTE`;
    }
    return "LANCER LA CHASSE";
  }, [players.length, minPlayers, allReady, readyPlayers.length, gameMode, teamModeReady]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="relative p-3 sm:p-4 md:p-6 bg-card/30 backdrop-blur-sm border-2 border-primary/30 rounded-xl min-h-[auto] sm:min-h-[auto] md:min-h-[500px]"
    >
      {currentStep === LobbyStep.ROLE_SELECTION && renderRoleSelection()}
      {currentStep === LobbyStep.GAME_CONTEXT && renderGameContext()}
      {currentStep === LobbyStep.PLAYER_INFO && renderPlayerInfo()}
      {currentStep === LobbyStep.FULL_LOBBY && (
        <>
          {/* Header */}
          <div className="flex flex-row items-center justify-between gap-1 sm:gap-2 md:gap-4 mb-3 sm:mb-6">
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl md:text-2xl text-foreground tracking-wide truncate">
                LOBBY
              </h2>
              <div className="flex items-center gap-1 mt-1">
                <Users className="w-3 h-3 sm:w-4 sm:h-4 text-primary flex-shrink-0" />
                <span className="text-xs text-muted-foreground font-mono truncate">
                  {players.length}J
                </span>
              </div>
            </div>

            {/* Game code */}
            <div className="text-right flex items-center gap-1 sm:gap-2 flex-shrink-0">
              <div>
                <div className="text-xs text-muted-foreground font-mono mb-0 sm:mb-1 hidden sm:block">
                  CODE
                </div>
                <span className="font-display text-base sm:text-lg md:text-2xl text-primary tracking-widest neon-text">
                  {gameCode}
                </span>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 flex-shrink-0"
                onClick={handleShare}
              >
                <Share2 className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {/* Bandeau informatif Battle Royale */}
          {gameMode === "battle_royale" && (
            <div className="mb-4 px-4 py-3 rounded-lg border border-orange-500/40 bg-orange-500/10 text-sm text-orange-300 font-mono">
              ☢️ <span className="font-bold">MODE INFECTION</span> — Un chasseur aléatoire sera désigné au démarrage. Les proies capturées deviennent chasseurs. Dernière proie survivante gagne !
            </div>
          )}

          {/* Bandeau informatif Teaming */}
          {gameMode === "teaming" && (
            <div className="mb-4 px-4 py-3 rounded-lg border border-primary/40 bg-primary/10 text-sm text-primary font-mono">
              🤝 <span className="font-bold">MODE ÉQUIPES</span> — Chasseurs vs Proies. Toutes les proies doivent être éliminées pour que les chasseurs gagnent.
            </div>
          )}

          {/* Players list */}
          <div className="space-y-3 mb-6">
            {/* Render teams as boxes */}
            {teams && teams.length > 0
              ? teams.map((team, tIndex) => {
                  const teamPlayers = grouped.get(team.id) || [];
                  return (
                    <motion.div
                      key={team.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: tIndex * 0.05 }}
                      className="p-3 bg-card/10 border border-primary/20 rounded-lg"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div
                            className="w-4 h-4 rounded-full border-2 border-white"
                            style={{ backgroundColor: team.team_color }}
                          />
                          <div>
                            <div className="font-display text-sm text-foreground">
                              {team.team_name}
                            </div>
                            <div className="text-xs text-muted-foreground font-mono">
                              {teamPlayers.length} joueur(s)
                            </div>
                          </div>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {team.team_type?.toUpperCase()}
                        </div>
                      </div>

                      <div className="grid gap-3">
                        {teamPlayers.map((player, pIndex) => (
                          <PlayerCard
                            key={player.id}
                            id={player.id}
                            name={player.name}
                            role={player.role}
                            status={player.status}
                            teamName={team.team_name}
                            teamColor={team.team_color}
                            canChangeRole={
                              !(
                                gameMode === "teaming" ||
                                gameMode === "battle_royale"
                              ) &&
                              (isHost || player.id === currentPlayerId)
                            }
                            onChangeRole={(pid, newRole) =>
                              onSetRole
                                ? onSetRole(pid ?? player.id, newRole)
                                : false
                            }
                          />
                        ))}
                      </div>
                    </motion.div>
                  );
                })
              : // Fallback: no teams defined — show players ungrouped
                players.map((player, index) => (
                  <motion.div
                    key={player.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.1 }}
                  >
                    <PlayerCard
                      id={player.id}
                      name={player.name}
                      role={player.role}
                      status={player.status}
                      canChangeRole={
                        !(
                          gameMode === "teaming" || gameMode === "battle_royale"
                        ) &&
                        (isHost || player.id === currentPlayerId)
                      }
                      onChangeRole={(pid, newRole) =>
                        onSetRole ? onSetRole(pid ?? player.id, newRole) : false
                      }
                    />
                  </motion.div>
                ))}

            {/* Players without a known team (cache not loaded yet or unassigned) */}
            {teams && teams.length > 0 && (grouped.get(null) || []).length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-3 bg-card/10 border border-orange-500/30 rounded-lg"
              >
                <div className="text-xs text-orange-300 font-mono mb-3">
                  JOUEURS SANS ÉQUIPE / ÉQUIPE NON CHARGÉE
                </div>
                <div className="grid gap-3">
                  {(grouped.get(null) || []).map((player, index) => (
                    <motion.div
                      key={player.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.05 }}
                    >
                      <PlayerCard
                        id={player.id}
                        name={player.name}
                        role={player.role}
                        status={player.status}
                        canChangeRole={
                          !(
                            gameMode === "teaming" || gameMode === "battle_royale"
                          ) &&
                          (isHost || player.id === currentPlayerId)
                        }
                        onChangeRole={(pid, newRole) =>
                          onSetRole ? onSetRole(pid ?? player.id, newRole) : false
                        }
                      />
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            )}

            {/* Empty slots */}
            {Array.from({
              length: Math.max(0, minPlayers - players.length),
            }).map((_, index) => (
              <motion.div
                key={`empty-${index}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: (players.length + index) * 0.1 }}
                className="p-4 border-2 border-dashed border-muted rounded-lg flex items-center justify-center"
              >
                <span className="text-muted-foreground font-mono text-sm">
                  EN ATTENTE D'UN JOUEUR...
                </span>
              </motion.div>
            ))}
          </div>

          {/* Actions */}
          {isHost && (
            <div className="flex gap-3">
              <Button
                variant="cyber"
                className="flex-1"
                onClick={onStartGame}
                disabled={!canStart}
              >
                <Play className="w-4 h-4" />
                {buttonText}
              </Button>
              <Button variant="outline" size="icon" onClick={onOpenSettings}>
                <Settings className="w-4 h-4" />
              </Button>
            </div>
          )}
        </>
      )}

      {/* Decorative elements */}
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-primary/50 to-transparent" />
      <div className="absolute bottom-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-secondary/50 to-transparent" />

      {/* Corner decorations */}
      <div className="absolute -top-2 -left-2 w-6 h-6 border-t-2 border-l-2 border-primary" />
      <div className="absolute -top-2 -right-2 w-6 h-6 border-t-2 border-r-2 border-primary" />
      <div className="absolute -bottom-2 -left-2 w-6 h-6 border-b-2 border-l-2 border-secondary" />
      <div className="absolute -bottom-2 -right-2 w-6 h-6 border-b-2 border-r-2 border-secondary" />
    </motion.div>
  );
};

export default GameLobby;
