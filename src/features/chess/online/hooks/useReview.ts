'use client';
import { useCallback, useState } from 'react';
import { initializeBoard } from '../../helpers/initializeBoard';
import { buildReviewBoards } from '../../helpers/moveApply';
import type { BoardSquare } from '../../types/classic';

const API_URL = process.env.NEXT_PUBLIC_API_URL;

type MatchDetail = {
  id: string;
  whiteId: string;
  whiteName: string;
  blackId: string;
  blackName: string;
  winner: string | null;
  status: string;
  moves: string[];
  startedAt: string;
  endedAt: string | null;
};

export type MoveClassification = 'blunder' | 'mistake' | 'inaccuracy' | 'good' | 'excellent';

export type MoveReview = {
  number: number;
  move: string;
  color: 'white' | 'black';
  evalBefore: number;
  evalAfter: number;
  deltaForMover: number;
  classification: MoveClassification;
};

type ReviewData = {
  boards: BoardSquare[][][];
  index: number;
  whiteName: string;
  blackName: string;
  winner: string | null;
  // One entry per ply, moveReviews[i] describes the move that produced
  // boards[i + 1]. Empty if the eval endpoint wasn't available -- board
  // replay still works fine without it.
  moveReviews: MoveReview[];
};

export function useReview(token: string | null) {
  const [review, setReview] = useState<ReviewData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enterReview = useCallback(
    async (gameId: string | null) => {
      if (!gameId || !token) {
        setError('No game to review yet.');
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const [matchRes, reviewRes] = await Promise.all([
          fetch(`${API_URL}/api/matches/${gameId}`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${API_URL}/api/matches/${gameId}/review`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        if (!matchRes.ok) throw new Error(`request failed (${matchRes.status})`);
        const data: MatchDetail = await matchRes.json();

        // Eval annotations are a layer on top of the board replay, not
        // a dependency of it -- if that endpoint 404s, isn't deployed
        // yet, or a move fails to parse server-side, still let the
        // person page through the boards with no scores rather than
        // blocking the whole review.
        let moveReviews: MoveReview[] = [];
        if (reviewRes.ok) {
          const reviewData = await reviewRes.json();
          moveReviews = reviewData.moves ?? [];
        } else {
          console.warn('eval review unavailable, showing boards only', reviewRes.status);
        }

        const boards = buildReviewBoards(data.moves ?? [], initializeBoard);
        setReview({
          boards,
          index: boards.length - 1,
          whiteName: data.whiteName,
          blackName: data.blackName,
          winner: data.winner,
          moveReviews,
        });
      } catch (e) {
        console.error('review fetch failed', e);
        setError('Could not load that game. It may not be saved yet — try again in a moment.');
      } finally {
        setLoading(false);
      }
    },
    [token]
  );

  const step = useCallback((delta: number) => {
    setReview(r => (r ? { ...r, index: Math.min(Math.max(r.index + delta, 0), r.boards.length - 1) } : r));
  }, []);

  const jumpTo = useCallback((index: number) => {
    setReview(r => (r ? { ...r, index: Math.min(Math.max(index, 0), r.boards.length - 1) } : r));
  }, []);

  const exitReview = useCallback(() => setReview(null), []);

  return { review, loading, error, enterReview, step, jumpTo, exitReview };
}