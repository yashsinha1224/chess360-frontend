'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { initializeBoard } from '../../helpers/initializeBoard';
import { getSafeLegalMoves } from '../../helpers/gamehelp';
import type { BoardSquare, PawnPiece, RookPiece, KingPiece } from '../../types/classic';
import type { CapturedPieceDTO, GameResult } from '../../types';

const WS_BASE = process.env.NEXT_PUBLIC_WS_BASE;

// Reconnect tuning — unchanged from ChessOnline.tsx. The backend actively
// closes dead sockets (missed ping/pong deadline) instead of letting them
// linger, so a real network blip or backgrounded tab can legitimately drop
// the connection; this backoff gives it a few chances to come back.
const RECONNECT_BASE_DELAY_MS = 1000;
const RECONNECT_MAX_DELAY_MS = 10000;
const RECONNECT_MAX_ATTEMPTS = 6;

export function useOnlineGame(token: string | null) {
  const [board, setBoard] = useState<BoardSquare[][]>(() => initializeBoard());
  const [selectedSquare, setSelectedSquare] = useState<BoardSquare | null>(null);
  const [legalMoves, setLegalMoves] = useState<string[]>([]);
  const [myColor, setMyColor] = useState<'white' | 'black' | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isMyTurn, setIsMyTurn] = useState(false);
  const [status, setStatus] = useState('Connecting...');
  const [promotionVisible, setPromotionVisible] = useState(false);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: BoardSquare; to: BoardSquare } | null>(null);
  const [whiteCaptured, setWhiteCaptured] = useState<CapturedPieceDTO[]>([]);
  const [blackCaptured, setBlackCaptured] = useState<CapturedPieceDTO[]>([]);
  const [gameState, setGameState] = useState<GameResult>(null);
  const [gameLog, setGameLog] = useState<string[]>([]);
  const [opponentName, setOpponentName] = useState<string>('Opponent');

  const wsRef = useRef<WebSocket | null>(null);
  const myColorRef = useRef<'white' | 'black' | null>(null);
  const gameIdRef = useRef<string | null>(null);

  const intentionalCloseRef = useRef(false);
  const reconnectAttemptRef = useRef(0);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  const addLog = useCallback((msg: string) => {
    setGameLog(prev => [...prev.slice(-49), `${new Date().toLocaleTimeString()}: ${msg}`]);
  }, []);

  const sendMove = useCallback(
    (from: string, to: string, promotion?: string) => {
      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
      wsRef.current.send(promotion ? `${from},${to},${promotion}` : `${from},${to}`);
      setIsMyTurn(false);
      setStatus('Waiting for opponent...');
      addLog(`Sent: ${from} → ${to}${promotion ? ` (=${promotion})` : ''}`);
    },
    [addLog]
  );

  // Captures are server-authoritative (see backend ExecuteMove change) —
  // never computed client-side here, so what the mover sees always matches
  // what reaches the opponent.
  const move = useCallback(
    (from: BoardSquare, to: BoardSquare, promotionType?: string) => {
      setBoard(prevBoard => {
        const newBoard = prevBoard.map(row => row.map(sq => ({ ...sq, piece: sq.piece ? { ...sq.piece } : null })));
        const fromCol = from.position.charCodeAt(0) - 97;
        const fromRow = 8 - parseInt(from.position[1]);
        const toCol = to.position.charCodeAt(0) - 97;
        const toRow = 8 - parseInt(to.position[1]);
        newBoard[toRow][toCol].piece = newBoard[fromRow][fromCol].piece;
        newBoard[fromRow][fromCol].piece = null;
        const moved = newBoard[toRow][toCol].piece;

        if (moved) {
          if (['p', 'r', 'k'].includes(moved.type)) (moved as PawnPiece | RookPiece | KingPiece).hasMoved = true;
          if (moved.type === 'p' && (toRow === 0 || toRow === 7)) moved.type = (promotionType ?? 'q') as any;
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
      });
      sendMove(from.position, to.position, promotionType);
      setSelectedSquare(null);
      setLegalMoves([]);
    },
    [sendMove]
  );

  const renderBoardFromServer = useCallback((serverBoard: any[][]) => {
    setBoard(
      serverBoard.map((r, i) =>
        r.map((sq, j) => ({
          piece: sq ? { type: sq.type, color: sq.color, hasMoved: sq.hasMoved ?? false, hasCastled: sq.hasCastled ?? false } : null,
          position: `${String.fromCharCode(97 + j)}${8 - i}`,
          color: (i + j) % 2 === 0 ? '#eeeed2' : '#769656',
        }))
      )
    );
  }, []);

  const handleBoardUpdate = useCallback(
    (data: any) => {
      renderBoardFromServer(data.board);
      if (Array.isArray(data.capturedByWhite)) setWhiteCaptured(data.capturedByWhite);
      if (Array.isArray(data.capturedByBlack)) setBlackCaptured(data.capturedByBlack);
      const myTurn = myColorRef.current === data.turn;
      setIsMyTurn(myTurn);
      setSelectedSquare(null);
      setLegalMoves([]);
      setStatus(myTurn ? 'Your turn' : "Opponent's turn");
      addLog(`Board updated — ${data.turn}'s turn`);
    },
    [renderBoardFromServer, addLog]
  );

  const connectWebSocket = useCallback(() => {
    if (!token) {
      setStatus('Not signed in');
      return;
    }
    intentionalCloseRef.current = false;
    clearReconnectTimer();
    setStatus(reconnectAttemptRef.current > 0 ? 'Reconnecting...' : 'Connecting...');

    const ws = new WebSocket(`${WS_BASE}?token=${encodeURIComponent(token)}`);

    ws.onopen = () => {
      reconnectAttemptRef.current = 0;
      setIsConnected(true);
      setStatus('Looking for opponent...');
      // No join message needed — server authenticates via the token query
      // param before the upgrade. Ping/pong control frames are answered
      // automatically by the browser at the protocol level; do not add any
      // JS-side ping handling here.
    };

    ws.onmessage = event => {
      let data: any;
      try {
        data = JSON.parse(event.data);
      } catch {
        return;
      }

      switch (data.type) {
        case 'waiting':
          setStatus(data.payload?.message ?? 'Waiting...');
          break;
        case 'game_start': {
          const color: 'white' | 'black' = data.payload.color;
          gameIdRef.current = data.payload.gameId ?? null;
          myColorRef.current = color;
          setMyColor(color);
          setOpponentName(data.payload.opponent ?? 'Opponent');
          setIsMyTurn(color === 'white');
          setBoard(initializeBoard());
          setWhiteCaptured([]);
          setBlackCaptured([]);
          setGameState(null);
          setSelectedSquare(null);
          setLegalMoves([]);
          setStatus(color === 'white' ? 'Your turn (White)' : "Opponent's turn (you're Black)");
          break;
        }
        case 'check':
          setStatus(`Check! ${data.payload.message}`);
          break;
        case 'board_update':
          handleBoardUpdate(data);
          break;
        case 'game_over':
          setStatus(`Game over — ${data.payload?.winner ?? '?'} wins!`);
          setGameState(data.payload?.winner === 'white' ? 'White wins' : 'Black wins');
          setIsMyTurn(false);
          intentionalCloseRef.current = true; // server closes right after game_over — expected, don't reconnect
          ws.close();
          break;
        case 'error':
          setStatus(`${data.payload?.message}`);
          break;
        case 'opponent_disconnected':
          setStatus(data.payload?.message ?? 'Opponent disconnected — waiting...');
          addLog(data.payload?.message ?? 'Opponent disconnected');
          break;
        case 'opponent_reconnected':
          setStatus(data.payload?.message ?? 'Opponent reconnected');
          addLog(data.payload?.message ?? 'Opponent reconnected');
          break;
        case 'game_resync': {
          const color: 'white' | 'black' = data.payload.color;
          gameIdRef.current = data.payload.gameId ?? null;
          myColorRef.current = color;
          setMyColor(color);
          setOpponentName(data.payload.opponent ?? 'Opponent');
          setGameState(null);
          setStatus('Reconnected — syncing board...');
          break;
        }
      }
    };

    ws.onclose = () => {
      setIsConnected(false);

      if (intentionalCloseRef.current) {
        setStatus('Disconnected');
        return;
      }

      if (reconnectAttemptRef.current >= RECONNECT_MAX_ATTEMPTS) {
        setStatus('Connection lost. Tap Reconnect to try again.');
        return;
      }

      const attempt = reconnectAttemptRef.current + 1;
      reconnectAttemptRef.current = attempt;
      const delay = Math.min(RECONNECT_BASE_DELAY_MS * 2 ** (attempt - 1), RECONNECT_MAX_DELAY_MS);
      setStatus(`Connection lost. Retrying in ${Math.round(delay / 1000)}s (${attempt}/${RECONNECT_MAX_ATTEMPTS})...`);

      reconnectTimerRef.current = setTimeout(() => {
        connectWebSocket();
      }, delay);
    };

    ws.onerror = () => {
      setStatus('Connection error');
    };

    wsRef.current = ws;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, clearReconnectTimer, handleBoardUpdate]);

  useEffect(() => {
    return () => {
      intentionalCloseRef.current = true;
      clearReconnectTimer();
      if (wsRef.current) wsRef.current.close();
    };
  }, [clearReconnectTimer]);

  const handleManualReconnect = useCallback(() => {
    reconnectAttemptRef.current = 0;
    connectWebSocket();
  }, [connectWebSocket]);

  const disconnect = useCallback(() => {
    intentionalCloseRef.current = true;
    clearReconnectTimer();
    if (wsRef.current) wsRef.current.close();
    setIsConnected(false);
    setMyColor(null);
    setGameState(null);
  }, [clearReconnectTimer]);

  const handleSquarePress = useCallback(
    (row: number, col: number) => {
      if (gameState) return;
      const dr = myColor === 'black' ? 7 - row : row;
      const dc = myColor === 'black' ? 7 - col : col;
      const square = board[dr][dc];

      if (!selectedSquare) {
        if (square.piece?.color === myColor && isMyTurn) {
          setSelectedSquare(square);
          setLegalMoves(getSafeLegalMoves(square, board));
        }
      } else {
        if (legalMoves.includes(square.position)) {
          const isPromo =
            selectedSquare.piece?.type === 'p' &&
            ((selectedSquare.piece.color === 'white' && 8 - parseInt(square.position[1]) === 0) ||
              (selectedSquare.piece.color === 'black' && 8 - parseInt(square.position[1]) === 7));
          if (isPromo) {
            setPendingPromotion({ from: selectedSquare, to: square });
            setPromotionVisible(true);
            setSelectedSquare(null);
            setLegalMoves([]);
          } else {
            move(selectedSquare, square);
          }
        } else if (square.piece?.color === myColor && isMyTurn) {
          setSelectedSquare(square);
          setLegalMoves(getSafeLegalMoves(square, board));
        } else {
          setSelectedSquare(null);
          setLegalMoves([]);
        }
      }
    },
    [board, selectedSquare, legalMoves, myColor, isMyTurn, gameState, move]
  );

  const confirmPromotion = useCallback(
    (type: 'q' | 'r' | 'b' | 'n') => {
      setPromotionVisible(false);
      if (pendingPromotion) move(pendingPromotion.from, pendingPromotion.to, type);
      setPendingPromotion(null);
    },
    [pendingPromotion, move]
  );

  return {
    board,
    selectedSquare,
    legalMoves,
    myColor,
    isConnected,
    isMyTurn,
    status,
    promotionVisible,
    pendingPromotion,
    whiteCaptured,
    blackCaptured,
    gameState,
    gameLog,
    opponentName,
    gameIdRef,
    connectWebSocket,
    handleManualReconnect,
    handleSquarePress,
    confirmPromotion,
    disconnect,
  };
}
