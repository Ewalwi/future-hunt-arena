/**
 * Team Lobby Screen
 * For Teaming Mode: Choose faction (Hunters or Prey), then select/create team
 */

import { useGameModes } from "@/contexts/GameModesContext";
import { useMultiplayerContext } from "@/contexts/MultiplayerContext";
import {
  AVAILABLE_TEAM_COLORS,
  FR_FUN_TEAM_NAMES,
  GameTeam,
} from "@/types/gameModes";
import { motion } from "framer-motion";
import { ArrowLeft, Crosshair, Eye, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Input } from "./ui/input";

interface TeamLobbyProps {
  gameCode: string;
  currentPlayerId: string;
  onTeamSelected: (team: { id: string; name: string; type: string }) => void;
  onBack: () => void;
}

type FactionStep = "faction_select" | "team_view" | "team_create";

const TeamLobby = ({
  gameCode,
  currentPlayerId,
  onTeamSelected,
  onBack,
}: TeamLobbyProps) => {
  const [step, setStep] = useState<FactionStep>("faction_select");
  const [selectedFaction, setSelectedFaction] = useState<
    "hunters" | "prey" | null
  >(null);
  const [teams, setTeams] = useState<GameTeam[]>([]);
  const [newTeamName, setNewTeamName] = useState("");
  const [selectedColor, setSelectedColor] = useState(AVAILABLE_TEAM_COLORS[0]);
  const [isLoading, setIsLoading] = useState(false);

  const {
    loadTeamsForGame,
    createTeam,
    getRandomTeamName,
    getRandomTeamColor,
  } = useGameModes();
  const { game } = useMultiplayerContext();

  // Load teams when faction is selected
  useEffect(() => {
    if (selectedFaction && game) {
      loadTeamsForGame(game.id, selectedFaction).then((loadedTeams) => {
        setTeams(loadedTeams);
      });
    }
  }, [selectedFaction, game, loadTeamsForGame]);

  const handleFactionSelect = (faction: "hunters" | "prey") => {
    setSelectedFaction(faction);
    setStep("team_view");
  };

  const handleCreateTeam = async () => {
    if (!newTeamName.trim() || !selectedFaction || !game) {
      toast.error("Veuillez entrer un nom d'équipe");
      return;
    }

    setIsLoading(true);
    try {
      const newTeam = await createTeam({
        game_id: game.id,
        team_name: newTeamName,
        team_type: selectedFaction,
        team_color: selectedColor,
        description: `Créée par joueur`,
        created_by: currentPlayerId,
      });

      if (newTeam) {
        setTeams((prev) => [...prev, newTeam]);
        onTeamSelected({
          id: newTeam.id,
          name: newTeam.team_name,
          type: selectedFaction,
        });
        toast.success(`Équipe "${newTeamName}" créée!`);
      }
    } catch (err) {
      const error = err as Error;
      toast.error(error.message || "Erreur lors de la création de l'équipe");
    } finally {
      setIsLoading(false);
    }
  };

  const handleJoinTeam = (team: GameTeam) => {
    onTeamSelected({
      id: team.id,
      name: team.team_name,
      type: team.team_type as string,
    });
    toast.success(`Vous avez rejoint l'équipe ${team.team_name}!`);
  };

  const factionConfig = {
    hunters: {
      icon: Crosshair,
      color: "text-neon-red",
      label: "ÉQUIPE CHASSEURS",
      description: "Chassez les proies et capturez-les!",
      emoji: "⚔️",
    },
    prey: {
      icon: Eye,
      color: "text-neon-green",
      label: "ÉQUIPE PROIES",
      description: "Survivez et échappez-vous!",
      emoji: "👁️",
    },
  };

  // =================== FACTION SELECT STEP ===================
  if (step === "faction_select") {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="min-h-screen cyberpunk-background p-4 flex flex-col items-center justify-center"
      >
        <div className="max-w-4xl w-full space-y-8">
          {/* Header */}
          <motion.div
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.1 }}
            className="text-center space-y-2"
          >
            <h1 className="font-display text-3xl md:text-4xl text-primary tracking-wider">
              CHOISIR VOTRE FACTION
            </h1>
            <p className="text-muted-foreground font-mono text-xs tracking-widest">
              Code Partie: {gameCode}
            </p>
            <p className="text-muted-foreground text-sm">
              Attention: une équipe ne peut contenir que des chasseurs OU des
              proies
            </p>
          </motion.div>

          {/* Faction Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {(["hunters", "prey"] as const).map((faction, index) => {
              const config = factionConfig[faction];
              const Icon = config.icon;

              return (
                <motion.div
                  key={faction}
                  initial={{ x: faction === "hunters" ? -50 : 50, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ delay: 0.2 + index * 0.1 }}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  <Card
                    className={`h-full bg-card/30 backdrop-blur-sm border-2 transition-all cursor-pointer
                      ${
                        faction === "hunters"
                          ? "hover:border-neon-red/70 hover:shadow-[0_0_20px_hsl(0_100%_55%_/_0.3)]"
                          : "hover:border-neon-green/70 hover:shadow-[0_0_20px_hsl(150_100%_45%_/_0.3)]"
                      }
                      ${faction === "hunters" ? "border-neon-red/30" : "border-neon-green/30"}
                    `}
                    onClick={() => handleFactionSelect(faction)}
                  >
                    <CardHeader className="text-center pb-6">
                      <div className="text-6xl mb-4 text-center">
                        {config.emoji}
                      </div>
                      <CardTitle
                        className={`font-display text-2xl ${config.color}`}
                      >
                        {config.label}
                      </CardTitle>
                    </CardHeader>

                    <CardContent className="space-y-4">
                      <p className="text-center text-muted-foreground">
                        {config.description}
                      </p>

                      {/* Role Info */}
                      <div className="bg-primary/10 p-4 rounded-lg border border-primary/20 space-y-2">
                        <p className="text-xs font-mono text-muted-foreground">
                          Rôle:
                        </p>
                        <p className={`font-display text-lg ${config.color}`}>
                          {faction === "hunters"
                            ? "🔫 TOUS CHASSEURS"
                            : "🏃 TOUS PROIES"}
                        </p>
                      </div>

                      {/* What you get */}
                      <div className="text-xs space-y-2">
                        <p className="font-mono text-muted-foreground">
                          Avantages:
                        </p>
                        <ul className="space-y-1 text-muted-foreground">
                          {faction === "hunters" ? (
                            <>
                              <li>✓ Voir vos coéquipiers sur le radar</li>
                              <li>✓ Score collectif de captures</li>
                              <li>✓ Vision partagée</li>
                            </>
                          ) : (
                            <>
                              <li>✓ Coopération défensive</li>
                              <li>✓ Pièges d'équipe</li>
                              <li>✓ Survie collective</li>
                            </>
                          )}
                        </ul>
                      </div>

                      <Button
                        className="w-full mt-4 bg-primary/20 hover:bg-primary/40"
                        disabled={isLoading}
                      >
                        CHOISIR CETTE FACTION
                      </Button>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>

          {/* Back Button */}
          <div className="flex justify-center">
            <Button
              variant="outline"
              className="flex items-center gap-2"
              onClick={onBack}
              disabled={isLoading}
            >
              <ArrowLeft className="w-4 h-4" />
              Retour au menu
            </Button>
          </div>
        </div>
      </motion.div>
    );
  }

  // =================== TEAM VIEW STEP ===================
  if (step === "team_view" && selectedFaction) {
    const config = factionConfig[selectedFaction];

    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="min-h-screen cyberpunk-background p-4 flex flex-col items-center justify-center"
      >
        <div className="max-w-3xl w-full space-y-6">
          {/* Header */}
          <motion.div
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="text-center space-y-2"
          >
            <h1 className="font-display text-3xl text-primary tracking-wider">
              {config.label}
            </h1>
            <p className="text-muted-foreground text-sm">
              Sélectionnez une équipe ou créez une nouvelle
            </p>
          </motion.div>

          {/* Available Teams */}
          {teams.length > 0 && (
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="space-y-3"
            >
              <p className="font-mono text-xs text-muted-foreground uppercase tracking-wider">
                Équipes disponibles ({teams.length})
              </p>
              <div className="grid gap-3">
                {teams.map((team) => (
                  <motion.div
                    key={team.id}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <Card
                      className="bg-card/30 backdrop-blur-sm border-primary/30 hover:border-primary/70 transition-all cursor-pointer"
                      onClick={() => handleJoinTeam(team)}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div
                              className="w-4 h-4 rounded-full border-2 border-white"
                              style={{ backgroundColor: team.team_color }}
                            />
                            <div>
                              <p className="font-display text-lg text-foreground">
                                {team.team_name}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {team.player_count || 0} joueur
                                {(team.player_count || 0) !== 1 ? "s" : ""}
                              </p>
                            </div>
                          </div>
                          <Button size="sm" variant="outline">
                            REJOINDRE
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}

          {/* Create New Team */}
          <motion.button
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.1 }}
            onClick={() => setStep("team_create")}
            className="w-full py-3 border-2 border-dashed border-primary/50 hover:border-primary rounded-lg flex items-center justify-center gap-2 text-primary hover:bg-primary/10 transition-all"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <Plus className="w-5 h-5" />
            <span className="font-mono font-semibold">
              CRÉER UNE NOUVELLE ÉQUIPE
            </span>
          </motion.button>

          {/* Back Button */}
          <div className="flex gap-3 justify-center pt-4">
            <Button
              variant="outline"
              onClick={() => setStep("faction_select")}
              disabled={isLoading}
              className="flex items-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              Retour
            </Button>
          </div>
        </div>
      </motion.div>
    );
  }

  // =================== TEAM CREATE STEP ===================
  if (step === "team_create" && selectedFaction) {
    const config = factionConfig[selectedFaction];
    const factionNames = FR_FUN_TEAM_NAMES[selectedFaction];

    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="min-h-screen cyberpunk-background p-4 flex flex-col items-center justify-center"
      >
        <div className="max-w-2xl w-full space-y-6">
          {/* Header */}
          <motion.div
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="text-center space-y-2"
          >
            <h1 className="font-display text-2xl text-primary tracking-wider">
              CRÉER UNE ÉQUIPE
            </h1>
            <p className="text-muted-foreground text-sm">
              Personnalisez votre équipe de{" "}
              {selectedFaction === "hunters" ? "chasseurs" : "proies"}
            </p>
          </motion.div>

          {/* Team Creation Form */}
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.1 }}
            className="space-y-6"
          >
            <Card className="bg-card/30 backdrop-blur-sm border-primary/30">
              <CardHeader>
                <CardTitle className="text-lg">Détails de l'équipe</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Team Name */}
                <div className="space-y-2">
                  <label className="text-sm font-mono uppercase tracking-wider text-muted-foreground">
                    Nom de l'équipe
                  </label>
                  <Input
                    placeholder="Ex: Faucheurs des Ombres..."
                    value={newTeamName}
                    onChange={(e) => setNewTeamName(e.target.value)}
                    className="bg-background/50 border-primary/30"
                    maxLength={50}
                  />
                  <p className="text-xs text-muted-foreground">
                    {newTeamName.length}/50 caractères
                  </p>

                  {/* Random name suggestions */}
                  <div className="pt-2 space-y-2">
                    <p className="text-xs text-muted-foreground">
                      Suggestions:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {factionNames.slice(0, 3).map((item) => (
                        <button
                          key={item.name}
                          className="text-xs px-2 py-1 bg-primary/10 border border-primary/30 rounded hover:bg-primary/20 transition-all cursor-pointer"
                          onClick={() => setNewTeamName(item.name)}
                        >
                          {item.emoji} {item.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Team Color */}
                <div className="space-y-2">
                  <label className="text-sm font-mono uppercase tracking-wider text-muted-foreground">
                    Couleur de l'équipe
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {AVAILABLE_TEAM_COLORS.map((color) => (
                      <motion.button
                        key={color}
                        className={`w-full aspect-square rounded-lg border-2 transition-all ${
                          selectedColor === color
                            ? "border-white shadow-lg scale-105"
                            : "border-primary/30 hover:border-primary/70"
                        }`}
                        style={{ backgroundColor: color }}
                        onClick={() => setSelectedColor(color)}
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.95 }}
                      />
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Preview */}
            {newTeamName && (
              <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="p-4 bg-primary/10 border border-primary/30 rounded-lg space-y-3"
              >
                <p className="text-xs font-mono text-muted-foreground">
                  Aperçu:
                </p>
                <div className="flex items-center gap-3">
                  <div
                    className="w-6 h-6 rounded-full border-2 border-white"
                    style={{ backgroundColor: selectedColor }}
                  />
                  <p className="font-display text-lg text-foreground">
                    {newTeamName}
                  </p>
                  <span className="text-xs bg-primary/20 px-2 py-1 rounded text-primary">
                    {selectedFaction === "hunters"
                      ? "⚔️ Chasseurs"
                      : "👁️ Proies"}
                  </span>
                </div>
              </motion.div>
            )}

            {/* Buttons */}
            <div className="flex gap-3 justify-center pt-4">
              <Button
                variant="outline"
                onClick={() => setStep("team_view")}
                disabled={isLoading}
              >
                Annuler
              </Button>
              <Button
                className="bg-primary/20 hover:bg-primary/40"
                onClick={handleCreateTeam}
                disabled={!newTeamName.trim() || isLoading}
              >
                {isLoading ? "Création..." : "CRÉER L'ÉQUIPE"}
              </Button>
            </div>
          </motion.div>
        </div>
      </motion.div>
    );
  }

  return null;
};

export default TeamLobby;
