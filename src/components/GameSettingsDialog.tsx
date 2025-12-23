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
import { Input } from "./ui/input";
import { Slider } from "./ui/slider";

// Define a type for the game settings
export interface GameSettings {
  gameDuration: number; // minutes
  hunterVisionRadius: number; // meters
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
