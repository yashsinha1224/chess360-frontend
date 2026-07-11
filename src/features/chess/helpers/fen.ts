import type { BoardSquare, Piece } from '../types/classic';
import { BOARD_LIGHT, BOARD_DARK } from '../constants';

/**
 * Parses a FEN placement + active-color field into a BoardSquare grid.
 * Only used for puzzle mode, where the Go backend hands us a raw FEN string.
 * Castling rights / en-passant / halfmove fields are intentionally ignored —
 * puzzle positions are short forced sequences, not full games, so `hasMoved`
 * is set conservatively (true) to avoid offering castling that the FEN's
 * castling-rights field might actually disallow.
 */
export function boardFromFEN(fen: string): { board: BoardSquare[][]; turn: 'white' | 'black' } {
  const [placement, activeColor] = fen.trim().split(/\s+/);
  const rows = placement.split('/');
  const board: BoardSquare[][] = [];

  rows.forEach((rowStr, i) => {
    const row: BoardSquare[] = [];
    let col = 0;
    for (const ch of rowStr) {
      if (/\d/.test(ch)) {
        const empties = parseInt(ch, 10);
        for (let k = 0; k < empties; k++) {
          row.push(makeSquare(i, col, null));
          col++;
        }
      } else {
        row.push(makeSquare(i, col, makePiece(ch)));
        col++;
      }
    }
    board.push(row);
  });

  return { board, turn: activeColor === 'b' ? 'black' : 'white' };
}

function makePiece(ch: string): Piece {
  const color: 'white' | 'black' = ch === ch.toUpperCase() ? 'white' : 'black';
  switch (ch.toLowerCase()) {
    case 'p':
      return { type: 'p', color, hasMoved: true };
    case 'r':
      return { type: 'r', color, hasMoved: true };
    case 'n':
      return { type: 'n', color };
    case 'b':
      return { type: 'b', color };
    case 'q':
      return { type: 'q', color };
    case 'k':
      return { type: 'k', color, hasMoved: true, hasCastled: false, hasCheck: false };
    default:
      return null;
  }
}

function makeSquare(row: number, col: number, piece: Piece | null): BoardSquare {
  return {
    piece,
    position: `${String.fromCharCode(97 + col)}${8 - row}`,
    color: (row + col) % 2 === 0 ? BOARD_LIGHT : BOARD_DARK,
  };
}
