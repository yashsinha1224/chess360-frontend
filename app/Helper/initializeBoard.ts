import { PawnPiece, KingPiece, KnightPiece, BoardSquare, QueenPiece, Piece, BishopPiece, RookPiece } from "../Types/classic";

const initializeBoard = (): BoardSquare[][] => {
    let board: BoardSquare[][] = [];
    
    const backRankOrder = ['r', 'n', 'b', 'q', 'k', 'B', 'n', 'r'] as const;
    
    for (let i = 0; i < 8; i++) {
        let row: BoardSquare[] = [];
        for (let j = 0; j < 8; j++) {
            let piece: Piece = null;
            
            if (i === 0) {
                const pieceType = backRankOrder[j];
                switch(pieceType) {
                    case 'r':
                        piece = { type: 'r', color: 'black', hasMoved: false };
                        break;
                    case 'n':
                        piece = { type: 'n', color: 'black' };
                        break;
                    case 'b':
                        piece = { type: 'b', color: 'black' };
                        break;
                    case 'q':
                        piece = { type: 'q', color: 'black' };
                        break;
                    case 'k':
                        piece = { type: 'k', color: 'black', hasMoved: false, hasCastled: false, hasCheck: false };
                        break;
                }
            }
            
            if (i === 1) {
                piece = { type: 'p', color: 'black', hasMoved: false };
            }
            
            if (i === 6) {
                piece = { type: 'p', color: 'white', hasMoved: false };
            }
            
            if (i === 7) {
                const pieceType = backRankOrder[j];
                switch(pieceType) {
                    case 'r':
                        piece = { type: 'r', color: 'white', hasMoved: false };
                        break;
                    case 'n':
                        piece = { type: 'n', color: 'white' };
                        break;
                    case 'b':
                        piece = { type: 'b', color: 'white' };
                        break;
                    case 'q':
                        piece = { type: 'q', color: 'white' };
                        break;
                    case 'k':
                        piece = { type: 'k', color: 'white', hasMoved: false, hasCastled: false, hasCheck: false };
                        break;
                }
            }
            
            row.push({
                color: (i + j) % 2 === 0 ? "#69923e" : "#4e7837",
                piece: piece,
                position: `${String.fromCharCode(97 + j)}${8 - i}`
            });
        }
        board.push(row);
    }

    return board;
};
export {initializeBoard}