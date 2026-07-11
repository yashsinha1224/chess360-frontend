import { PawnPiece, KingPiece, KnightPiece, BoardSquare, QueenPiece, Piece, BishopPiece, RookPiece } from "../types/classic";



const getLegalMovesForSquare = (square: BoardSquare, board: BoardSquare[][]): string[] => {
  const piece = square.piece;
  const position = square.position;
  const colnum = position[0].charCodeAt(0) - 97;
  const rownum = 8 - parseInt(position[1]);
  const legal: string[] = [];

  if (!piece) return legal;

  const pos = (r: number, c: number) => `${String.fromCharCode(97 + c)}${8 - r}`;

  // ── Pawn ────────────────────────────────────────────────────────────────
  if (piece.type === 'p') {
    const pawn = piece as PawnPiece;
    const direction = piece.color === 'white' ? -1 : 1;

    // Double move on first move
    if (!pawn.hasMoved) {
      if (
        board[rownum + direction]?.[colnum]?.piece == null &&
        board[rownum + direction * 2]?.[colnum]?.piece == null
      ) {
        legal.push(pos(rownum + direction * 2, colnum));
      }
    }

    // Single step forward
    if (board[rownum + direction]?.[colnum]?.piece == null) {
      legal.push(pos(rownum + direction, colnum));
    }

    // Diagonal captures
    for (const dc of [-1, 1]) {
      const target = board[rownum + direction]?.[colnum + dc];
      if (target?.piece != null && target.piece.color !== piece.color) {
        legal.push(pos(rownum + direction, colnum + dc));
      }
    }
  }

  // ── Knight ───────────────────────────────────────────────────────────────
  if (piece.type === 'n') {
    const offsets: [number, number][] = [
      [-2, -1], [-2, 1],
      [-1, -2], [-1, 2],
      [1, -2],  [1, 2],
      [2, -1],  [2, 1],
    ];
    for (const [dr, dc] of offsets) {
      const nr = rownum + dr, nc = colnum + dc;
      if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
      const target = board[nr][nc].piece;
      if (target == null || target.color !== piece.color) {
        legal.push(pos(nr, nc));
      }
    }
  }

  // ── Bishop ───────────────────────────────────────────────────────────────
  if (piece.type === 'b') {
    const diagonals: [number, number][] = [[-1, 1], [-1, -1], [1, 1], [1, -1]];
    for (const [dr, dc] of diagonals) {
      for (let i = rownum + dr, j = colnum + dc; i >= 0 && i < 8 && j >= 0 && j < 8; i += dr, j += dc) {
        if (board[i][j].piece == null) {
          legal.push(pos(i, j));
        } else {
          if (board[i][j].piece?.color !== piece.color) legal.push(pos(i, j));
          break;
        }
      }
    }
  }

  // ── Rook ─────────────────────────────────────────────────────────────────
  if (piece.type === 'r') {
    const axes: [number, number][] = [[0, 1], [0, -1], [-1, 0], [1, 0]];
    for (const [dr, dc] of axes) {
      for (let i = rownum + dr, j = colnum + dc; i >= 0 && i < 8 && j >= 0 && j < 8; i += dr, j += dc) {
        if (board[i][j].piece == null) {
          legal.push(pos(i, j));
        } else {
          if (board[i][j].piece?.color !== piece.color) legal.push(pos(i, j));
          break;
        }
      }
    }
  }

  // ── Queen ────────────────────────────────────────────────────────────────
  if (piece.type === 'q') {
    const directions: [number, number][] = [
      [0, 1], [0, -1], [-1, 0], [1, 0],
      [-1, 1], [-1, -1], [1, 1], [1, -1],
    ];
    for (const [dr, dc] of directions) {
      for (let i = rownum + dr, j = colnum + dc; i >= 0 && i < 8 && j >= 0 && j < 8; i += dr, j += dc) {
        if (board[i][j].piece == null) {
          legal.push(pos(i, j));
        } else {
          if (board[i][j].piece?.color !== piece.color) legal.push(pos(i, j));
          break;
        }
      }
    }
  }

  // ── King ─────────────────────────────────────────────────────────────────
  if (piece.type === 'k') {
    const king = piece as KingPiece;

    // Regular one-square moves
    const offsets: [number, number][] = [
      [-1, 0], [1, 0], [0, -1], [0, 1],
      [-1, -1], [-1, 1], [1, -1], [1, 1],
    ];
    for (const [dr, dc] of offsets) {
      const nr = rownum + dr, nc = colnum + dc;
      if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
      const target = board[nr][nc].piece;
      if (target == null || target.color !== piece.color) {
        legal.push(pos(nr, nc));
      }
    }

    // Castling — only if king hasn't moved or castled
    if (!king.hasMoved && !king.hasCastled) {
      // Kingside (short) — king moves to col+2, rook at col+3
      if (colnum + 3 < 8) {
        const kingsideRook = board[rownum][colnum + 3].piece as RookPiece | null;
        if (
          kingsideRook?.type === 'r' &&
          !kingsideRook.hasMoved &&
          board[rownum][colnum + 1].piece == null &&
          board[rownum][colnum + 2].piece == null
        ) {
          legal.push(pos(rownum, colnum + 2));
        }
      }

      // Queenside (long) — king moves to col-2, rook at col-4
      if (colnum - 4 >= 0) {
        const queensideRook = board[rownum][colnum - 4].piece as RookPiece | null;
        if (
          queensideRook?.type === 'r' &&
          !queensideRook.hasMoved &&
          board[rownum][colnum - 1].piece == null &&
          board[rownum][colnum - 2].piece == null &&
          board[rownum][colnum - 3].piece == null
        ) {
          legal.push(pos(rownum, colnum - 2));
        }
      }
    }
  }

  return legal;
};

const isKingInCheck = (color: 'white' | 'black', board: BoardSquare[][]): boolean => {
  let kingPosition = '';
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 8; j++) {
      if (board[i][j].piece?.type === 'k' && board[i][j].piece?.color === color) {
        kingPosition = board[i][j].position;
        break;
      }
    }
    if (kingPosition) break;
  }
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 8; j++) {
      const sq = board[i][j];
      if (sq.piece && sq.piece.color !== color) {
        if (getLegalMovesForSquare(sq, board).includes(kingPosition)) return true;
      }
    }
  }
  return false;
};

const isMoveSafe = (from: BoardSquare, to: BoardSquare, board: BoardSquare[][]): boolean => {
  const simulatedBoard = board.map(row => row.map(square => ({ ...square })));
  const fromCol = from.position.charCodeAt(0) - 97;
  const fromRow = 8 - parseInt(from.position[1]);
  const toCol = to.position.charCodeAt(0) - 97;
  const toRow = 8 - parseInt(to.position[1]);

  simulatedBoard[toRow][toCol].piece = simulatedBoard[fromRow][fromCol].piece;
  simulatedBoard[fromRow][fromCol].piece = null;

  const myColor = from.piece?.color;
  if (!myColor) return false;
  return !isKingInCheck(myColor, simulatedBoard);
};

const hasLegalMoves = (color: 'white' | 'black', board: BoardSquare[][]): boolean => {
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 8; j++) {
      const square = board[i][j];
      if (square.piece?.color === color) {
        const moves = getLegalMovesForSquare(square, board);
        for (const movePos of moves) {
          const moveCol = movePos.charCodeAt(0) - 97;
          const moveRow = 8 - parseInt(movePos[1]);
          if (isMoveSafe(square, board[moveRow][moveCol], board)) return true;
        }
      }
    }
  }
  return false;
};

const isCheckmate = (color: 'white' | 'black', board: BoardSquare[][]): boolean => {
  if (!isKingInCheck(color, board)) return false;
  return !hasLegalMoves(color, board);
};

const isStalemate = (color: 'white' | 'black', board: BoardSquare[][]): boolean => {
  if (isKingInCheck(color, board)) return false;
  return !hasLegalMoves(color, board);
};


const executeCastling = (from: BoardSquare, to: BoardSquare, board: BoardSquare[][]): BoardSquare[][] => {
  const fromCol = from.position.charCodeAt(0) - 97;
  const toCol = to.position.charCodeAt(0) - 97;
  const row = 8 - parseInt(from.position[1]);
  const newBoard = board.map(r => r.map(sq => ({ ...sq })));

  if (toCol === fromCol + 2) {
    const rook = newBoard[row][fromCol + 3].piece as RookPiece;
    newBoard[row][fromCol + 1].piece = rook;
    newBoard[row][fromCol + 3].piece = null;
    if (rook) rook.hasMoved = true;
  }

  // Queenside — rook moves from col-4 to col-1
  if (toCol === fromCol - 2) {
    const rook = newBoard[row][fromCol - 4].piece as RookPiece;
    newBoard[row][fromCol - 1].piece = rook;
    newBoard[row][fromCol - 4].piece = null;
    if (rook) rook.hasMoved = true;
  }

  return newBoard;
};

const handlePawnPromotion = (
  board: BoardSquare[][],
  toRow: number,
  toCol: number,
  promoteTo: 'q' | 'r' | 'b' | 'n'
): BoardSquare[][] => {
  const newBoard = board.map(r => r.map(sq => ({ ...sq })));
  const piece = newBoard[toRow][toCol].piece;
  if (!piece || piece.type !== 'p') return newBoard;
  if (piece.color === 'white' && toRow !== 0) return newBoard;
  if (piece.color === 'black' && toRow !== 7) return newBoard;

  newBoard[toRow][toCol].piece = {
    type: promoteTo,
    color: piece.color,
    hasMoved: true,
  } as Piece;

  return newBoard;
};

export {
  getLegalMovesForSquare,
  isKingInCheck,
  isMoveSafe,
  hasLegalMoves,
  isCheckmate,
  isStalemate,
  executeCastling,
  handlePawnPromotion,
};
