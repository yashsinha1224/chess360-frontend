// Lightweight server-shaped piece, used for capture trays (online + puzzle).
export type CapturedPieceDTO = { type: string; color: 'white' | 'black' };

export type GameResult = 'White wins' | 'Black wins' | 'draw' | null;
