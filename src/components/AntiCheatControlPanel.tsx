import { useState } from "react";
import { Button } from "./ui/button";
import { useMultiplayerContext } from "@/contexts/MultiplayerContext";
import { ShieldAlert, ChevronDown, ChevronUp } from "lucide-react";

/**
 * Panel visible uniquement au host pendant la partie. Permet de déclencher
 * manuellement les mêmes actions que l'anti‑cheat automatique : avertir un
 * joueur, l'éliminer ou annuler la partie.
 * Rétractable pour ne pas gêner la vue sur mobile.
 */
const AntiCheatControlPanel = () => {
  const { players, game, hostAntiCheatAction } = useMultiplayerContext();
  const [targetId, setTargetId] = useState<string | null>(null);
  const [reason, setReason] = useState<string>("");
  const [isOpen, setIsOpen] = useState(false);
  const [pending, setPending] = useState(false);

  if (!game || game.status !== "playing") return null;

  const alivePlayers = players.filter(
    (p) => p.status === "alive" && p.role !== "spectator",
  );

  const doAction = async (severity: "warning" | "elimination" | "abort") => {
    if (pending) return;
    setPending(true);
    const pid = severity === "abort" ? null : targetId;
    await hostAntiCheatAction(severity, pid, reason);
    setReason("");
    if (severity !== "abort") setTargetId(null);
    setPending(false);
  };

  return (
    <div className="fixed bottom-20 right-4 w-64 z-40">
      {/* Toggle header */}
      <button
        onClick={() => setIsOpen((o) => !o)}
        className="flex items-center justify-between w-full px-3 py-2 rounded-lg bg-background/95 border border-red-500/70 text-red-400 text-xs font-bold backdrop-blur"
      >
        <span className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4" />
          ANTI-CHEAT HOST
        </span>
        {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
      </button>

      {/* Panel body */}
      {isOpen && (
        <div className="mt-1 p-3 bg-background/95 backdrop-blur border border-red-500/50 rounded-lg space-y-2">
          <select
            className="w-full p-1 bg-card border border-border rounded text-sm"
            value={targetId || ""}
            onChange={(e) => setTargetId(e.target.value || null)}
            disabled={alivePlayers.length === 0}
          >
            <option value="">-- Choisir un joueur --</option>
            {alivePlayers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.player_name} ({p.role})
              </option>
            ))}
          </select>

          <input
            type="text"
            placeholder="Raison (optionnel)"
            className="w-full p-1 bg-card border border-border rounded text-xs"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />

          <div className="flex flex-col gap-1">
            <Button
              size="sm"
              variant="outline"
              className="border-yellow-500/50 text-yellow-400 hover:bg-yellow-500/10"
              disabled={!targetId || pending}
              onClick={() => doAction("warning")}
            >
              ⚠️ Avertir
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="border-red-500/50 text-red-400 hover:bg-red-500/10"
              disabled={!targetId || pending}
              onClick={() => doAction("elimination")}
            >
              🔒 Éliminer
            </Button>
            <Button
              size="sm"
              variant="destructive"
              disabled={pending}
              onClick={() => {
                if (window.confirm("Confirmer l'annulation de la partie ?")) {
                  doAction("abort");
                }
              }}
            >
              🚨 Annuler la partie
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AntiCheatControlPanel;
