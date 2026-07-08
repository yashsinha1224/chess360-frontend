 import { getLegalMovesForSquare } from '../rules/classic';
import { BoardSquare, Piece, PawnPiece, RookPiece, KingPiece } from '../Types/classic';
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
        const square = board[i][j];
        if (square.piece && square.piece.color !== color) {
          if (getLegalMovesForSquare(square, board).includes(kingPosition)) return true;
        }
      }
    }
    return false;
  };

  // ─── Move Safety ─────────────────────────────────────────────────────────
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

  // ─── Has Any Legal Moves ─────────────────────────────────────────────────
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

  // ─── Get Safe Legal Moves for a Square ───────────────────────────────────
  const getSafeLegalMoves = (square: BoardSquare, board: BoardSquare[][]): string[] => {
    return getLegalMovesForSquare(square, board).filter(pos => {
      const col = pos.charCodeAt(0) - 97;
      const row = 8 - parseInt(pos[1]);
      return isMoveSafe(square, board[row][col], board);
    });
  };

export {isMoveSafe,isKingInCheck,getSafeLegalMoves,hasLegalMoves}