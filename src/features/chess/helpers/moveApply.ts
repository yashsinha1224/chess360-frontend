import type { BoardSquare, PawnPiece, RookPiece, KingPiece } from '../types/classic';

/**
 * Applies a from -> to (+ optional promotion) move to a board and returns a
 * new board. Pure/no side effects. This is the single source of truth for
 * "make this move on this board" — everything else (comma-format replay,
 * UCI-format puzzle moves, live play) should call through this.
 */
export function applyRawMove(
  board: BoardSquare[][],
  fromPos: string,
  toPos: string,
  promo?: string
): BoardSquare[][] {
  const newBoard = board.map(row => row.map(sq => ({ ...sq, piece: sq.piece ? { ...sq.piece } : null })));
  const fromCol = fromPos.charCodeAt(0) - 97;
  const fromRow = 8 - parseInt(fromPos[1]);
  const toCol = toPos.charCodeAt(0) - 97;
  const toRow = 8 - parseInt(toPos[1]);

  newBoard[toRow][toCol].piece = newBoard[fromRow][fromCol].piece;
  newBoard[fromRow][fromCol].piece = null;
  const moved = newBoard[toRow][toCol].piece;

  if (moved) {
    if (['p', 'r', 'k'].includes(moved.type)) {
      (moved as PawnPiece | RookPiece | KingPiece).hasMoved = true;
    }
    if (moved.type === 'p' && (toRow === 0 || toRow === 7)) {
      moved.type = (promo ?? 'q') as any;
    }
    if (moved.type === 'k') {
      const diff = toCol - fromCol;
      if (Math.abs(diff) === 2) {
        const rfc = diff > 0 ? 7 : 0;
        const rtc = diff > 0 ? toCol - 1 : toCol + 1;
        const rook = newBoard[fromRow][rfc].piece;
        if (rook) {
          newBoard[fromRow][rtc].piece = { ...rook };
          newBoard[fromRow][rfc].piece = null;
          (newBoard[fromRow][rtc].piece as RookPiece).hasMoved = true;
        }
        (moved as KingPiece).hasCastled = true;
      }
    }
  }
  return newBoard;
}

/** "e2,e4" or "e7,e8,q" — the wire format ChessOnline already uses for review replay. */
export function applyMoveToBoard(board: BoardSquare[][], moveStr: string): BoardSquare[][] {
  const [fromPos, toPos, promo] = moveStr.split(',');
  return applyRawMove(board, fromPos, toPos, promo);
}

export function buildReviewBoards(moves: string[], initializeBoard: () => BoardSquare[][]): BoardSquare[][][] {
  let board = initializeBoard();
  const boards: BoardSquare[][][] = [board];
  for (const mv of moves) {
    board = applyMoveToBoard(board, mv);
    boards.push(board);
  }
  return boards;
}

/** "e2e4" or "e7e8q" — the UCI format the Go puzzle backend speaks. */
export function applyUciMove(board: BoardSquare[][], uci: string): BoardSquare[][] {
  const fromPos = uci.slice(0, 2);
  const toPos = uci.slice(2, 4);
  const promo = uci.length > 4 ? uci[4] : undefined;
  return applyRawMove(board, fromPos, toPos, promo);
}

export function uciFromMove(fromPos: string, toPos: string, promo?: string): string {
  return `${fromPos}${toPos}${promo ?? ''}`;
}
