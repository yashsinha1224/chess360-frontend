'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { initializeBoard } from '../../helpers/initializeBoard';
import { getSafeLegalMoves, isKingInCheck, hasLegalMoves } from '../../helpers/gamehelp';
import { applyRawMove } from '../../helpers/moveApply';
import type { BoardSquare, Piece } from '../../types/classic';
import type { GameResult } from '../../types';

type CapturedPiece = Exclude<Piece, null>;

const START_SECONDS = 300; // 5 minutes per side, same default as Chessboard1.tsx

export function useOfflineGame() {
  const [board, setBoard] = useState<BoardSquare[][]>(() => initializeBoard());
  const [selected, setSelected] = useState<BoardSquare | null>(null);
  const [legalMoves, setLegalMoves] = useState<string[]>([]);
  const [turn, setTurn] = useState<'white' | 'black'>('white');
  const [whiteCaptured, setWhiteCaptured] = useState<CapturedPiece[]>([]);
  const [blackCaptured, setBlackCaptured] = useState<CapturedPiece[]>([]);
  const [result, setResult] = useState<GameResult>(null);
  const [whiteTime, setWhiteTime] = useState(START_SECONDS);
  const [blackTime, setBlackTime] = useState(START_SECONDS);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: BoardSquare; to: BoardSquare } | null>(null);
  const [promotionVisible, setPromotionVisible] = useState(false);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  // Clock: same 1s tick pattern as Chessboard1.tsx, restarted whenever the
  // side to move changes, stopped for good once the game has a result.
  useEffect(() => {
    if (result) {
      clearTimer();
      return;
    }
    clearTimer();
    timerRef.current = setInterval(() => {
      if (turn === 'white') {
        setWhiteTime(prev => {
          if (prev <= 1) {
            clearTimer();
            setResult('Black wins');
            return 0;
          }
          return prev - 1;
        });
      } else {
        setBlackTime(prev => {
          if (prev <= 1) {
            clearTimer();
            setResult('White wins');
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return clearTimer;
  }, [turn, result, clearTimer]);

  const move = useCallback(
    (from: BoardSquare, to: BoardSquare, promotionType?: string) => {
      const toCol = to.position.charCodeAt(0) - 97;
      const toRow = 8 - parseInt(to.position[1]);
      const captured = board[toRow][toCol].piece;

      const newBoard = applyRawMove(board, from.position, to.position, promotionType);
      const moved = newBoard[toRow][toCol].piece;

      if (captured && moved) {
        if (moved.color === 'white') setWhiteCaptured(p => [...p, captured]);
        else setBlackCaptured(p => [...p, captured]);
      }

      const moverColor = moved?.color;
      const oppColor: 'white' | 'black' = moverColor === 'white' ? 'black' : 'white';

      if (isKingInCheck(oppColor, newBoard) && !hasLegalMoves(oppColor, newBoard)) {
        setResult(moverColor === 'white' ? 'White wins' : 'Black wins');
      } else if (!isKingInCheck(oppColor, newBoard) && !hasLegalMoves(oppColor, newBoard)) {
        setResult('draw');
      }

      setBoard(newBoard);
      setSelected(null);
      setLegalMoves([]);
      setTurn(oppColor);
    },
    [board]
  );

  const handleSquarePress = useCallback(
    (row: number, col: number) => {
      if (result) return;
      const square = board[row][col];

      if (!selected) {
        if (square.piece?.color === turn) {
          setSelected(square);
          setLegalMoves(getSafeLegalMoves(square, board));
        }
        return;
      }

      if (legalMoves.includes(square.position)) {
        const isPromo =
          selected.piece?.type === 'p' &&
          ((selected.piece.color === 'white' && 8 - parseInt(square.position[1]) === 0) ||
            (selected.piece.color === 'black' && 8 - parseInt(square.position[1]) === 7));
        if (isPromo) {
          setPendingPromotion({ from: selected, to: square });
          setPromotionVisible(true);
          setSelected(null);
          setLegalMoves([]);
        } else {
          move(selected, square);
        }
      } else if (square.piece?.color === turn) {
        setSelected(square);
        setLegalMoves(getSafeLegalMoves(square, board));
      } else {
        setSelected(null);
        setLegalMoves([]);
      }
    },
    [board, selected, legalMoves, turn, result, move]
  );

  const confirmPromotion = useCallback(
    (type: 'q' | 'r' | 'b' | 'n') => {
      setPromotionVisible(false);
      if (pendingPromotion) move(pendingPromotion.from, pendingPromotion.to, type);
      setPendingPromotion(null);
    },
    [pendingPromotion, move]
  );

  const resetGame = useCallback(() => {
    setBoard(initializeBoard());
    setSelected(null);
    setLegalMoves([]);
    setTurn('white');
    setWhiteCaptured([]);
    setBlackCaptured([]);
    setResult(null);
    setWhiteTime(START_SECONDS);
    setBlackTime(START_SECONDS);
    setPendingPromotion(null);
    setPromotionVisible(false);
  }, []);

  return {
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
    pendingPromotionColor: pendingPromotion?.from.piece?.color ?? null,
    handleSquarePress,
    confirmPromotion,
    resetGame,
  };
}
