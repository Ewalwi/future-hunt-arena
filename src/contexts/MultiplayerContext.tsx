import { useMultiplayer } from "@/hooks/useMultiplayer";
import { createContext, useContext } from "react";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const MultiplayerContext = createContext<ReturnType<typeof useMultiplayer>>(
  null as any
);

export const useMultiplayerContext = () => {
  const context = useContext(MultiplayerContext);
  if (!context) {
    throw new Error(
      "useMultiplayerContext must be used within a MultiplayerProvider"
    );
  }
  return context;
};

export const MultiplayerProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const multiplayerState = useMultiplayer();
  return (
    <MultiplayerContext.Provider value={multiplayerState}>
      {children}
    </MultiplayerContext.Provider>
  );
};
