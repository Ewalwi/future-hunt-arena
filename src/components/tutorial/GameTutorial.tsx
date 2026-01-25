/**
 * GameTutorial - Tutoriel interactif pour nouveaux joueurs
 */

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  ChevronRight,
  ChevronLeft,
  X,
  MapPin,
  Crosshair,
  Shield,
  Zap,
  Users,
  Clock,
  Radio,
  Eye,
  Target,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface TutorialStep {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  highlight?: "map" | "dashboard" | "timer" | "traps";
  tips?: string[];
}

const tutorialSteps: TutorialStep[] = [
  {
    id: "welcome",
    title: "Bienvenue dans Future Hunt Arena",
    description:
      "Un jeu de chasse multijoueur en temps réel utilisant votre position GPS. Apprenez les bases pour dominer vos adversaires !",
    icon: <Users className="w-12 h-12 text-primary" />,
    tips: [
      "Activez votre GPS pour jouer",
      "Restez dans une zone avec bonne couverture réseau",
      "Le jeu se joue en extérieur pour une meilleure expérience",
    ],
  },
  {
    id: "roles",
    title: "Les Rôles",
    description:
      "Chaque partie a un CHASSEUR et une PROIE. Le chasseur doit capturer la proie avant la fin du temps. La proie doit survivre !",
    icon: <Target className="w-12 h-12 text-primary" />,
    tips: [
      "🎯 CHASSEUR : Traquez et capturez la proie en vous approchant à moins de 2m",
      "👁️ PROIE : Survivez en utilisant des pièges stratégiques",
      "⏱️ Si le temps expire, la PROIE gagne automatiquement",
    ],
  },
  {
    id: "gps",
    title: "Géolocalisation GPS",
    description:
      "Votre position réelle est utilisée dans le jeu. Déplacez-vous physiquement pour vous rapprocher ou fuir vos adversaires.",
    icon: <MapPin className="w-12 h-12 text-neon-green" />,
    highlight: "map",
    tips: [
      "Autorisez l'accès GPS quand demandé",
      "Une précision < 20m est recommandée",
      "Évitez les zones avec mauvaise réception GPS",
    ],
  },
  {
    id: "hunter",
    title: "Jouer en CHASSEUR",
    description:
      "En tant que chasseur, vous voyez la position de la proie en temps réel. Utilisez le radar pour la traquer et capturer à 2m de distance.",
    icon: <Crosshair className="w-12 h-12 text-neon-red" />,
    tips: [
      "Suivez la flèche de direction vers la proie",
      "La distance affichée se met à jour en temps réel",
      "Capturez en approchant à moins de 2 mètres",
      "Attention aux pièges ! La proie peut brouiller votre radar",
    ],
  },
  {
    id: "prey",
    title: "Jouer en PROIE",
    description:
      "En tant que proie, vous devez survivre en déployant des pièges stratégiques pour tromper ou ralentir le chasseur.",
    icon: <Shield className="w-12 h-12 text-neon-green" />,
    highlight: "traps",
    tips: [
      "Déployez des pièges sur la carte pour vous protéger",
      "Chaque piège a un cooldown - utilisez-les sagement",
      "Vous ne voyez le chasseur que s'il est à moins de 75m de vous",
      "Restez mobile pour échapper au chasseur",
    ],
  },
  {
    id: "traps",
    title: "Les Pièges",
    description:
      "5 types de pièges sont disponibles pour la proie. Chacun a un effet unique et un temps de recharge.",
    icon: <Zap className="w-12 h-12 text-secondary" />,
    tips: [
      "👻 LEURRE GPS : Affiche une fausse position au chasseur",
      "📡 BROUILLEUR : Bloque complètement le radar du chasseur",
      "🎯 HOLOGRAMME : Crée un clone visible par le chasseur",
      "⚡ BOOST VITESSE : Double votre vitesse de déplacement",
      "👁️ INVISIBILITÉ : Le chasseur ne vous voit plus du tout",
    ],
  },
  {
    id: "dashboard",
    title: "Le Tableau de Bord",
    description:
      "Surveillez les infos importantes : temps restant, distance de votre cible, et effets actifs.",
    icon: <Radio className="w-12 h-12 text-primary" />,
    highlight: "dashboard",
    tips: [
      "Le chronomètre indique le temps restant",
      "Voyez vos effets de pièges actifs",
      "Suivez la position de votre cible (si chasseur)",
    ],
  },
  {
    id: "tips",
    title: "Conseils Stratégiques",
    description:
      "Quelques astuces pour améliorer votre gameplay et dominer vos adversaires.",
    icon: <Eye className="w-12 h-12 text-neon-blue" />,
    tips: [
      "🎯 CHASSEUR : Anticipez les déplacements, ne suivez pas bêtement",
      "👻 PROIE : Utilisez les pièges AVANT d'être repéré",
      "🏃 Restez en mouvement constant, ne stationnez pas",
      "📍 Connaissez votre terrain (parcs, ruelles, bâtiments)",
      "⚡ Gardez votre téléphone chargé - le GPS consomme de la batterie",
      "🤝 En équipe, coordonnez vos pièges pour piéger le chasseur",
    ],
  },
];

interface GameTutorialProps {
  onComplete: () => void;
  onSkip: () => void;
}

const GameTutorial = ({ onComplete, onSkip }: GameTutorialProps) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [isVisible, setIsVisible] = useState(true);

  const step = tutorialSteps[currentStep];
  const isFirstStep = currentStep === 0;
  const isLastStep = currentStep === tutorialSteps.length - 1;

  const handleNext = () => {
    if (isLastStep) {
      handleComplete();
    } else {
      setCurrentStep((prev) => prev + 1);
    }
  };

  const handlePrevious = () => {
    if (!isFirstStep) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  const handleComplete = () => {
    setIsVisible(false);
    setTimeout(() => onComplete(), 300);
  };

  const handleSkip = () => {
    setIsVisible(false);
    setTimeout(() => onSkip(), 300);
  };

  // Animation variants
  const overlayVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1 },
    exit: { opacity: 0 },
  } as const;

  const cardVariants = {
    hidden: { scale: 0.8, opacity: 0, y: 50 },
    visible: {
      scale: 1,
      opacity: 1,
      y: 0,
      transition: { type: "spring" as const, damping: 25, stiffness: 300 },
    },
    exit: { scale: 0.8, opacity: 0, y: -50 },
  } as const;

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          variants={overlayVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          className="fixed inset-0 z-50 bg-background/95 backdrop-blur-md flex items-center justify-center p-4"
        >
          {/* Background effects */}
          <div className="absolute inset-0 cyber-grid opacity-20" />
          <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-transparent to-secondary/5" />

          {/* Tutorial card */}
          <motion.div
            key={currentStep}
            variants={cardVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="relative z-10 w-full max-w-2xl"
          >
            <div className="bg-card border-2 border-primary/30 rounded-2xl p-6 md:p-8 shadow-2xl">
              {/* Header */}
              <div className="flex items-start justify-between mb-6">
                <div className="flex items-center gap-4">
                  <div className="p-3 rounded-lg bg-primary/10 border border-primary/30">
                    {step.icon}
                  </div>
                  <div>
                    <h2 className="font-display text-2xl md:text-3xl text-primary mb-1">
                      {step.title}
                    </h2>
                    <p className="text-xs font-mono text-muted-foreground">
                      Étape {currentStep + 1} / {tutorialSteps.length}
                    </p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleSkip}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="w-5 h-5" />
                </Button>
              </div>

              {/* Progress bar */}
              <div className="w-full h-1 bg-muted rounded-full mb-6 overflow-hidden">
                <motion.div
                  className="h-full bg-gradient-to-r from-primary to-secondary"
                  initial={{ width: 0 }}
                  animate={{
                    width: `${((currentStep + 1) / tutorialSteps.length) * 100}%`,
                  }}
                  transition={{ duration: 0.5 }}
                />
              </div>

              {/* Content */}
              <div className="space-y-4 mb-8">
                <p className="text-base md:text-lg text-foreground leading-relaxed">
                  {step.description}
                </p>

                {/* Tips */}
                {step.tips && step.tips.length > 0 && (
                  <div className="bg-muted/30 border border-primary/20 rounded-lg p-4 space-y-2">
                    <div className="flex items-center gap-2 mb-3">
                      <Zap className="w-4 h-4 text-secondary" />
                      <span className="text-sm font-display text-secondary tracking-wide">
                        CONSEILS
                      </span>
                    </div>
                    <ul className="space-y-2">
                      {step.tips.map((tip, index) => (
                        <motion.li
                          key={index}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: index * 0.1 }}
                          className="flex items-start gap-3 text-sm text-muted-foreground"
                        >
                          <span className="text-primary mt-0.5">▸</span>
                          <span>{tip}</span>
                        </motion.li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Highlight indicator */}
                {step.highlight && (
                  <div className="flex items-center gap-2 p-3 bg-secondary/10 border border-secondary/30 rounded-lg">
                    <Eye className="w-4 h-4 text-secondary" />
                    <span className="text-xs font-mono text-secondary">
                      Regardez la zone {highlightText[step.highlight]} pendant le
                      jeu
                    </span>
                  </div>
                )}
              </div>

              {/* Navigation */}
              <div className="flex items-center justify-between gap-4">
                <Button
                  variant="ghost"
                  onClick={handlePrevious}
                  disabled={isFirstStep}
                  className={cn(
                    "gap-2",
                    isFirstStep && "invisible"
                  )}
                >
                  <ChevronLeft className="w-4 h-4" />
                  Précédent
                </Button>

                <div className="flex gap-1.5">
                  {tutorialSteps.map((_, index) => (
                    <button
                      key={index}
                      onClick={() => setCurrentStep(index)}
                      className={cn(
                        "w-2 h-2 rounded-full transition-all",
                        index === currentStep
                          ? "w-8 bg-primary"
                          : "bg-muted hover:bg-muted-foreground/50"
                      )}
                      aria-label={`Aller à l'étape ${index + 1}`}
                    />
                  ))}
                </div>

                <Button
                  variant={isLastStep ? "neon" : "cyber"}
                  onClick={handleNext}
                  className="gap-2"
                >
                  {isLastStep ? "Commencer" : "Suivant"}
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>

              {/* Skip button */}
              {!isLastStep && (
                <div className="text-center mt-4">
                  <button
                    onClick={handleSkip}
                    className="text-xs text-muted-foreground hover:text-foreground transition-colors font-mono"
                  >
                    Passer le tutoriel
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

const highlightText: Record<string, string> = {
  map: "de la carte",
  dashboard: "du tableau de bord (panneau gauche)",
  timer: "du chronomètre (en haut)",
  traps: "des pièges (bouton en bas)",
};

export default GameTutorial;
