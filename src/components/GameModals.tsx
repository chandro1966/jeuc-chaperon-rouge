import React, { useEffect, useState } from 'react';
import { MAX_PLAYER_NAME_LENGTH } from '../game/leaderboard';
import type { HudSnapshot } from '../game/types';
import { LeaderboardModal } from './LeaderboardPanel';
import {
  PixelAppleIcon,
  PixelCottageIcon,
  PixelHeartIcon,
  TitleEmblem,
  TrophyIcon,
} from './RetroIcons';

interface GameModalsProps {
  hud: HudSnapshot;
  onStartGame: (overrideName?: string) => void;
  onNextLevel: () => void;
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
  onToggleMute: () => void;
  onSetPlayerName: (name: string) => void;
  onSaveRunWithName: (name: string) => { valid: boolean; error?: string };
}

interface ScoreRegistrationBoxProps {
  playerName: string;
  currentRunId: string;
  leaderboard: HudSnapshot['leaderboard'];
  onSaveRunWithName: (name: string) => { valid: boolean; error?: string };
  onOpenLeaderboard: () => void;
}

const ScoreRegistrationBox: React.FC<ScoreRegistrationBoxProps> = ({
  playerName,
  currentRunId,
  leaderboard,
  onSaveRunWithName,
  onOpenLeaderboard,
}) => {
  const [draftName, setDraftName] = useState(playerName);
  const [editing, setEditing] = useState(!playerName);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraftName(playerName);
    if (!playerName) setEditing(true);
  }, [playerName]);

  const rankIndex = leaderboard.findIndex((e) => e.id === currentRunId);
  const rank = rankIndex >= 0 ? rankIndex + 1 : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onSaveRunWithName(draftName);
    if (!res.valid) {
      setError(res.error ?? 'Veuillez entrer un nom de joueur.');
      return;
    }
    setError(null);
    setEditing(false);
  };

  if (!editing && playerName) {
    return (
      <div className="flex flex-col gap-2 py-2.5 border-y border-[#5c402a]">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="text-[#e8d5b5] truncate">
            Classé sous <strong className="text-[#ffd86b]">{playerName}</strong>
            {rank !== null ? ` (#${rank})` : ''}
          </span>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="text-[#cfa976] hover:text-[#fff3d6] underline cursor-pointer whitespace-nowrap shrink-0"
          >
            Modifier
          </button>
        </div>
        <button
          type="button"
          onClick={onOpenLeaderboard}
          className="retro-btn-secondary font-retro text-xs py-2 rounded-md flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
        >
          <TrophyIcon className="w-4 h-4" />
          Voir le classement ({leaderboard.length})
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2 py-2.5 border-y border-[#5c402a] text-left">
      <label htmlFor="end-player-name" className="font-retro text-[10px] text-[#cfa976]">
        NOM POUR LE CLASSEMENT
      </label>
      <div className="flex items-center gap-2">
        <input
          id="end-player-name"
          type="text"
          value={draftName}
          maxLength={MAX_PLAYER_NAME_LENGTH}
          onChange={(e) => {
            setDraftName(e.target.value);
            if (error) setError(null);
          }}
          placeholder="Votre nom..."
          className="flex-1 min-w-0 px-3 py-2 rounded bg-[#140e0b] border-2 border-[#8a6443] text-sm text-[#fff8e7] placeholder-[#8f7960] focus:outline-none focus:border-[#f5c66b]"
        />
        <button
          type="submit"
          className="retro-btn-secondary font-retro text-xs px-3.5 py-2.5 rounded-md cursor-pointer whitespace-nowrap shrink-0"
        >
          Enregistrer
        </button>
      </div>
      {error && (
        <p role="alert" className="text-xs text-[#ff8775]">
          {error}
        </p>
      )}
    </form>
  );
};

export const GameModals: React.FC<GameModalsProps> = ({
  hud,
  onStartGame,
  onNextLevel,
  onResume,
  onRestart,
  onReturnTitle,
  onToggleMute,
  onSetPlayerName,
  onSaveRunWithName,
}) => {
  const [titleName, setTitleName] = useState(hud.playerName);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);

  useEffect(() => {
    setTitleName(hud.playerName);
  }, [hud.playerName]);

  // Close leaderboard dialog if returning to active play
  useEffect(() => {
    if (hud.phase === 'playing') {
      setLeaderboardOpen(false);
    }
  }, [hud.phase]);

  const handleTitleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStartGame(titleName);
  };

  // 1. TITLE SCREEN (Live World Camera Tour visible behind calm negative space)
  if (hud.phase === 'title') {
    return (
      <>
        <div className="fixed inset-0 z-20 flex flex-col justify-between p-5 sm:p-10 pointer-events-none">
          {/* Top subtle edge scrim only behind title lockup for guaranteed contrast */}
          <div
            className="fixed inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(180deg, rgba(14, 18, 22, 0.74) 0%, rgba(14, 18, 22, 0.2) 48%, rgba(14, 18, 22, 0.76) 100%)',
            }}
          />

          {/* Upper Title Emblem, Player Name Input & Primary CTAs */}
          <div className="relative z-10 flex flex-col items-center text-center mt-2 sm:mt-6 gap-4 pointer-events-auto">
            <TitleEmblem />

            <p className="text-sm sm:text-base text-[#f6ead4] max-w-md hud-stroke font-medium">
              Guidez le Petit Chaperon Rouge jusqu&apos;à la maison de Grand-Mère, ramassez les pommes et fuyez le loup.
            </p>

            {/* Player Name Field + Action Buttons */}
            <form
              onSubmit={handleTitleSubmit}
              className="flex flex-col items-center gap-3 w-full max-w-md"
            >
              <div className="retro-frame rounded-md px-3.5 py-2.5 flex items-center gap-3 w-full max-w-[330px]">
                <label
                  htmlFor="title-player-name"
                  className="font-retro text-[10px] text-[#f5c66b] whitespace-nowrap shrink-0"
                >
                  JOUEUR
                </label>
                <input
                  id="title-player-name"
                  type="text"
                  value={titleName}
                  maxLength={MAX_PLAYER_NAME_LENGTH}
                  onChange={(e) => {
                    setTitleName(e.target.value);
                    onSetPlayerName(e.target.value);
                  }}
                  placeholder="Entrez votre nom"
                  aria-label="Nom du joueur"
                  className="flex-1 min-w-0 bg-[#140e0b] border border-[#6e4e35] rounded px-2.5 py-1.5 text-sm text-[#fff8e7] placeholder-[#947e63] focus:outline-none focus:border-[#f5c66b]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="submit"
                  data-start="true"
                  className="retro-btn-primary font-retro text-sm sm:text-base px-8 py-3 rounded-md cursor-pointer whitespace-nowrap"
                >
                  Jouer
                </button>
                <button
                  type="button"
                  onClick={() => setLeaderboardOpen(true)}
                  className="retro-btn-secondary font-retro text-xs sm:text-sm px-4 py-3 rounded-md flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <TrophyIcon className="w-4 h-4" />
                  Classement
                </button>
                <button
                  type="button"
                  onClick={onToggleMute}
                  className="retro-btn-secondary font-retro text-xs sm:text-sm px-4 py-3 rounded-md cursor-pointer whitespace-nowrap"
                >
                  {hud.muted ? 'Son : Off' : 'Son : On'}
                </button>
              </div>
            </form>

            {(hud.bestScore > 0 || hud.highestLevel > 1) && (
              <div className="flex items-center gap-3 text-xs sm:text-sm text-[#f4d799] font-score hud-stroke">
                <span>Meilleur score : {hud.bestScore}</span>
                <span aria-hidden="true">·</span>
                <span>Niveau max : {hud.highestLevel}</span>
              </div>
            )}
          </div>

          {/* Bottom flat single-line control hint */}
          <div className="relative z-10 flex justify-center pb-1">
            <p className="text-xs sm:text-sm text-[#f0e3cb] hud-stroke text-center tracking-wide">
              Flèches ↑↓←→ Déplacer · Shift Courir · V Caméra · M Son · P Pause
            </p>
          </div>
        </div>

        {leaderboardOpen && (
          <LeaderboardModal
            entries={hud.leaderboard}
            onClose={() => setLeaderboardOpen(false)}
          />
        )}
      </>
    );
  }

  // 2. PAUSE MODAL
  if (hud.phase === 'paused') {
    return (
      <div
        className="fixed inset-0 z-20 flex items-center justify-center p-4 bg-black/62"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-title"
      >
        <div className="retro-frame rounded-md w-full max-w-sm p-6 flex flex-col gap-5 text-center">
          <div>
            <h2 id="pause-title" className="font-retro text-2xl text-[#fff3d6] hud-stroke">
              PAUSE
            </h2>
            <p className="text-xs text-[#d6ba8e] mt-1">
              {hud.playerName ? `${hud.playerName} · ` : ''}Niveau {hud.level} · {hud.levelName}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 py-3 border-y border-[#5c402a]">
            <div className="flex flex-col">
              <span className="font-retro text-[10px] text-[#cfa976]">SCORE</span>
              <span className="font-score text-lg font-bold text-[#fff8e7]">{hud.score}</span>
            </div>
            <div className="flex flex-col">
              <span className="font-retro text-[10px] text-[#cfa976]">POMMES</span>
              <span className="font-score text-lg font-bold text-[#fff8e7]">
                {hud.applesCollected}/{hud.totalApples}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="font-retro text-[10px] text-[#cfa976]">VIES</span>
              <span className="font-score text-lg font-bold text-[#fff8e7]">{hud.hearts}</span>
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="retro-btn-primary font-retro text-sm py-3 rounded-md cursor-pointer whitespace-nowrap"
            >
              Reprendre
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="retro-btn-secondary font-retro text-xs py-2.5 rounded-md cursor-pointer whitespace-nowrap"
            >
              Recommencer le niveau
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="retro-btn-secondary font-retro text-xs py-2.5 rounded-md cursor-pointer whitespace-nowrap"
            >
              Écran titre
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 3. LEVEL VICTORY MODAL
  if (hud.phase === 'victory' && hud.victory) {
    const v = hud.victory;
    return (
      <>
        <div
          className="fixed inset-0 z-20 flex items-center justify-center p-4 bg-black/68 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="victory-title"
        >
          <div className="retro-frame rounded-md w-full max-w-md p-5 sm:p-6 flex flex-col gap-4">
            <div className="flex flex-col items-center text-center gap-1">
              <PixelCottageIcon className="w-9 h-9" />
              <h2 id="victory-title" className="font-retro text-xl sm:text-2xl text-[#ffd86b] hud-stroke">
                CHEZ GRAND-MÈRE !
              </h2>
              <p className="text-xs sm:text-sm text-[#e8d5b5]">
                Niveau {v.levelCleared} terminé · {v.levelName}
              </p>
            </div>

            {/* Mastery metrics */}
            <div className="grid grid-cols-3 gap-2 py-2.5 border-y border-[#5c402a] text-center">
              <div className="flex flex-col items-center gap-0.5">
                <span className="font-retro text-[10px] text-[#cfa976]">TEMPS</span>
                <span className="font-score text-lg font-bold text-[#fff8e7]">{v.clearTimeSec}s</span>
              </div>
              <div className="flex flex-col items-center gap-0.5">
                <span className="font-retro text-[10px] text-[#cfa976]">POMMES</span>
                <span className="font-score text-lg font-bold text-[#fff8e7] flex items-center gap-1">
                  <PixelAppleIcon className="w-4 h-4" />
                  {v.applesCollected}/{v.totalApples}
                </span>
              </div>
              <div className="flex flex-col items-center gap-0.5">
                <span className="font-retro text-[10px] text-[#cfa976]">VIES</span>
                <span className="font-score text-lg font-bold text-[#fff8e7] flex items-center gap-1">
                  <PixelHeartIcon filled className="w-4 h-4" />
                  {v.heartsRemaining}
                </span>
              </div>
            </div>

            {/* Score Breakdown */}
            <div className="flex flex-col gap-1 text-xs sm:text-sm font-score text-[#f0dec0]">
              <div className="flex justify-between">
                <span className="text-[#cdb48c]">Bonus niveau</span>
                <span>+{v.levelBonus}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#cdb48c]">Bonus rapidité</span>
                <span>+{v.timeBonus}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#cdb48c]">Bonus vies restantes</span>
                <span>+{v.heartBonus}</span>
              </div>
              {v.perfectBasketBonus > 0 && (
                <div className="flex justify-between text-[#ffd86b]">
                  <span>Panier parfait !</span>
                  <span>+{v.perfectBasketBonus}</span>
                </div>
              )}
              <div className="flex justify-between pt-1.5 mt-1 border-t border-[#5c402a] text-base font-bold text-[#fff8e7]">
                <span>Score cumulé</span>
                <span>{v.cumulativeScore}</span>
              </div>
            </div>

            <ScoreRegistrationBox
              playerName={hud.playerName}
              currentRunId={hud.currentRunId}
              leaderboard={hud.leaderboard}
              onSaveRunWithName={onSaveRunWithName}
              onOpenLeaderboard={() => setLeaderboardOpen(true)}
            />

            <div className="flex flex-col gap-2">
              <button
                type="button"
                data-start="true"
                onClick={onNextLevel}
                className="retro-btn-primary font-retro text-sm py-3 rounded-md cursor-pointer whitespace-nowrap"
              >
                Niveau suivant (Niv. {v.levelCleared + 1})
              </button>
              <button
                type="button"
                onClick={onReturnTitle}
                className="retro-btn-secondary font-retro text-xs py-2.5 rounded-md cursor-pointer whitespace-nowrap"
              >
                Écran titre
              </button>
            </div>
          </div>
        </div>

        {leaderboardOpen && (
          <LeaderboardModal
            entries={hud.leaderboard}
            highlightRunId={hud.currentRunId}
            onClose={() => setLeaderboardOpen(false)}
          />
        )}
      </>
    );
  }

  // 4. GAME OVER (DEFEAT) MODAL
  if (hud.phase === 'defeat' && hud.defeat) {
    const d = hud.defeat;
    return (
      <>
        <div
          className="fixed inset-0 z-20 flex items-center justify-center p-4 bg-black/72 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="defeat-title"
        >
          <div className="retro-frame rounded-md w-full max-w-md p-6 flex flex-col gap-4 text-center border-[#b83227]">
            <div>
              <h2 id="defeat-title" className="font-retro text-xl sm:text-2xl text-[#ff6b57] hud-stroke">
                ATTRAPÉE PAR LE LOUP !
              </h2>
              <p className="text-sm text-[#e3cbb0] mt-1">
                Niveau {d.levelReached} · {d.levelName}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 py-2.5 border-y border-[#5c402a]">
              <div className="flex flex-col">
                <span className="font-retro text-[10px] text-[#cfa976]">SCORE</span>
                <span className="font-score text-lg font-bold text-[#fff8e7]">{d.score}</span>
              </div>
              <div className="flex flex-col">
                <span className="font-retro text-[10px] text-[#cfa976]">POMMES</span>
                <span className="font-score text-lg font-bold text-[#fff8e7]">
                  {d.applesCollected}/{d.totalApples}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-retro text-[10px] text-[#cfa976]">MAISON</span>
                <span className="font-score text-lg font-bold text-[#f7d47c]">à {d.distanceToCottage}m</span>
              </div>
            </div>

            <ScoreRegistrationBox
              playerName={hud.playerName}
              currentRunId={hud.currentRunId}
              leaderboard={hud.leaderboard}
              onSaveRunWithName={onSaveRunWithName}
              onOpenLeaderboard={() => setLeaderboardOpen(true)}
            />

            <div className="flex flex-col gap-2">
              <button
                type="button"
                data-start="true"
                onClick={onRestart}
                className="retro-btn-primary font-retro text-sm py-3 rounded-md cursor-pointer whitespace-nowrap"
              >
                Réessayer
              </button>
              <button
                type="button"
                onClick={onReturnTitle}
                className="retro-btn-secondary font-retro text-xs py-2.5 rounded-md cursor-pointer whitespace-nowrap"
              >
                Écran titre
              </button>
            </div>
          </div>
        </div>

        {leaderboardOpen && (
          <LeaderboardModal
            entries={hud.leaderboard}
            highlightRunId={hud.currentRunId}
            onClose={() => setLeaderboardOpen(false)}
          />
        )}
      </>
    );
  }

  return null;
};
