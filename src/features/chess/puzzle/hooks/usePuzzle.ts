'use client';
import { useCallback, useState } from 'react';
import { boardFromFEN } from '../../helpers/fen';
import { applyUciMove, uciFromMove } from '../../helpers/moveApply';
import { getSafeLegalMoves, isKingInCheck } from '../../helpers/gamehelp';
import { fetchNextPuzzle, submitPuzzleAttempt } from '../../../../lib/api';
import type { BoardSquare } from '../../types/classic';
import type { Puzzle, PuzzleFeedback } from '../types';

export function usePuzzle(token: string | null) {
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [board, setBoard] = useState<BoardSquare[][]>([]);
  const [userColor, setUserColor] = useState<'white' | 'black'>('white');
  const [solution, setSolution] = useState<string[]>([]);
  const [played, setPlayed] = useState<string[]>([]);
  const [selected, setSelected] = useState<BoardSquare | null>(null);
  const [legalMoves, setLegalMoves] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<PuzzleFeedback>('idle');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newRating, setNewRating] = useState<number | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: BoardSquare; to: BoardSquare } | null>(null);
  const [promotionVisible, setPromotionVisible] = useState(false);

  const finish = useCallback(
    async (finalMoves: string[], p: Puzzle) => {
      if (!token) return;
      try {
        const res = await submitPuzzleAttempt(token, p.id, finalMoves);
        setNewRating(res.puzzleRating);
        setFeedback(res.solved ? 'solved' : 'failed');
      } catch {
        setError('Could not submit your attempt.');
      }
    },
    [token]
  );

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    setFeedback('idle');
    setNewRating(null);
    try {
      const p: Puzzle = await fetchNextPuzzle(token);
      const parts = p.moves.trim().split(/\s+/);
      const setupMove = parts[0];
      const rest = parts.slice(1);

      const { board: startBoard, turn: fenTurn } = boardFromFEN(p.fen);
      const boardAfterSetup = applyUciMove(startBoard, setupMove);

      setPuzzle(p);
      setBoard(boardAfterSetup);
      setUserColor(fenTurn === 'white' ? 'black' : 'white');
      setSolution(rest);
      setPlayed([]);
      setSelected(null);
      setLegalMoves([]);
    } catch {
      setError('Could not load a puzzle. Try again in a moment.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  const commitMove = useCallback(
    (fromPos: string, toPos: string, promo?: string) => {
      if (!puzzle) return;
      const uci = uciFromMove(fromPos, toPos, promo);
      const expected = solution[played.length];

      if (uci !== expected) {
        setFeedback('wrong');
        setSelected(null);
        setLegalMoves([]);
        return;
      }

      let nextBoard = applyUciMove(board, uci);
      let nextPlayed = [...played, uci];
      setFeedback('correct-step');

      // Auto-play the opponent's forced reply, if the line continues.
      if (nextPlayed.length < solution.length) {
        const reply = solution[nextPlayed.length];
        nextBoard = applyUciMove(nextBoard, reply);
        nextPlayed = [...nextPlayed, reply];
      }

      setBoard(nextBoard);
      setPlayed(nextPlayed);
      setSelected(null);
      setLegalMoves([]);

      if (nextPlayed.length >= solution.length) {
        void finish(nextPlayed, puzzle);
      }
    },
    [board, played, solution, puzzle, finish]
  );

  const handleSquarePress = useCallback(
    (row: number, col: number) => {
      if (!puzzle || feedback === 'solved' || feedback === 'failed') return;
      // Board.tsx renders (and reports click indices for) the *flipped*
      // display grid when userColor === 'black' — convert back to real
      // board coordinates before touching `board` directly.
      const dr = userColor === 'black' ? 7 - row : row;
      const dc = userColor === 'black' ? 7 - col : col;
      const square = board[dr][dc];

      if (!selected) {
        if (square.piece?.color === userColor) {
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
          commitMove(selected.position, square.position);
        }
      } else if (square.piece?.color === userColor) {
        setSelected(square);
        setLegalMoves(getSafeLegalMoves(square, board));
      } else {
        setSelected(null);
        setLegalMoves([]);
      }
    },
    [board, selected, legalMoves, userColor, puzzle, feedback, commitMove]
  );

  const confirmPromotion = useCallback(
    (type: 'q' | 'r' | 'b' | 'n') => {
      setPromotionVisible(false);
      if (pendingPromotion) commitMove(pendingPromotion.from.position, pendingPromotion.to.position, type);
      setPendingPromotion(null);
    },
    [pendingPromotion, commitMove]
  );

  const inCheck = board.length > 0 ? isKingInCheck(userColor, board) : false;

  return {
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
    progress: { played: played.length, total: solution.length },
    promotionVisible,
    pendingPromotionColor: pendingPromotion?.from.piece?.color ?? null,
    load,
    handleSquarePress,
    confirmPromotion,
  };
}
