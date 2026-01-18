import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "./ui/dialog";
import { Button } from "./ui/button";
import { Label } from "./ui/label";
import { Slider } from "./ui/slider";
import { Switch } from "./ui/switch";

// Define a type for the game settings
export interface GameSettings {
  gameDuration: number; // minutes
  hunterVisionRadius: number; // meters
  trapsEnabled: boolean; // Nouvelle option : activer/désactiver les pièges
}

interface GameSettingsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  settings: GameSettings;
  onSettingsChange: (newSettings: GameSettings) => void;
  onSave: () => void;
}

const GameSettingsDialog = ({
  isOpen,
  onClose,
  settings,
  onSettingsChange,
  onSave,
}: GameSettingsDialogProps) => {
  const handleSave = () => {
    onSave();
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[425px] bg-card/80 backdrop-blur-sm border-primary/50 text-foreground">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl text-primary tracking-wider">
            PARAMÈTRES DE LA PARTIE
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Ajustez les règles de la chasse. Ces changements seront appliqués à la
            prochaine partie.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-6 py-4">
          {/* Durée de la partie */}
          <div className="space-y-3">
            <Label htmlFor="duration" className="font-mono">
              Durée de la partie (minutes)
            </Label>
            <div className="flex items-center gap-4">
              <Slider
                id="duration"
                min={5}
                max={90}
                step={5}
                value={[settings.gameDuration]}
                onValueChange={(value) =>
                  onSettingsChange({ ...settings, gameDuration: value[0] })
                }
                className="flex-1"
              />
              <span className="font-display text-lg text-primary w-12 text-center">
                {settings.gameDuration}
              </span>
            </div>
          </div>

          {/* Rayon de vision */}
          <div className="space-y-3">
            <Label htmlFor="vision" className="font-mono">
              Rayon de vision du chasseur (mètres)
            </Label>
            <div className="flex items-center gap-4">
              <Slider
                id="vision"
                min={50}
                max={1000}
                step={50}
                value={[settings.hunterVisionRadius]}
                onValueChange={(value) =>
                  onSettingsChange({ ...settings, hunterVisionRadius: value[0] })
                }
                className="flex-1"
              />
              <span className="font-display text-lg text-primary w-16 text-center">
                {settings.hunterVisionRadius}
              </span>
            </div>
          </div>

          {/* NOUVELLE OPTION : Activer/Désactiver les pièges */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="traps-enabled" className="font-mono">
                  Pièges activés
                </Label>
                <p className="text-xs text-muted-foreground">
                  {settings.trapsEnabled 
                    ? "La proie peut placer un piège durant la partie" 
                    : "Les pièges sont désactivés pour cette partie"}
                </p>
              </div>
              <Switch
                id="traps-enabled"
                checked={settings.trapsEnabled}
                onCheckedChange={(checked) =>
                  onSettingsChange({ ...settings, trapsEnabled: checked })
                }
              />
            </div>
            {settings.trapsEnabled && (
              <div className="p-3 bg-secondary/10 rounded-lg border border-secondary/30">
                <p className="text-xs text-muted-foreground">
                  💡 <strong>Limitation :</strong> Chaque joueur ne peut placer qu'un seul piège par partie.
                </p>
              </div>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Annuler
          </Button>
          <Button variant="cyber" onClick={handleSave}>
            Sauvegarder
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default GameSettingsDialog;
