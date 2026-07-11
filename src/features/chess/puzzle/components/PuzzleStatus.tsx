import type { PuzzleFeedback } from '../types';

const COPY: Record<PuzzleFeedback, { text: string; color: string }> = {
  idle: { text: 'Find the best move.', color: '#7a8074' },
  'correct-step': { text: 'Correct — keep going.', color: '#9ecb72' },
  wrong: { text: 'Not quite. Try a different move.', color: '#ff6b6b' },
  solved: { text: 'Solved!', color: '#9ecb72' },
  failed: { text: "That wasn't the full solution.", color: '#ff6b6b' },
};

export function PuzzleStatus({
  feedback,
  inCheck,
  rating,
  newRating,
  userColor,
}: {
  feedback: PuzzleFeedback;
  inCheck: boolean;
  rating?: number;
  newRating: number | null;
  userColor: 'white' | 'black';
}) {
  const { text, color } = COPY[feedback];
  return (
    <div
      className="flex flex-col gap-1 rounded-xl px-[18px] py-3"
      style={{ width: 'calc(8 * var(--sq) + 22px)', background: 'rgba(26,29,23,0.80)', border: '1px solid rgba(238,238,210,0.09)' }}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span
            className="flex h-6 w-6 items-center justify-center rounded-full text-[14px]"
            style={{ background: userColor === 'white' ? '#eeeed2' : '#1a1a1a' }}
          >
            {userColor === 'white' ? '♔' : '♚'}
          </span>
          <span className="text-[11px] text-[#7a8074]">You're playing {userColor}</span>
        </div>
        {typeof rating === 'number' && <span className="text-[11px] text-[#7a8074]">Puzzle rating {rating}</span>}
      </div>
      <span className="text-[13px] font-medium" style={{ color }}>
        {inCheck && feedback === 'idle' ? 'Check! Find the best move.' : text}
      </span>
      {newRating !== null && (
        <span className="text-[11px] text-[#7a8074]">Your puzzle rating is now {newRating}.</span>
      )}
    </div>
  );
}
