import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Bell, Icon, Shield, Target, X } from "lucide-react";
import { useEffect, useState } from "react";

interface GameNotification {
  id: string;
  type: "danger" | "info" | "success" | "warning";
  title: string;
  message: string;
  timestamp: Date;
}

interface GameNotificationsProps {
  notifications: GameNotification[];
  onDismiss: (id: string) => void;
}

const getNotificationConfig = (type: GameNotification["type"], title?: string) => {
  // special case for anti‑cheat alerts: even though they are "danger" level we
  // want a shield icon to reinforce the idea of a system action
  if (title === "ANTI‑TRICHE") {
    return {
      icon: Shield,
      bgClass: "bg-destructive/20 border-destructive",
      iconClass: "text-destructive",
      glowClass: "shadow-[0_0_20px_hsl(0_100%_55%_/_0.4)]",
    };
  }

  switch (type) {
    case "danger":
      return {
        icon: AlertTriangle,
        bgClass: "bg-destructive/20 border-destructive",
        iconClass: "text-destructive",
        glowClass: "shadow-[0_0_20px_hsl(0_100%_55%_/_0.4)]",
      };
    case "success":
      return {
        icon: Shield,
        bgClass: "bg-neon-green/20 border-neon-green",
        iconClass: "text-neon-green",
        glowClass: "shadow-[0_0_20px_hsl(150_100%_45%_/_0.4)]",
      };
    case "warning":
      return {
        icon: Target,
        bgClass: "bg-neon-yellow/20 border-neon-yellow",
        iconClass: "text-neon-yellow",
        glowClass: "shadow-[0_0_20px_hsl(45_100%_50%_/_0.4)]",
      };
    default:
      return {
        icon: Bell,
        bgClass: "bg-primary/20 border-primary",
        iconClass: "text-primary",
        glowClass: "shadow-[0_0_20px_hsl(180_100%_50%_/_0.4)]",
      };
  }
};

const GameNotifications = ({
  notifications,
  onDismiss,
}: GameNotificationsProps) => {
  return (
    <div className="fixed top-4 left-4 right-4 md:left-auto md:right-4 z-50 space-y-2 max-w-xs sm:max-w-sm">
      <AnimatePresence mode="popLayout">
        {notifications.map((notification) => {
          const config = getNotificationConfig(notification.type, notification.title);

          return (
            <motion.div
              key={notification.id}
              initial={{ opacity: 0, x: 100, scale: 0.8 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 100, scale: 0.8 }}
              className={`relative p-4 rounded-lg border-2 backdrop-blur-sm ${config.bgClass} ${config.glowClass}`}
            >
              <button
                onClick={() => onDismiss(notification.id)}
                className="absolute top-2 right-2 text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-start gap-3 pr-6">
                <div
                  className={`p-2 rounded-lg bg-background/50 ${config.iconClass}`}
                >
                  {config.icon && <config.icon className="w-5 h-5" />}
                </div>

                <div className="flex-1">
                  <div className="font-display text-sm text-foreground tracking-wide">
                    {notification.title}
                  </div>
                  <div className="text-xs text-muted-foreground font-mono mt-1">
                    {notification.message}
                  </div>
                </div>
              </div>

              {/* Progress bar for auto-dismiss */}
              <motion.div
                className="absolute bottom-0 left-0 h-1 bg-primary/50 rounded-b-lg"
                initial={{ width: "100%" }}
                animate={{ width: 0 }}
                transition={{ duration: 5, ease: "linear" }}
                onAnimationComplete={() => onDismiss(notification.id)}
              />
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};

// Hook for managing notifications
// eslint-disable-next-line react-refresh/only-export-components
export const useGameNotifications = () => {
  const [notifications, setNotifications] = useState<GameNotification[]>([]);

  const addNotification = (
    type: GameNotification["type"],
    title: string,
    message: string,
  ) => {
    // deduplicate: don't add if same title+message exists in the last 5s
    const now = Date.now();
    setNotifications((prev) => {
      const recentSame = prev.find(
        (n) =>
          n.title === title &&
          n.message === message &&
          now - n.timestamp.getTime() < 5000,
      );
      if (recentSame) return prev;
      const id = crypto.randomUUID();
      const next = [
        ...prev,
        { id, type, title, message, timestamp: new Date() },
      ];

      // Request browser notification permission (best-effort)
      try {
        if ("Notification" in window && Notification.permission === "granted") {
          new Notification(title, { body: message, icon: "/favicon.ico" });
        }
      } catch (e) {
        /* ignore */
      }

      return next;
    });
  };

  const dismissNotification = (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  // Request notification permission on mount
  useEffect(() => {
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }
  }, []);

  return {
    notifications,
    addNotification,
    dismissNotification,
  };
};

export default GameNotifications;
