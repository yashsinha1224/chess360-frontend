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

type ReviewData = {
  boards: BoardSquare[][][];
  index: number;
  whiteName: string;
  blackName: string;
  winner: string | null;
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
        const res = await fetch(`${API_URL}/api/matches/${gameId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error(`request failed (${res.status})`);
        const data: MatchDetail = await res.json();
        const boards = buildReviewBoards(data.moves ?? [], initializeBoard);
        setReview({
          boards,
          index: boards.length - 1,
          whiteName: data.whiteName,
          blackName: data.blackName,
          winner: data.winner,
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

  const exitReview = useCallback(() => setReview(null), []);

  return { review, loading, error, enterReview, step, exitReview };
}
