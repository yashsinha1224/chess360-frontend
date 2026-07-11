'use client';
import Link from 'next/link';
import { useOfflineGame } from './hooks/useOfflineGame';
import { ClockPanel } from './components/ClockPanel';
import { Board } from '../components/Board';
import { CapturedTray } from '../components/CapturedTray';
import { PromotionModal } from '../components/PromotionModal';
import { GameOverModal } from '../components/GameOverModal';
import { MobileWall } from '../components/MobileWall';

export function OfflineGame() {
  const {
    board,
    selected,
    legalMoves,
    turn,
    whiteCaptured,
    blackCaptured,
    result,
    whiteTime,
    blackTime,
    promotionVisible,
    pendingPromotionColor,
    handleSquarePress,
    confirmPromotion,
    resetGame,
  } = useOfflineGame();

  return (
    <>
      <MobileWall />
      <div className="chess-root flex min-h-screen flex-col items-center justify-center gap-4 bg-[#9AA0A6] p-4 font-['Georgia',serif]">
      <div className="flex items-center gap-3.5 rounded-xl px-[18px] py-3" style={{ width: 'calc(8 * var(--sq) + 22px)', background: 'rgba(26,29,23,0.80)' }}>
        <span className="text-[#e8e4d8] text-sm font-semibold">Black</span>
        <CapturedTray pieces={blackCaptured.map(p => ({ type: p.type, color: p.color }))} />
        <div className="ml-auto">
          <ClockPanel seconds={blackTime} active={turn === 'black' && !result} label="Black" />
        </div>
      </div>

      <Board
        board={board}
        selected={selected?.position ?? null}
        legalMoves={legalMoves}
        onSquarePress={handleSquarePress}
        interactive={!result}
      />

      <div className="flex items-center gap-3.5 rounded-xl px-[18px] py-3" style={{ width: 'calc(8 * var(--sq) + 22px)', background: 'rgba(26,29,23,0.80)' }}>
        <span className="text-[#e8e4d8] text-sm font-semibold">White</span>
        <CapturedTray pieces={whiteCaptured.map(p => ({ type: p.type, color: p.color }))} />
        <div className="ml-auto">
          <ClockPanel seconds={whiteTime} active={turn === 'white' && !result} label="White" />
        </div>
      </div>

      <Link
        href="/"
        className="text-[13px] text-[#3a3f34] transition-colors hover:text-[#1a1d18]"
      >
        ← Back to menu
      </Link>

      {promotionVisible && (
        <PromotionModal color={pendingPromotionColor} onPick={confirmPromotion} />
      )}

      <GameOverModal
        result={result}
        onPlayAgain={resetGame}
        extraAction={
          <Link
            href="/"
            className="block w-full py-2 text-center text-[13px] text-[#5a6254] transition-colors hover:text-[#9aa090]"
          >
            Back to menu
          </Link>
        }
      />
      </div>
    </>
  );
}
