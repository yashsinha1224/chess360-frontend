type PawnPiece = {
    type: 'p'
    color: 'white' | 'black'
    hasMoved: boolean
}

type KingPiece = {
    type: 'k'
    color: 'white' | 'black'
    hasMoved: boolean
    hasCastled: boolean
    hasCheck: boolean
}

type RookPiece = {
    type: 'r'
    color: 'white' | 'black'
    hasMoved: boolean
}

type QueenPiece = {
    type: 'q'
    color: 'white' | 'black'
}

type BishopPiece = {
    type: 'b'
    color: 'white' | 'black'
}

type KnightPiece = {
    type: 'n'
    color: 'white' | 'black'
}

type Piece = PawnPiece | KingPiece | RookPiece | QueenPiece | BishopPiece | KnightPiece | null;

type BoardSquare = {
    color: string;
    piece: Piece | null;
    position: string;
};

export type {PawnPiece,KingPiece,KnightPiece,QueenPiece,RookPiece,BishopPiece,BoardSquare,Piece}
