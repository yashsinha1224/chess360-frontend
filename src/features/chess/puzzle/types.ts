export type Puzzle = {
  id: string;
  fen: string;
  moves: string; // space-separated UCI moves — moves[0] is the opponent's auto-played setup move
  rating: number;
  themes: string;
};

export type PuzzleAttemptResult = {
  solved: boolean;
  puzzleRating: number;
};

export type PuzzleFeedback = 'idle' | 'correct-step' | 'wrong' | 'solved' | 'failed';
