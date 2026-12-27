import React from 'react';
import type { LeaderboardEntry } from '../game/leaderboard';
import { PixelAppleIcon, TrophyIcon } from './RetroIcons';

interface LeaderboardTableProps {
  entries: LeaderboardEntry[];
  highlightRunId?: string;
  maxRows?: number;
}

export const LeaderboardTable: React.FC<LeaderboardTableProps> = ({
  entries,
  highlightRunId,
  maxRows = 10,
}) => {
  const visible = entries.slice(0, maxRows);

  if (visible.length === 0) {
    return (
      <div className="py-6 text-center text-sm text-[#cdb48c]">
        Aucun score enregistré pour le moment. Entrez votre nom et lancez une partie !
      </div>
    );
  }

  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-[#5c402a] font-retro text-[10px] text-[#cfa976]">
            <th className="py-2 pr-2 w-10">#</th>
            <th className="py-2 pr-2">JOUEUR</th>
            <th className="py-2 px-2 text-right">NIV.</th>
            <th className="py-2 px-2 text-right hidden sm:table-cell">POMMES</th>
            <th className="py-2 pl-2 text-right">SCORE</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#3c2a1d]">
          {visible.map((entry, idx) => {
            const rank = idx + 1;
            const isHighlighted = highlightRunId && entry.id === highlightRunId;
            const rankColor =
              rank === 1
                ? 'text-[#ffd86b]'
                : rank === 2
                  ? 'text-[#dce3eb]'
                  : rank === 3
                    ? 'text-[#e39e68]'
                    : 'text-[#a8906e]';

            return (
              <tr
                key={entry.id}
                className={
                  isHighlighted
                    ? 'bg-[#6b201c]/55 text-[#fff8e7]'
                    : 'text-[#f2e4ca]'
                }
              >
                <td className={`py-2 pr-2 font-score font-bold ${rankColor}`}>
                  {rank}
                </td>
                <td className="py-2 pr-2 font-semibold max-w-[140px] truncate">
                  {entry.name}
                </td>
                <td className="py-2 px-2 text-right font-score text-xs text-[#dfc69c]">
                  Niv.{entry.level}
                </td>
                <td className="py-2 px-2 text-right font-score text-xs text-[#dfc69c] hidden sm:table-cell">
                  <span className="inline-flex items-center justify-end gap-1">
                    <PixelAppleIcon className="w-3.5 h-3.5" />
                    {entry.apples}
                  </span>
                </td>
                <td className="py-2 pl-2 text-right font-score font-bold text-[#fff8e7]">
                  {entry.score}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

interface LeaderboardModalProps {
  entries: LeaderboardEntry[];
  highlightRunId?: string;
  onClose: () => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  entries,
  highlightRunId,
  onClose,
}) => (
  <div
    className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/72"
    role="dialog"
    aria-modal="true"
    aria-labelledby="leaderboard-modal-title"
  >
    <div className="retro-frame rounded-md w-full max-w-md max-h-[88vh] p-6 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <TrophyIcon className="w-6 h-6 shrink-0" />
          <h2 id="leaderboard-modal-title" className="font-retro text-lg sm:text-xl text-[#ffd86b] hud-stroke">
            CLASSEMENT
          </h2>
        </div>
        <span className="font-score text-xs text-[#cdb48c]">Top 10</span>
      </div>

      <div className="overflow-y-auto max-h-[55vh] pr-1">
        <LeaderboardTable entries={entries} highlightRunId={highlightRunId} maxRows={10} />
      </div>

      <button
        type="button"
        onClick={onClose}
        className="retro-btn-secondary font-retro text-xs py-2.5 rounded-md cursor-pointer whitespace-nowrap"
      >
        Fermer
      </button>
    </div>
  </div>
);
