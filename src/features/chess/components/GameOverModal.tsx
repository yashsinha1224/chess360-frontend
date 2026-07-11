import type { GameResult } from '../types';
import type { ReactNode } from 'react';

export function GameOverModal({
  result,
  onPlayAgain,
  extraAction,
}: {
  result: GameResult;
  onPlayAgain: () => void;
  extraAction?: ReactNode;
}) {
  if (!result) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(20,24,16,0.85)] backdrop-blur-[6px]">
      <div
        className="w-[360px] rounded-2xl border border-[rgba(238,238,210,0.13)] bg-[#2a2e24] p-[2.5rem_2.75rem] text-center"
        style={{ boxShadow: '0 32px 80px rgba(0,0,0,0.7)' }}
      >
        <div className="mb-5 text-[64px] leading-none">
          {result === 'draw' ? '🤝' : result === 'White wins' ? '♔' : '♚'}
        </div>
        <h2 className="m-0 mb-2 text-2xl font-normal tracking-wide text-[#eeeed2]">
          {result === 'draw' ? "It's a Draw" : result === 'White wins' ? 'White Wins' : 'Black Wins'}
        </h2>
        <p className="mb-8 mt-1 text-[13px] leading-relaxed text-[#7a8074]">
          {result === 'draw'
            ? 'Neither side has legal moves — stalemate.'
            : `Checkmate! The ${result === 'White wins' ? 'white' : 'black'} pieces claim victory.`}
        </p>
        <div className="mb-7 h-px w-full" style={{ background: 'rgba(238,238,210,0.08)' }} />
        <button
          className="mb-3 w-full cursor-pointer rounded-[10px] border-none bg-[#769656] py-[13px] text-sm font-semibold tracking-widest text-white transition-colors hover:bg-[#86a862]"
          onClick={onPlayAgain}
        >
          Play Again
        </button>
        {extraAction}
      </div>
    </div>
  );
}
