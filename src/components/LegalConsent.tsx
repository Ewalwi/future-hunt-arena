import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ShieldCheck, Info, X } from "lucide-react";
import { Button } from "./ui/button";
import { Checkbox } from "./ui/checkbox";

interface LegalConsentProps {
  onAccept: () => void;
}

const LegalConsent = ({ onAccept }: LegalConsentProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [consentGPS, setConsentGPS] = useState(false);
  const [consentAntiCheat, setConsentAntiCheat] = useState(false);

  useEffect(() => {
    const hasConsented = localStorage.getItem("legal_consent_2026");
    if (!hasConsented) {
      setIsOpen(true);
    }
  }, []);

  const handleAccept = () => {
    if (consentGPS && consentAntiCheat) {
      localStorage.setItem("legal_consent_2026", "true");
      setIsOpen(false);
      onAccept();
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-background/80 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          className="relative w-full max-w-lg bg-card border-2 border-primary/50 rounded-2xl p-6 shadow-2xl shadow-primary/20"
        >
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-primary/10 rounded-lg">
              <ShieldCheck className="w-6 h-6 text-primary" />
            </div>
            <h2 className="font-display text-xl tracking-wider uppercase">Conformité Légale 2026</h2>
          </div>

          <div className="space-y-6">
            <p className="text-sm text-muted-foreground font-mono leading-relaxed">
              Pour garantir une expérience de jeu équitable et sécurisée, Future Hunt Arena nécessite votre consentement explicite concernant le traitement de vos données personnelles.
            </p>

            <div className="space-y-4">
              <div className="flex items-start gap-3 p-3 rounded-xl bg-primary/5 border border-primary/10">
                <Checkbox 
                  id="gps-consent" 
                  checked={consentGPS}
                  onCheckedChange={(checked) => setConsentGPS(checked as boolean)}
                  className="mt-1"
                />
                <div className="grid gap-1.5 leading-none">
                  <label
                    htmlFor="gps-consent"
                    className="text-sm font-bold leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                  >
                    Géolocalisation en Temps Réel
                  </label>
                  <p className="text-xs text-muted-foreground">
                    J'accepte que ma position GPS soit collectée durant la partie pour permettre le gameplay (radar, captures). Les données sont purgées après 24h.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 rounded-xl bg-secondary/5 border border-secondary/10">
                <Checkbox 
                  id="anticheat-consent" 
                  checked={consentAntiCheat}
                  onCheckedChange={(checked) => setConsentAntiCheat(checked as boolean)}
                  className="mt-1"
                />
                <div className="grid gap-1.5 leading-none">
                  <label
                    htmlFor="anticheat-consent"
                    className="text-sm font-bold leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                  >
                    Système Anti-Triche Automatisé
                  </label>
                  <p className="text-xs text-muted-foreground">
                    J'accepte que mes données de mouvement soient analysées pour détecter les triches. En cas d'anomalie, une décision automatisée d'élimination peut être prise.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3 pt-2">
              <Button
                variant="neon"
                className="w-full"
                disabled={!consentGPS || !consentAntiCheat}
                onClick={handleAccept}
              >
                ACCEPTER ET JOUER
              </Button>
              <p className="text-[10px] text-center text-muted-foreground uppercase tracking-tighter">
                Conforme aux directives CNIL 2026 & RGPD Article 22
              </p>
            </div>
          </div>

          <button 
            className="absolute top-4 right-4 text-muted-foreground hover:text-foreground transition-colors"
            onClick={() => window.location.href = "https://www.cnil.fr"}
          >
            <X className="w-5 h-5" />
          </button>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default LegalConsent;
