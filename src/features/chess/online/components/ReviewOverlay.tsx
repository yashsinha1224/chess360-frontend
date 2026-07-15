import { Board } from '../../components/Board';
import type { MoveReview, MoveClassification } from '../hooks/useReview';

type ReviewData = {
  boards: any[][][];
  index: number;
  whiteName: string;
  blackName: string;
  winner: string | null;
  moveReviews: MoveReview[];
};

const CLASSIFICATION_STYLE: Record<MoveClassification, { label: string; color: string; bg: string }> = {
  blunder: { label: 'Blunder', color: '#ff6b6b', bg: 'rgba(255,107,107,0.16)' },
  mistake: { label: 'Mistake', color: '#e8a33d', bg: 'rgba(232,163,61,0.16)' },
  inaccuracy: { label: 'Inaccuracy', color: '#e0d16b', bg: 'rgba(224,209,107,0.16)' },
  good: { label: 'Good', color: '#a8b0a2', bg: 'rgba(168,176,162,0.12)' },
  excellent: { label: 'Excellent', color: '#86a862', bg: 'rgba(134,168,98,0.18)' },
};

// Eval comes back in centipawns from White's fixed perspective. Clamp
// the bar's display range so one huge swing (a hung queen, say) doesn't
// flatten the bar for every other position in the game.
const EVAL_CLAMP = 800;

function evalToBarPercent(cp: number): number {
  const clamped = Math.max(-EVAL_CLAMP, Math.min(EVAL_CLAMP, cp));
  return 50 + (clamped / EVAL_CLAMP) * 50; // 0..100, 50 = balanced
}

function formatEval(cp: number): string {
  const pawns = cp / 100;
  const sign = pawns > 0 ? '+' : '';
  return `${sign}${pawns.toFixed(2)}`;
}

export function ReviewOverlay({
  review,
  onPrev,
  onNext,
  onJump,
  onExit,
}: {
  review: ReviewData;
  onPrev: () => void;
  onNext: () => void;
  onJump: (index: number) => void;
  onExit: () => void;
}) {
  // moveReviews[i] describes the move that produced boards[i + 1], so
  // the move behind the CURRENT board is at index-1 (index 0 is the
  // untouched starting position, before any move has been played).
  const currentMoveReview = review.index > 0 ? review.moveReviews[review.index - 1] : null;
  const evalCp = currentMoveReview ? currentMoveReview.evalAfter : 0;
  const barPercent = evalToBarPercent(evalCp);
  const badgeStyle = currentMoveReview ? CLASSIFICATION_STYLE[currentMoveReview.classification] : null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-[rgba(20,24,16,0.92)] font-['Georgia',serif] backdrop-blur-[6px]">
      <div className="text-center">
        <div className="mb-1 text-base text-[#eeeed2]">
          {review.whiteName} <span className="text-xs text-[#7a8074]">(white)</span> vs {review.blackName}{' '}
          <span className="text-xs text-[#7a8074]">(black)</span>
        </div>
        <div className="text-xs text-[#7a8074]">
          {review.winner ? `Result: ${review.winner}` : 'In progress'} — ply {review.index} / {review.boards.length - 1}
        </div>
      </div>

      {review.moveReviews.length > 0 && (
        <div className="flex w-[340px] items-center gap-2.5">
          <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-[#2a2d24]">
            <div
              className="absolute inset-y-0 left-0 bg-[#eeeed2] transition-[width] duration-200"
              style={{ width: `${barPercent}%` }}
            />
          </div>
          <span className="w-12 shrink-0 text-right text-xs tabular-nums text-[#b0b8aa]">
            {review.index === 0 ? '0.00' : formatEval(evalCp)}
          </span>
        </div>
      )}

      {currentMoveReview && badgeStyle && (
        <div
          className="flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs"
          style={{ background: badgeStyle.bg, color: badgeStyle.color, border: `1px solid ${badgeStyle.color}33` }}
        >
          <span className="font-semibold tracking-wide">{badgeStyle.label}</span>
          <span className="text-[#eeeed2]">
            {currentMoveReview.color === 'white' ? 'White' : 'Black'} played {currentMoveReview.move}
          </span>
        </div>
      )}

      <Board board={review.boards[review.index]} interactive={false} />

      <div className="flex gap-3">
        <button
          className="rounded-[9px] border border-[rgba(238,238,210,0.13)] bg-[#32362c] px-5 py-2.5 text-sm text-[#eeeed2] transition-colors hover:bg-[#3c4133] disabled:cursor-not-allowed disabled:opacity-30"
          disabled={review.index === 0}
          onClick={onPrev}
        >
          ← Prev
        </button>
        <button
          className="rounded-[9px] border border-[rgba(238,238,210,0.13)] bg-[#32362c] px-5 py-2.5 text-sm text-[#eeeed2] transition-colors hover:bg-[#3c4133] disabled:cursor-not-allowed disabled:opacity-30"
          disabled={review.index === review.boards.length - 1}
          onClick={onNext}
        >
          Next →
        </button>
        <button
          className="rounded-[9px] border-none bg-[#769656] px-5 py-2.5 text-sm text-white transition-colors hover:bg-[#86a862]"
          onClick={onExit}
        >
          Exit
        </button>
      </div>

      {review.moveReviews.length > 0 && (
        <div className="flex max-w-[420px] flex-wrap justify-center gap-1.5 px-4">
          {review.moveReviews.map((mr, i) => {
            const boardIndex = i + 1;
            const isActive = boardIndex === review.index;
            const chipStyle = CLASSIFICATION_STYLE[mr.classification];
            return (
              <button
                key={mr.number}
                onClick={() => onJump(boardIndex)}
                className="rounded-md px-1.5 py-0.5 text-[10px] transition-opacity"
                style={{
                  background: isActive ? chipStyle.color : 'transparent',
                  color: isActive ? '#1a1d17' : chipStyle.color,
                  border: `1px solid ${chipStyle.color}55`,
                  opacity: isActive ? 1 : 0.75,
                }}
                title={`${chipStyle.label} (${formatEval(mr.evalAfter)})`}
              >
                {mr.number}. {mr.move}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}