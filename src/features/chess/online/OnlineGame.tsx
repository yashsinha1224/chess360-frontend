'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useAuth } from './hooks/useAuth';
import { useOnlineGame } from './hooks/useOnlineGame';
import { useReview } from './hooks/useReview';
import { PlayerStrip } from './components/PlayerStrip';
import { ChatPanel } from './components/ChatPanel';
import { ReviewOverlay } from './components/ReviewOverlay';
import { Board } from '../components/Board';
import { PromotionModal } from '../components/PromotionModal';
import { GameOverModal } from '../components/GameOverModal';
import { MobileWall } from '../components/MobileWall';

export function OnlineGame() {
  const { token, authChecked, authError, login, logout } = useAuth();
  const [modalVisible, setModalVisible] = useState(true);

  const {
    board,
    selectedSquare,
    legalMoves,
    myColor,
    isConnected,
    isMyTurn,
    status,
    promotionVisible,
    pendingPromotion,
    whiteCaptured,
    blackCaptured,
    gameState,
    opponentName,
    gameIdRef,
    connectWebSocket,
    handleManualReconnect,
    handleSquarePress,
    confirmPromotion,
    disconnect,
  } = useOnlineGame(token);

  const { review, loading: reviewLoading, error: reviewError, enterReview, step, jumpTo, exitReview } = useReview(token);

  const handleLogout = () => {
    disconnect();
    logout();
    setModalVisible(true);
  };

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
          <h2 className="m-0 mb-1.5 text-[22px] font-normal tracking-wide text-[#eeeed2]">Chess Online</h2>
          <p className="mb-8 mt-1.5 text-[13px] text-[#7a8074]">Sign in to find a match</p>
          {authError && <p className="mb-4 text-xs text-[#ff6b6b]">Sign-in failed: {authError}</p>}
          <button
            className="flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-[9px] border-none bg-[#769656] py-[13px] font-['Georgia',serif] text-sm font-semibold tracking-widest text-white transition-colors hover:bg-[#86a862]"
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
      <div className="chess-root flex min-h-screen items-center justify-center bg-[#9AA0A6] p-4 font-['Georgia',serif]">
      {modalVisible && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(36,40,30,0.80)] backdrop-blur-[5px]">
          <div className="w-[340px] rounded-2xl border border-[rgba(238,238,210,0.13)] bg-[#32362c] p-[2.25rem_2.5rem]">
            <div className="mb-8 text-center">
              <div className="mb-3 text-[52px]">♟</div>
              <h2 className="m-0 text-[22px] font-normal tracking-wide text-[#eeeed2]">Chess Online</h2>
              <p className="mb-0 mt-1.5 text-[13px] text-[#7a8074]">Ready to find a match</p>
            </div>
            <button
              className="mb-3 w-full cursor-pointer rounded-[9px] border-none bg-[#769656] py-[13px] font-['Georgia',serif] text-sm font-semibold tracking-widest text-white transition-colors hover:bg-[#86a862]"
              onClick={() => {
                setModalVisible(false);
                connectWebSocket();
              }}
            >
              Find Match
            </button>
            <Link
              href="/"
              className="block w-full py-2 text-center font-['Georgia',serif] text-[13px] text-[#5a6254] transition-colors hover:text-[#9aa090]"
            >
              Back to menu
            </Link>
            <button
              className="w-full cursor-pointer border-none bg-transparent py-2 font-['Georgia',serif] text-[13px] text-[#5a6254] transition-colors hover:text-[#9aa090]"
              onClick={handleLogout}
            >
              Sign out
            </button>
          </div>
        </div>
      )}

      {promotionVisible && (
        <PromotionModal color={pendingPromotion?.from.piece?.color ?? null} onPick={confirmPromotion} />
      )}

      {gameState && (
        <GameOverModal
          result={gameState}
          onPlayAgain={() => setModalVisible(true)}
          extraAction={
            <button
              className="w-full cursor-pointer border-none bg-transparent py-2 text-[13px] text-[#5a6254] transition-colors hover:text-[#9aa090] disabled:cursor-not-allowed disabled:opacity-40"
              onClick={() => enterReview(gameIdRef.current)}
              disabled={reviewLoading}
            >
              {reviewLoading ? 'Loading...' : 'Review Board'}
            </button>
          }
        />
      )}
      {gameState && reviewError && <p className="text-[11px] text-[#ff6b6b]">{reviewError}</p>}

      {review && (
        <ReviewOverlay review={review} onPrev={() => step(-1)} onNext={() => step(1)} onJump={jumpTo} onExit={exitReview} />
      )}

      <div className="flex w-full max-w-[1440px] items-stretch gap-4" style={{ height: 'calc(100vh - 32px)' }}>
        <div className="flex min-w-0 flex-1 flex-col items-center justify-center gap-2.5">
          <PlayerStrip
            name={opponentName}
            color={myColor === 'white' ? 'black' : myColor === 'black' ? 'white' : null}
            captured={myColor === 'white' ? blackCaptured : whiteCaptured}
            isOpponent
            isMyTurn={isMyTurn}
            isConnected={isConnected}
          />

          <Board
            board={board}
            flipped={myColor === 'black'}
            selected={selectedSquare?.position ?? null}
            legalMoves={legalMoves}
            onSquarePress={handleSquarePress}
            interactive={!gameState}
          />

          <PlayerStrip
            name="You"
            color={myColor}
            captured={myColor === 'white' ? whiteCaptured : blackCaptured}
            isOpponent={false}
            isMyTurn={isMyTurn}
            isConnected={isConnected}
          />

          {!isConnected && !modalVisible && !gameState && !review && (
            <button
              className="rounded-[9px] border-none bg-[#769656] py-3 font-['Georgia',serif] text-sm font-semibold text-white transition-colors hover:bg-[#86a862]"
              style={{ width: 'calc(8 * var(--sq) + 22px)' }}
              onClick={handleManualReconnect}
            >
              Reconnect
            </button>
          )}
        </div>

        <div className="chess-right-panel flex w-[270px] shrink-0 flex-col gap-3">
          <div className="rounded-xl px-[18px] py-[13px]" style={{ background: 'rgba(26,29,23,0.80)', border: '1px solid rgba(238,238,210,0.09)' }}>
            <div className="flex items-center gap-2.5">
              <div
                className="h-[9px] w-[9px] shrink-0 rounded-full"
                style={{ background: isConnected ? '#769656' : '#b04848', boxShadow: isConnected ? '0 0 8px rgba(118,150,86,0.65)' : 'none' }}
              />
              <span className="flex-1 text-[13px] text-[#b0b8aa]">{status}</span>
              <button
                className="cursor-pointer border-none bg-transparent font-['Georgia',serif] text-[11px] text-[#5a6254] transition-colors hover:text-[#9aa090]"
                onClick={handleLogout}
              >
                Sign out
              </button>
            </div>
          </div>

          <ChatPanel />

          <button
            className="w-full cursor-pointer rounded-xl px-4 py-3.5 text-center font-['Georgia',serif] text-sm text-[#a8b0a2] transition-all duration-150 enabled:hover:text-[#eeeed2] disabled:cursor-not-allowed disabled:opacity-40"
            style={{ background: 'rgba(26,29,23,0.80)', border: '1px solid rgba(238,238,210,0.12)' }}
            disabled={!isConnected || !!gameState}
          >
            ½&nbsp;&nbsp;Offer Draw
          </button>
        </div>
      </div>
      </div>
    </>
  );
}