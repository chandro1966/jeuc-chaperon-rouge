import React from 'react';
import type { HudSnapshot, VirtualInputState } from '../game/types';
import {
  CameraIcon,
  PauseIcon,
  PixelAppleIcon,
  PixelCottageIcon,
  PixelHeartIcon,
  RestartIcon,
  SoundIcon,
  WolfAlertIcon,
} from './RetroIcons';

interface GameHudProps {
  hud: HudSnapshot;
  onBindMinimap: (canvas: HTMLCanvasElement | null) => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onToggleCamera: () => void;
  onRestart: () => void;
  onVirtualInput: (partial: Partial<VirtualInputState>) => void;
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  onBindMinimap,
  onTogglePause,
  onToggleMute,
  onToggleCamera,
  onRestart,
  onVirtualInput,
}) => {
  if (hud.phase === 'title') {
    return null;
  }

  const dangerOpacity = hud.wolfDanger > 0.25 ? Math.min(0.55, (hud.wolfDanger - 0.25) * 0.72) : 0;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Subtle peripheral danger vignette when the wolf is close */}
      {dangerOpacity > 0.01 && (
        <div
          className="fixed inset-0 pointer-events-none transition-opacity duration-200"
          style={{
            opacity: dangerOpacity,
            boxShadow: 'inset 0 0 90px 26px rgba(185, 22, 22, 0.85)',
          }}
        />
      )}

      {/* TOP BAR CONTAINER: Responsive flex row so mobile & desktop never collide */}
      <div className="fixed top-3 inset-x-3 sm:top-4 sm:inset-x-4 flex items-start justify-between gap-2">
        {/* TOP-LEFT CLUSTER: Hearts, Stamina, Level */}
        <div className="flex flex-col gap-1.5 min-w-0">
          <div className="retro-frame px-2.5 py-2 sm:px-3.5 sm:py-2.5 rounded-md flex flex-col gap-1.5 sm:min-w-[186px]">
            <div className="flex items-center justify-between gap-2 sm:gap-3">
              <div
                className="flex items-center gap-0.5 sm:gap-1"
                aria-label={`Vies : ${hud.hearts} sur ${hud.maxHearts}`}
              >
                {Array.from({ length: hud.maxHearts }).map((_, idx) => (
                  <PixelHeartIcon
                    key={idx}
                    filled={idx < hud.hearts}
                    className="w-5 h-5 sm:w-6 sm:h-6"
                  />
                ))}
              </div>
              <span className="font-score text-[11px] sm:text-xs text-[#e5cfa6]">
                {formatTimer(hud.elapsedSec)}
              </span>
            </div>

            {/* Sprint stamina bar */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="font-retro text-[9px] sm:text-[10px] tracking-wider text-[#d9bc8c]">
                COURSE
              </span>
              <div className="flex-1 min-w-[54px] h-2 bg-[#140e0b] border border-[#6e4e35] overflow-hidden">
                <div
                  className="h-full transition-transform duration-100 origin-left"
                  style={{
                    transform: `scaleX(${Math.max(0, Math.min(1, hud.stamina))})`,
                    backgroundColor: hud.speedBoostActive ? '#ffd23f' : '#65c452',
                  }}
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-[#f0dec0] whitespace-nowrap">
              <span className="font-retro text-[#f5c66b]">NIV.{hud.level}</span>
              <span aria-hidden="true" className="hidden sm:inline text-[#8a6443]">
                ·
              </span>
              <span className="hidden sm:inline font-medium truncate max-w-[150px]">
                {hud.playerName || hud.levelName}
              </span>
            </div>
          </div>

          {/* Wolf proximity cue (only shown when wolf actively hunting nearby) */}
          {hud.wolfChasing && (
            <div className="retro-frame px-2.5 py-1.5 rounded-md flex items-center gap-1.5 border-[#d93829] bg-[#361111]/92 w-fit">
              <WolfAlertIcon className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
              <span className="font-retro text-[10px] sm:text-[11px] text-[#ffd6c2] whitespace-nowrap">
                LOUP EN CHASSE
              </span>
            </div>
          )}
        </div>

        {/* TOP-RIGHT CLUSTER: Hero Score, Apples, Cottage Distance & Utility Controls */}
        <div className="flex flex-col sm:flex-row items-end sm:items-start gap-1.5 sm:gap-2 shrink-0">
          <div className="retro-frame px-3 py-1.5 sm:px-4 sm:py-2 rounded-md flex items-center gap-3 sm:gap-4">
            <div className="flex flex-col items-end">
              <span className="font-retro text-[9px] sm:text-[10px] text-[#cfa976] tracking-wider">
                SCORE
              </span>
              <span
                className="font-score text-lg sm:text-2xl font-bold text-[#fff8e7] leading-none hud-stroke"
                data-testid="hud-score"
              >
                {hud.score}
              </span>
            </div>

            <div className="w-px h-7 sm:h-8 bg-[#6b4c33]" aria-hidden="true" />

            <div
              className="flex items-center gap-1 sm:gap-1.5"
              aria-label={`Pommes ramassées : ${hud.applesCollected} sur ${hud.totalApples}`}
            >
              <PixelAppleIcon className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
              <span
                className="font-score text-xs sm:text-base font-bold text-[#fff3d6]"
                data-testid="hud-apples"
              >
                {hud.applesCollected}/{hud.totalApples}
              </span>
            </div>

            <div
              className="hidden md:flex items-center gap-1.5"
              aria-label={`Distance vers la maison de Grand-Mère : ${hud.distanceToCottage} mètres`}
            >
              <PixelCottageIcon className="w-5 h-5 shrink-0" />
              <span className="font-score text-sm font-bold text-[#f7d47c]">
                {hud.distanceToCottage}m
              </span>
            </div>
          </div>

          {/* Utility Icon Buttons */}
          <div className="flex items-center gap-1 sm:gap-1.5 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleCamera();
              }}
              aria-label={
                hud.cameraMode === 'third'
                  ? 'Passer en vue 1re personne (V)'
                  : 'Passer en vue 3e personne (V)'
              }
              title={hud.cameraMode === 'third' ? 'Vue 3e pers. (V)' : 'Vue 1re pers. (V)'}
              className="retro-btn-secondary w-9 h-9 sm:w-10 sm:h-10 rounded-md flex items-center justify-center cursor-pointer"
            >
              <CameraIcon className="w-4 h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={hud.muted ? 'Activer le son 8-bit (M)' : 'Couper le son 8-bit (M)'}
              title="Son 8-bit (M)"
              className="retro-btn-secondary w-9 h-9 sm:w-10 sm:h-10 rounded-md flex items-center justify-center cursor-pointer"
            >
              <SoundIcon muted={hud.muted} className="w-4 h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              aria-label="Recommencer le niveau (R)"
              title="Recommencer (R)"
              className="retro-btn-secondary w-9 h-9 sm:w-10 sm:h-10 rounded-md flex items-center justify-center cursor-pointer"
            >
              <RestartIcon className="w-4 h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              aria-label="Mettre en pause (P)"
              title="Pause (P)"
              className="retro-btn-secondary w-9 h-9 sm:w-10 sm:h-10 rounded-md flex items-center justify-center cursor-pointer"
            >
              <PauseIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* TOP-CENTER EVENT BANNER: Placed cleanly below mobile top bar, centered on desktop */}
      {hud.statusBanner && hud.phase === 'playing' && (
        <div className="fixed top-[104px] md:top-4 left-1/2 -translate-x-1/2 max-w-[92vw]">
          <div className="retro-frame px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-md text-center">
            <span className="font-retro text-[11px] sm:text-xs text-[#fff1c9] hud-stroke whitespace-nowrap">
              {hud.statusBanner}
            </span>
          </div>
        </div>
      )}

      {/* BOTTOM-LEFT: Touch D-Pad for mobile/tablet screens */}
      {hud.phase === 'playing' && (
        <div className="fixed bottom-4 left-4 flex md:hidden flex-col items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            aria-label="Avancer"
            onPointerDown={() => onVirtualInput({ forward: true })}
            onPointerUp={() => onVirtualInput({ forward: false })}
            onPointerLeave={() => onVirtualInput({ forward: false })}
            onPointerCancel={() => onVirtualInput({ forward: false })}
            className="retro-btn-secondary w-12 h-12 rounded-md font-retro text-base flex items-center justify-center"
          >
            ▲
          </button>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Tourner à gauche"
              onPointerDown={() => onVirtualInput({ turnLeft: true })}
              onPointerUp={() => onVirtualInput({ turnLeft: false })}
              onPointerLeave={() => onVirtualInput({ turnLeft: false })}
              onPointerCancel={() => onVirtualInput({ turnLeft: false })}
              className="retro-btn-secondary w-12 h-12 rounded-md font-retro text-base flex items-center justify-center"
            >
              ◀
            </button>
            <button
              type="button"
              aria-label="Reculer"
              onPointerDown={() => onVirtualInput({ backward: true })}
              onPointerUp={() => onVirtualInput({ backward: false })}
              onPointerLeave={() => onVirtualInput({ backward: false })}
              onPointerCancel={() => onVirtualInput({ backward: false })}
              className="retro-btn-secondary w-12 h-12 rounded-md font-retro text-base flex items-center justify-center"
            >
              ▼
            </button>
            <button
              type="button"
              aria-label="Tourner à droite"
              onPointerDown={() => onVirtualInput({ turnRight: true })}
              onPointerUp={() => onVirtualInput({ turnRight: false })}
              onPointerLeave={() => onVirtualInput({ turnRight: false })}
              onPointerCancel={() => onVirtualInput({ turnRight: false })}
              className="retro-btn-secondary w-12 h-12 rounded-md font-retro text-base flex items-center justify-center"
            >
              ▶
            </button>
          </div>
        </div>
      )}

      {/* BOTTOM-CENTER (Desktop): Clean readable control reminder */}
      {hud.phase === 'playing' && (
        <div className="hidden md:flex fixed bottom-3 left-1/2 -translate-x-1/2 items-center gap-2 px-3.5 py-1 rounded bg-[#140e0b]/78 text-xs text-[#f2e4ca] whitespace-nowrap">
          <span>↑↓←→ Déplacer</span>
          <span aria-hidden="true" className="text-[#9e7850]">
            ·
          </span>
          <span>Shift Courir</span>
          <span aria-hidden="true" className="text-[#9e7850]">
            ·
          </span>
          <span>V Vue ({hud.cameraMode === 'third' ? '3e' : '1re'})</span>
          <span aria-hidden="true" className="text-[#9e7850]">
            ·
          </span>
          <span>P Pause</span>
        </div>
      )}

      {/* BOTTOM-RIGHT: Live Fog-of-War Forest Minimap (callback ref binds reliably on mount!) */}
      <div className="fixed bottom-4 right-4 flex flex-col items-end gap-1">
        <div className="retro-frame p-1.5 rounded-md">
          <canvas
            ref={onBindMinimap}
            width={136}
            height={136}
            className="pixel-canvas block w-[104px] h-[104px] sm:w-[136px] sm:h-[136px] border border-[#3e2b1d]"
            aria-label="Carte du labyrinthe"
          />
        </div>
      </div>
    </div>
  );
};
