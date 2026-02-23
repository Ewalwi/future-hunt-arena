import { useState } from "react";
import { Button } from "./ui/button";
import { useMultiplayerContext } from "@/contexts/MultiplayerContext";

/**
 * Panel visible uniquement au host pendant la partie. Permet de déclencher
 * manuellement les mêmes actions que l'anti‑cheat automatique : avertir un
 * joueur, l'éliminer ou annuler la partie.
 */
const AntiCheatControlPanel = () => {
  const { players, game, hostAntiCheatAction } = useMultiplayerContext();
  const [targetId, setTargetId] = useState<string | null>(null);
  const [reason, setReason] = useState<string>("");

  if (!game || game.status !== "playing") return null; // only during active game

  const alivePlayers = players.filter((p) => p.status === "alive");

  const doAction = async (
    severity: "warning" | "elimination" | "abort"
  ) => {
    // when aborting we ignore the targetId
    const pid = severity === "abort" ? null : targetId;
    await hostAntiCheatAction(severity, pid, reason);
  };

  return (
    <div className="fixed bottom-4 right-4 w-64 p-3 bg-background/90 backdrop-blur rounded-lg z-50 border border-red-500">
      <h4 className="font-bold text-sm text-red-500 mb-2">Anti-cheat (host)</h4>

      <div className="space-y-2">
        <select
          className="w-full p-1 bg-card border rounded"
          value={targetId || ""}
          onChange={(e) => setTargetId(e.target.value || null)}
          disabled={alivePlayers.length === 0}
        >
          <option value="">-- Choisir un joueur --</option>
          {alivePlayers.map((p) => (
            <option key={p.id} value={p.id}>
              {p.player_name} {p.role ? `(${p.role})` : ""}
            </option>
          ))}
        </select>

        <input
          type="text"
          placeholder="Raison (optionnel)"
          className="w-full p-1 bg-card border rounded text-xs"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />

        <div className="flex flex-col gap-1">
          <Button
            size="sm"
            variant="destructive"
            disabled={!targetId}
            onClick={() => doAction("warning")}
          >
            ⚠️ Avertir
          </Button>
          <Button
            size="sm"
            variant="destructive"
            disabled={!targetId}
            onClick={() => doAction("elimination")}
          >
            🔒 Éliminer
          </Button>
          <Button
            size="sm"
            variant="destructive"
            onClick={() => doAction("abort")}
          >
            🚨 Annuler la partie
          </Button>
        </div>
      </div>
    </div>
  );
};

export default AntiCheatControlPanel;
