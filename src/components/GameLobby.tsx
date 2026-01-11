import { motion } from "framer-motion";
import { Play, Settings, Share2, Users } from "lucide-react";
import PlayerCard from "./PlayerCard";
import { Button } from "./ui/button";
import { useMemo } from "react"; // Import useMemo

interface Player {
  id: string;
  name: string;
  role: "hunter" | "prey" | "waiting";
  status: "online" | "eliminated" | "winner";
}

interface GameLobbyProps {
  players: Player[];
  gameCode: string;
  onStartGame: () => void;
  isHost?: boolean;
  onOpenSettings: () => void;
  currentPlayerId?: string;
  onSetRole?: (
    playerId: string,
    role: "hunter" | "prey" | "waiting"
  ) => Promise<boolean> | boolean;
}

const GameLobby = ({
  players,
  gameCode,
  onStartGame,
  isHost = false,
  onOpenSettings,
  currentPlayerId,
  onSetRole,
}: GameLobbyProps) => {
  const minPlayers = 2;
  const readyPlayers = useMemo(() => players.filter(p => p.role !== "waiting"), [players]);
  const allReady = players.length >= minPlayers && readyPlayers.length === players.length;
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
    if (!allReady) {
      const playersWaiting = players.length - readyPlayers.length;
      return `${playersWaiting} JOUEUR(S) EN ATTENTE`;
    }
    return "LANCER LA CHASSE";
  }, [players.length, minPlayers, allReady, readyPlayers.length]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="relative p-6 bg-card/30 backdrop-blur-sm border-2 border-primary/30 rounded-xl"
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="font-display text-2xl text-foreground tracking-wide">
            LOBBY
          </h2>
          <div className="flex items-center gap-2 mt-1">
            <Users className="w-4 h-4 text-primary" />
            <span className="text-sm text-muted-foreground font-mono">
              {players.length} JOUEURS CONNECTÉS
            </span>
          </div>
        </div>

        {/* Game code */}
        <div className="text-right">
          <div className="text-xs text-muted-foreground font-mono mb-1">
            CODE PARTIE
          </div>
          <div className="flex items-center gap-2">
            <span className="font-display text-2xl text-primary tracking-widest neon-text">
              {gameCode}
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={handleShare}
            >
              <Share2 className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Players list */}
      <div className="space-y-3 mb-6">
        {players.map((player, index) => (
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
              canChangeRole={isHost || player.id === currentPlayerId}
              onChangeRole={(pid, newRole) =>
                onSetRole ? onSetRole(pid ?? player.id, newRole) : false
              }
            />
          </motion.div>
        ))}

        {/* Empty slots */}
        {Array.from({ length: Math.max(0, minPlayers - players.length) }).map(
          (_, index) => (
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
          )
        )}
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
