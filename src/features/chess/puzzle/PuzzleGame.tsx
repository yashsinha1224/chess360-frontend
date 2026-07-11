'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '../online/hooks/useAuth';
import { usePuzzle } from './hooks/usePuzzle';
import { Board } from '../components/Board';
import { PromotionModal } from '../components/PromotionModal';
import { PuzzleStatus } from './components/PuzzleStatus';
import { MobileWall } from '../components/MobileWall';

export function PuzzleGame() {
  const { token, authChecked, login } = useAuth();
  const {
    puzzle,
    board,
    userColor,
    selected,
    legalMoves,
    feedback,
    loading,
    error,
    newRating,
    inCheck,
    promotionVisible,
    pendingPromotionColor,
    load,
    handleSquarePress,
    confirmPromotion,
  } = usePuzzle(token);

  useEffect(() => {
    if (token) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#2a2d24]">
        <span className="font-['Georgia',serif] text-sm text-[#7a8074]">Loading...</span>
      </div>
    );
  }

  if (!token) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#2a2d24] p-8 font-['Georgia',serif]">
        <div className="w-[340px] rounded-2xl border border-[rgba(238,238,210,0.13)] bg-[#32362c] p-[2.25rem_2.5rem] text-center">
          <div className="mb-3 text-[52px]">♟</div>
          <h2 className="m-0 mb-1.5 text-[22px] font-normal tracking-wide text-[#eeeed2]">Puzzles</h2>
          <p className="mb-8 mt-1.5 text-[13px] text-[#7a8074]">Sign in to train tactics</p>
          <button
            className="w-full cursor-pointer rounded-[9px] border-none bg-[#769656] py-[13px] font-['Georgia',serif] text-sm font-semibold tracking-widest text-white transition-colors hover:bg-[#86a862]"
            onClick={login}
          >
            Sign in with Google
          </button>
          <Link href="/" className="mt-5 block text-[13px] text-[#5a6254] transition-colors hover:text-[#9aa090]">
            ← Back to menu
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <MobileWall />
      <div className="chess-root flex min-h-screen flex-col items-center justify-center gap-4 bg-[#9AA0A6] p-4 font-['Georgia',serif]">
      <PuzzleStatus feedback={feedback} inCheck={inCheck} rating={puzzle?.rating} newRating={newRating} userColor={userColor} />

      {loading || !puzzle ? (
        <div className="flex h-[calc(8*var(--sq))] w-[calc(8*var(--sq))] items-center justify-center text-sm text-[#3a3f34]">
          {error ?? 'Loading puzzle...'}
        </div>
      ) : (
        <Board
          board={board}
          flipped={userColor === 'black'}
          selected={selected?.position ?? null}
          legalMoves={legalMoves}
          onSquarePress={handleSquarePress}
          interactive={feedback !== 'solved' && feedback !== 'failed'}
        />
      )}

      <div className="flex gap-3">
        <button
          className="rounded-[9px] border-none bg-[#769656] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#86a862]"
          onClick={load}
        >
          {feedback === 'solved' || feedback === 'failed' ? 'Next puzzle' : 'Skip puzzle'}
        </button>
        <Link
          href="/"
          className="flex items-center px-2 text-[13px] text-[#3a3f34] transition-colors hover:text-[#1a1d18]"
        >
          ← Back to menu
        </Link>
      </div>

      {promotionVisible && <PromotionModal color={pendingPromotionColor} onPick={confirmPromotion} />}
      </div>
    </>
  );
}
