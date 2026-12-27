import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GameModals } from './components/GameModals';
import { ForestMazeEngine } from './game/engine';
import { MAX_HEARTS } from './game/levels';
import type { HudSnapshot, VirtualInputState } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  playerName: '',
  currentRunId: '',
  leaderboard: [],
  level: 1,
  levelName: "L'Orée du Bois",
  score: 0,
  bestScore: 0,
  highestLevel: 1,
  hearts: MAX_HEARTS,
  maxHearts: MAX_HEARTS,
  stamina: 1,
  applesCollected: 0,
  totalApples: 6,
  comboCount: 0,
  wolfDanger: 0,
  wolfChasing: false,
  elapsedSec: 0,
  speedBoostActive: false,
  muted: false,
  cameraMode: 'third',
  distanceToCottage: 0,
  statusBanner: null,
  victory: null,
  defeat: null,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ForestMazeEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    const engine = new ForestMazeEngine(
      mountEl,
      (snapshot) => {
        setHud(snapshot);
      },
      { autostart },
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleBindMinimap = useCallback((canvas: HTMLCanvasElement | null) => {
    engineRef.current?.setMinimapCanvas(canvas);
  }, []);

  const handleStartGame = useCallback((overrideName?: string) => {
    engineRef.current?.startNewGame(overrideName);
  }, []);

  const handleNextLevel = useCallback(() => {
    engineRef.current?.startNextLevel();
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleRestart = useCallback(() => {
    engineRef.current?.restartCurrentLevel();
  }, []);

  const handleReturnTitle = useCallback(() => {
    engineRef.current?.returnToTitle();
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleToggleCamera = useCallback(() => {
    engineRef.current?.toggleCameraMode();
  }, []);

  const handleVirtualInput = useCallback((partial: Partial<VirtualInputState>) => {
    engineRef.current?.setVirtualInput(partial);
  }, []);

  const handleSetPlayerName = useCallback((name: string) => {
    engineRef.current?.setPlayerName(name);
  }, []);

  const handleSaveRunWithName = useCallback((name: string) => {
    if (!engineRef.current) return { valid: false, error: 'Moteur non initialisé.' };
    return engineRef.current.saveCurrentRunWithName(name);
  }, []);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#121c22]">
      {/* Isolated WebGL canvas container (never re-rendered on HUD state updates) */}
      <div ref={canvasMountRef} className="fixed inset-0 w-full h-full" />

      <GameHud
        hud={hud}
        onBindMinimap={handleBindMinimap}
        onTogglePause={handleResume}
        onToggleMute={handleToggleMute}
        onToggleCamera={handleToggleCamera}
        onRestart={handleRestart}
        onVirtualInput={handleVirtualInput}
      />

      <GameModals
        hud={hud}
        onStartGame={handleStartGame}
        onNextLevel={handleNextLevel}
        onResume={handleResume}
        onRestart={handleRestart}
        onReturnTitle={handleReturnTitle}
        onToggleMute={handleToggleMute}
        onSetPlayerName={handleSetPlayerName}
        onSaveRunWithName={handleSaveRunWithName}
      />
    </main>
  );
}
