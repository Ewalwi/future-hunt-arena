import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import BackgroundMusic from "./components/BackgroundMusic";
import { GameModesProvider } from "./contexts/GameModesContext";
import { MultiplayerProvider } from "./contexts/MultiplayerContext";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <GameModesProvider>
        <MultiplayerProvider>
          <BackgroundMusic src="/audio/futuristic-synthwave.mp3" />
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<Index />} />
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </MultiplayerProvider>
      </GameModesProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
