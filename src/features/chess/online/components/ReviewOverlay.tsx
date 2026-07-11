import { Board } from '../../components/Board';

type ReviewData = {
  boards: any[][][];
  index: number;
  whiteName: string;
  blackName: string;
  winner: string | null;
};

export function ReviewOverlay({
  review,
  onPrev,
  onNext,
  onExit,
}: {
  review: ReviewData;
  onPrev: () => void;
  onNext: () => void;
  onExit: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 bg-[rgba(20,24,16,0.92)] font-['Georgia',serif] backdrop-blur-[6px]">
      <div className="text-center">
        <div className="mb-1 text-base text-[#eeeed2]">
          {review.whiteName} <span className="text-xs text-[#7a8074]">(white)</span> vs {review.blackName}{' '}
          <span className="text-xs text-[#7a8074]">(black)</span>
        </div>
        <div className="text-xs text-[#7a8074]">
          {review.winner ? `Result: ${review.winner}` : 'In progress'} — ply {review.index} / {review.boards.length - 1}
        </div>
      </div>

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
    </div>
  );
}
