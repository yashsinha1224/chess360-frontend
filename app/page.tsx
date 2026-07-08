'use client'
import { useState, useRef, useCallback, useEffect } from 'react';
import { BoardSquare, Piece, PawnPiece, RookPiece, KingPiece } from './Types/classic';
import { initializeBoard } from './Helper/initializeBoard';
import { isMoveSafe, isKingInCheck, getSafeLegalMoves, hasLegalMoves } from './Helper/gamehelp';

const API_URL = process.env.NEXT_PUBLIC_API_URL;
const WS_BASE = process.env.NEXT_PUBLIC_WS_BASE;
const TOKEN_STORAGE_KEY = process.env.NEXT_PUBLIC_TOKEN_STORAGE_KEY;

// Reconnect tuning. Backend now actively closes dead sockets (missed
// ping/pong deadline) instead of letting them linger forever, so a real
// network blip or a backgrounded tab can legitimately drop the connection.
// This backoff gives it a few chances to come back before giving up.
const RECONNECT_BASE_DELAY_MS = 1000;
const RECONNECT_MAX_DELAY_MS  = 10000;
const RECONNECT_MAX_ATTEMPTS  = 6;

const SYMBOLS: Record<string, string> = {
  K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙',
  k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟',
};

const BOARD_LIGHT = '#eeeed2';
const BOARD_DARK  = '#769656';

// ---- Server-provided captured-piece shape (lightweight, not a full Piece) ----
type CapturedPieceDTO = { type: string; color: 'white' | 'black' };

// ---- Review mode types ----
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

// ---- Pure move-replay helpers (module scope — no component state needed) ----
function applyMoveToBoard(board: BoardSquare[][], moveStr: string): BoardSquare[][] {
  const parts = moveStr.split(',');
  const fromPos = parts[0];
  const toPos = parts[1];
  const promo = parts[2];

  const newBoard = board.map(row => row.map(sq => ({ ...sq, piece: sq.piece ? { ...sq.piece } : null })));
  const fromCol = fromPos.charCodeAt(0) - 97;
  const fromRow = 8 - parseInt(fromPos[1]);
  const toCol   = toPos.charCodeAt(0) - 97;
  const toRow   = 8 - parseInt(toPos[1]);

  newBoard[toRow][toCol].piece     = newBoard[fromRow][fromCol].piece;
  newBoard[fromRow][fromCol].piece = null;
  const moved = newBoard[toRow][toCol].piece;

  if (moved) {
    if (['p', 'r', 'k'].includes(moved.type))
      (moved as PawnPiece | RookPiece | KingPiece).hasMoved = true;
    if (moved.type === 'p' && (toRow === 0 || toRow === 7))
      moved.type = (promo ?? 'q') as any;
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

function buildReviewBoards(moves: string[]): BoardSquare[][][] {
  let board = initializeBoard();
  const boards: BoardSquare[][][] = [board];
  for (const mv of moves) {
    board = applyMoveToBoard(board, mv);
    boards.push(board);
  }
  return boards;
}

export default function ChessOnline() {
  const [board, setBoard]                       = useState<BoardSquare[][]>(initializeBoard());
  const [selectedSquare, setSelectedSquare]     = useState<BoardSquare | null>(null);
  const [legalMoves, setLegalMoves]             = useState<string[]>([]);
  const [myColor, setMyColor]                   = useState<'white' | 'black' | null>(null);
  const [isConnected, setIsConnected]           = useState(false);
  const [isMyTurn, setIsMyTurn]                 = useState(false);
  const [status, setStatus]                     = useState('Connecting...');
  const [modalVisible, setModalVisible]         = useState(true);
  const [promotionVisible, setPromotionVisible] = useState(false);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: BoardSquare; to: BoardSquare } | null>(null);
  const [whiteCaptured, setWhiteCaptured]       = useState<CapturedPieceDTO[]>([]);
  const [blackCaptured, setBlackCaptured]       = useState<CapturedPieceDTO[]>([]);
  const [gameState, setGameState]               = useState<'White wins' | 'Black wins' | 'draw' | null>(null);
  const [chatInput, setChatInput]               = useState('');
  const [chatMessages, setChatMessages]         = useState<{ sender: string; text: string }[]>([]);
  const [gameLog, setGameLog]                   = useState<string[]>([]);
  const [opponentName, setOpponentName]         = useState<string>('Opponent');

  // ---- Review mode state ----
  const [review, setReview]           = useState<ReviewData | null>(null);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  // ---- Auth state ----
  const [token, setToken]           = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [authError, setAuthError]   = useState<string | null>(null);

  const wsRef         = useRef<WebSocket | null>(null);
  const myColorRef    = useRef<'white' | 'black' | null>(null);
  const gameIdRef      = useRef<string | null>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  // ---- Reconnect bookkeeping ----
  // intentionalCloseRef guards against reconnecting after a close *we*
  // triggered (logout, game over, deliberate disconnect). Only a close we
  // did NOT ask for (network drop, missed pong deadline server-side,
  // server restart) should trigger the backoff loop.
  const intentionalCloseRef = useRef(false);
  const reconnectAttemptRef = useRef(0);
  const reconnectTimerRef   = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  // ---- Pull token off the URL after the Google redirect, or fall back to storage ----
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlToken = params.get('token');
    const urlError = params.get('error');

    if (urlToken) {
      localStorage.setItem(TOKEN_STORAGE_KEY, urlToken);
      setToken(urlToken);
      // strip ?token=... from the address bar
      window.history.replaceState({}, '', window.location.pathname);
    } else if (urlError) {
      setAuthError(urlError);
      window.history.replaceState({}, '', window.location.pathname);
    } else {
      const stored = localStorage.getItem(TOKEN_STORAGE_KEY);
      if (stored) setToken(stored);
    }
    setAuthChecked(true);
  }, []);

  const handleLogin = () => {
    window.location.href = `${API_URL}/auth/google/login`;
  };

  const handleLogout = () => {
    intentionalCloseRef.current = true;
    clearReconnectTimer();
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    if (wsRef.current) wsRef.current.close();
    setModalVisible(true);
    setIsConnected(false);
    setMyColor(null);
    setGameState(null);
    setReview(null);
  };

  const scrollChat = () => setTimeout(() => {
    if (chatScrollRef.current) chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
  }, 50);

  const addLog = useCallback((msg: string) => {
    setGameLog(prev => [...prev.slice(-49), `${new Date().toLocaleTimeString()}: ${msg}`]);
  }, []);

  const sendMove = useCallback((from: string, to: string, promotion?: string) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(promotion ? `${from},${to},${promotion}` : `${from},${to}`);
    setIsMyTurn(false);
    setStatus('Waiting for opponent...');
    addLog(`Sent: ${from} → ${to}${promotion ? ` (=${promotion})` : ''}`);
  }, [addLog]);

  // NOTE: captured-piece bookkeeping is intentionally NOT done here anymore.
  // The server is authoritative on captures (see ExecuteMove backend change)
  // and broadcasts capturedByWhite/capturedByBlack on every board_update,
  // including the one that follows this player's own move. Computing it
  // client-side here would only reflect what the mover sees locally and
  // never reached the opponent, which was the original bug.
  const move = (from: BoardSquare, to: BoardSquare, promotionType?: string) => {
    const newBoard = board.map(row => row.map(sq => ({ ...sq, piece: sq.piece ? { ...sq.piece } : null })));
    const fromCol = from.position.charCodeAt(0) - 97;
    const fromRow = 8 - parseInt(from.position[1]);
    const toCol   = to.position.charCodeAt(0) - 97;
    const toRow   = 8 - parseInt(to.position[1]);
    newBoard[toRow][toCol].piece     = newBoard[fromRow][fromCol].piece;
    newBoard[fromRow][fromCol].piece = null;
    const moved = newBoard[toRow][toCol].piece;

    if (moved) {
      if (['p', 'r', 'k'].includes(moved.type))
        (moved as PawnPiece | RookPiece | KingPiece).hasMoved = true;
      if (moved.type === 'p' && (toRow === 0 || toRow === 7))
        moved.type = (promotionType ?? 'q') as any;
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

    const moverColor = moved?.color;
    const oppColor: 'white' | 'black' = moverColor === 'white' ? 'black' : 'white';
    if (isKingInCheck(oppColor, newBoard)) {
      if (!hasLegalMoves(oppColor, newBoard)) {
        addLog('Checkmate!');
        setGameState(moverColor === 'white' ? 'White wins' : 'Black wins');
      } else { addLog(`${oppColor} in check!`); setStatus('Check!'); }
    } else if (!hasLegalMoves(oppColor, newBoard)) {
      addLog('Stalemate!'); setGameState('draw');
    }
    sendMove(from.position, to.position, promotionType);
    setBoard(newBoard); setSelectedSquare(null); setLegalMoves([]);
  };

  const handleSquarePress = (row: number, col: number) => {
    if (gameState) return;
    const dr = myColor === 'black' ? 7 - row : row;
    const dc = myColor === 'black' ? 7 - col : col;
    const square = board[dr][dc];

    if (!selectedSquare) {
      if (square.piece?.color === myColor && isMyTurn) {
        setSelectedSquare(square); setLegalMoves(getSafeLegalMoves(square, board));
      }
    } else {
      if (legalMoves.includes(square.position)) {
        const isPromo = selectedSquare.piece?.type === 'p' &&
          ((selectedSquare.piece.color === 'white' && 8 - parseInt(square.position[1]) === 0) ||
           (selectedSquare.piece.color === 'black' && 8 - parseInt(square.position[1]) === 7));
        if (isPromo) {
          setPendingPromotion({ from: selectedSquare, to: square });
          setPromotionVisible(true); setSelectedSquare(null); setLegalMoves([]);
        } else { move(selectedSquare, square); }
      } else if (square.piece?.color === myColor && isMyTurn) {
        setSelectedSquare(square); setLegalMoves(getSafeLegalMoves(square, board));
      } else { setSelectedSquare(null); setLegalMoves([]); }
    }
  };

  const renderBoardFromServer = useCallback((serverBoard: any[][]) => {
    setBoard(serverBoard.map((r, i) => r.map((sq, j) => ({
      piece: sq ? { type: sq.type, color: sq.color, hasMoved: sq.hasMoved ?? false, hasCastled: sq.hasCastled ?? false } : null,
      position: `${String.fromCharCode(97 + j)}${8 - i}`,
      color: (i + j) % 2 === 0 ? BOARD_LIGHT : BOARD_DARK,
    }))));
  }, []);

  const handleBoardUpdate = useCallback((data: any) => {
    renderBoardFromServer(data.board);
    // Server is authoritative on captures — see backend ExecuteMove change
    // that tracks CapturedByWhite/CapturedByBlack and includes them on
    // every board_update payload.
    if (Array.isArray(data.capturedByWhite)) setWhiteCaptured(data.capturedByWhite);
    if (Array.isArray(data.capturedByBlack)) setBlackCaptured(data.capturedByBlack);
    const myTurn = myColorRef.current === data.turn;
    setIsMyTurn(myTurn); setSelectedSquare(null); setLegalMoves([]);
    setStatus(myTurn ? 'Your turn' : "Opponent's turn");
    addLog(`Board updated — ${data.turn}'s turn`);
  }, [renderBoardFromServer, addLog]);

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
      // No join message needed — the server authenticated us via the
      // token query param before ever upgrading the connection.
      //
      // Note on ping/pong: the server sends real WebSocket ping control
      // frames on an interval and expects a pong back within its read
      // deadline. The browser's WebSocket implementation answers these
      // automatically at the protocol level — there is no JS API to hook
      // into this (no onping/onpong events), and none is needed here.
    };

    ws.onmessage = (event) => {
      let data: any;
      try { data = JSON.parse(event.data); } catch { return; }

      switch (data.type) {
        case 'waiting': setStatus(data.payload?.message ?? 'Waiting...'); break;
        case 'game_start': {
          const color: 'white' | 'black' = data.payload.color;
          gameIdRef.current = data.payload.gameId ?? null;
          myColorRef.current = color; setMyColor(color);
          setOpponentName(data.payload.opponent ?? 'Opponent');
          setIsMyTurn(color === 'white'); setBoard(initializeBoard());
          setWhiteCaptured([]); setBlackCaptured([]); setGameState(null);
          setSelectedSquare(null); setLegalMoves([]);
          setStatus(color === 'white' ? 'Your turn (White)' : "Opponent's turn (you're Black)");
          break;
        }
        case 'check': setStatus(`Check! ${data.payload.message}`); break;
        case 'board_update': handleBoardUpdate(data); break;
        case 'game_over':
          setStatus(`Game over — ${data.payload?.winner ?? '?'} wins!`);
          setGameState(data.payload?.winner === 'white' ? 'White wins' : 'Black wins');
          setIsMyTurn(false);
          intentionalCloseRef.current = true; // server closes right after game_over — expected, don't reconnect
          ws.close();
          break;
        case 'error':
          setStatus(`${data.payload?.message}`);
          // An invalid/expired token comes back as an error at upgrade time
          // in some setups — if you see repeated auth errors, log the user
          // out here rather than retrying with a dead token.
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
  // Sent to YOU when you reconnect mid-game — re-establish color/opponent
  // WITHOUT resetting the board (unlike game_start, which is for fresh games).
  const color: 'white' | 'black' = data.payload.color;
  gameIdRef.current = data.payload.gameId ?? null;
  myColorRef.current = color; setMyColor(color);
  setOpponentName(data.payload.opponent ?? 'Opponent');
  setGameState(null);
  setStatus('Reconnected — syncing board...');
  // The very next message will be a board_update carrying the real
  // position, captures, and whose turn it is — handled by the existing
  // 'board_update' case right below.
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

      // Unexpected close — network blip, missed pong deadline, server
      // restart, etc. Back off and retry a handful of times rather than
      // stranding the player on a dead connection with no recovery path.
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
  }, [token, clearReconnectTimer, handleBoardUpdate]);

  useEffect(() => {
    return () => {
      intentionalCloseRef.current = true;
      clearReconnectTimer();
      if (wsRef.current) wsRef.current.close();
    };
  }, [clearReconnectTimer]);

  const handleManualReconnect = () => {
    reconnectAttemptRef.current = 0;
    connectWebSocket();
  };

  // ---- Review mode: fetch the just-finished match and rebuild the board at every ply ----
  const enterReview = async () => {
    const gid = gameIdRef.current;
    if (!gid || !token) {
      setReviewError('No game to review yet.');
      return;
    }
    setReviewLoading(true);
    setReviewError(null);
    try {
      const res = await fetch(`${API_URL}/api/matches/${gid}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(`request failed (${res.status})`);
      const data: MatchDetail = await res.json();
      const boards = buildReviewBoards(data.moves ?? []);
      setReview({
        boards,
        index: boards.length - 1,
        whiteName: data.whiteName,
        blackName: data.blackName,
        winner: data.winner,
      });
      setGameState(null);
    } catch (e) {
      console.error('review fetch failed', e);
      setReviewError('Could not load that game. It may not be saved yet — try again in a moment.');
    } finally {
      setReviewLoading(false);
    }
  };

  const displayBoard = myColor === 'black'
    ? [...board].reverse().map(r => [...r].reverse())
    : board;
  const files = myColor === 'black'
    ? ['h', 'g', 'f', 'e', 'd', 'c', 'b', 'a']
    : ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const ranks = myColor === 'black'
    ? ['1', '2', '3', '4', '5', '6', '7', '8']
    : ['8', '7', '6', '5', '4', '3', '2', '1'];

  const renderPiece = (piece: Piece | null) => {
    if (!piece) return null;
    const key = piece.color === 'white' ? piece.type.toUpperCase() : piece.type;
    return (
      <span
        className="text-[calc(var(--sq)*0.63)] leading-none select-none pointer-events-none"
        style={{
          color: piece.color === 'white' ? '#ffffff' : '#1a1a1a',
          textShadow: piece.color === 'white'
            ? '0 1px 3px rgba(0,0,0,0.6), 0 0 1px rgba(0,0,0,0.4)'
            : '0 1px 2px rgba(255,255,255,0.1)',
          filter: piece.color === 'white' ? 'drop-shadow(0 1px 2px rgba(0,0,0,0.5))' : 'none',
        }}
      >
        {SYMBOLS[key] ?? piece.type}
      </span>
    );
  };

  const renderCaptured = (pieces: CapturedPieceDTO[]) => (
    <div className="flex flex-wrap gap-px min-h-[18px]">
      {pieces.length === 0
        ? <span className="text-xs text-[#4a5244] italic">—</span>
        : pieces.map((p, i) => {
            const key = p.color === 'white' ? p.type.toUpperCase() : p.type;
            return (
              <span
                key={i}
                style={{
                  fontSize: 15,
                  lineHeight: 1,
                  color: p.color === 'white' ? '#fff' : '#1a1a1a',
                  textShadow: p.color === 'white' ? '0 1px 2px rgba(0,0,0,0.6)' : 'none',
                }}
              >
                {SYMBOLS[key]}
              </span>
            );
          })}
    </div>
  );

  const PlayerStrip = ({ isOpponent }: { isOpponent: boolean }) => {
    const color    = isOpponent ? (myColor === 'white' ? 'black' : 'white') : myColor;
    const name     = isOpponent ? opponentName : 'You';
    const captured = isOpponent
      ? (myColor === 'white' ? blackCaptured : whiteCaptured)
      : (myColor === 'white' ? whiteCaptured : blackCaptured);
    const myActive  = !isOpponent && isMyTurn;
    const oppActive =  isOpponent && !isMyTurn && isConnected;
    const avatarBg  = color === 'white' ? BOARD_LIGHT : '#1a1a1a';

    return (
      <div
        className="flex items-center gap-3.5 rounded-xl px-[18px] py-3 transition-colors duration-300"
        style={{
          width: 'calc(8 * var(--sq) + 22px)',
          background: 'rgba(26,29,23,0.80)',
          border: `1px solid ${myActive ? 'rgba(118,150,86,0.5)' : 'rgba(238,238,210,0.09)'}`,
        }}
      >
        <div
          className="w-[42px] h-[42px] rounded-full shrink-0 flex items-center justify-center text-[22px] transition-shadow duration-300"
          style={{
            background: avatarBg,
            boxShadow: myActive
              ? '0 0 0 2.5px #769656, 0 0 10px rgba(118,150,86,0.35)'
              : 'none',
          }}
        >
          {color === 'white' ? '♔' : '♚'}
        </div>

        <div className="flex-1 min-w-0">
          <div className="text-[#e8e4d8] text-sm font-semibold mb-1 truncate">{name}{color ? ` (${color})` : ''}</div>
          {renderCaptured(captured)}
        </div>

        {(myActive || oppActive) && (
          <div
            className="shrink-0 px-3 py-1 rounded-md text-[11px] font-bold tracking-wide"
            style={{
              background: myActive ? 'rgba(118,150,86,0.22)' : 'rgba(80,90,72,0.2)',
              border: `1px solid ${myActive ? 'rgba(118,150,86,0.5)' : 'rgba(140,155,128,0.25)'}`,
              color: myActive ? '#9ecb72' : '#7a8a72',
            }}
          >
            {myActive ? 'YOUR TURN' : 'thinking...'}
          </div>
        )}
      </div>
    );
  };

  const sendChatMsg = () => {
    if (!chatInput.trim()) return;
    setChatMessages(p => [...p, { sender: 'You', text: chatInput.trim() }]);
    setChatInput(''); scrollChat();
  };

  // ---- Gate everything behind auth ----
  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#2a2d24] flex items-center justify-center">
        <span className="text-[#7a8074] font-['Georgia',serif] text-sm">Loading...</span>
      </div>
    );
  }

  if (!token) {
    return (
      <div className="min-h-screen bg-[#2a2d24] flex items-center justify-center p-8 font-['Georgia',serif]">
        <div className="bg-[#32362c] border border-[rgba(238,238,210,0.13)] rounded-2xl p-[2.25rem_2.5rem] w-[340px] text-center">
          <div className="text-[52px] mb-3">♟</div>
          <h2 className="text-[#eeeed2] text-[22px] m-0 font-normal tracking-wide mb-1.5">Chess Online</h2>
          <p className="text-[#7a8074] text-[13px] mt-1.5 mb-8">Sign in to find a match</p>
          {authError && (
            <p className="text-[#ff6b6b] text-xs mb-4">Sign-in failed: {authError}</p>
          )}
          <button
            className="w-full bg-[#769656] hover:bg-[#86a862] border-none rounded-[9px] py-[13px] text-white text-sm font-semibold tracking-widest font-['Georgia',serif] transition-colors cursor-pointer flex items-center justify-center gap-2.5"
            onClick={handleLogin}
          >
            Sign in with Google
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <style>{`
        :root { --sq: clamp(56px, calc((100vh - 160px) / 8), 72px); }
        @media (max-width: 767px) {
          .chess-root        { display: none !important; }
          .chess-mobile-wall { display: flex !important; }
        }
        @media (min-width: 768px) and (max-width: 1099px) {
          :root { --sq: clamp(50px, calc((100vh - 180px) / 8), 60px); }
          .chess-right-panel { width: 210px !important; }
        }
        @media (min-width: 1400px) {
          :root { --sq: clamp(66px, calc((100vh - 130px) / 8), 79px); }
          .chess-right-panel { width: 310px !important; }
        }
        .chess-sq { width: var(--sq); height: var(--sq); }
        .chess-chat-scroll::-webkit-scrollbar       { width: 4px; }
        .chess-chat-scroll::-webkit-scrollbar-track  { background: transparent; }
        .chess-chat-scroll::-webkit-scrollbar-thumb  { background: rgba(238,238,210,0.1); border-radius: 2px; }
      `}</style>

      <div className="chess-mobile-wall hidden min-h-screen bg-[#2a2d24] items-center justify-center flex-col gap-[18px] p-8 text-center">
        <div className="text-[60px]">♟</div>
        <p className="text-[#eeeed2] text-xl font-['Georgia',serif] m-0">Chess Online</p>
        <p className="text-[#7a8074] text-sm font-['Georgia',serif] m-0 max-w-[280px] leading-relaxed">
          This game is designed for tablet and desktop. Please open it on a larger screen.
        </p>
      </div>

      <div className="chess-root min-h-screen bg-[#9AA0A6] flex items-center justify-center p-4 font-['Georgia',serif] box-border">
        {modalVisible && (
          <div className="fixed inset-0 z-50 bg-[rgba(36,40,30,0.80)] backdrop-blur-[5px] flex items-center justify-center">
            <div className="bg-[#32362c] border border-[rgba(238,238,210,0.13)] rounded-2xl p-[2.25rem_2.5rem] w-[340px]">
              <div className="text-center mb-8">
                <div className="text-[52px] mb-3">♟</div>
                <h2 className="text-[#eeeed2] text-[22px] m-0 font-normal tracking-wide">Chess Online</h2>
                <p className="text-[#7a8074] text-[13px] mt-1.5 mb-0">Ready to find a match</p>
              </div>
              <button
                className="w-full border-none rounded-[9px] py-[13px] text-white text-sm font-semibold tracking-widest font-['Georgia',serif] transition-colors bg-[#769656] cursor-pointer hover:bg-[#86a862] mb-3"
                onClick={() => { setModalVisible(false); reconnectAttemptRef.current = 0; connectWebSocket(); }}
              >
                Find Match
              </button>
              <button
                className="w-full border-none bg-transparent text-[#5a6254] hover:text-[#9aa090] text-[13px] cursor-pointer py-2 transition-colors font-['Georgia',serif]"
                onClick={handleLogout}
              >
                Sign out
              </button>
            </div>
          </div>
        )}

        {gameState && (
          <div className="fixed inset-0 z-50 bg-[rgba(20,24,16,0.85)] backdrop-blur-[6px] flex items-center justify-center">
            <div className="bg-[#2a2e24] border border-[rgba(238,238,210,0.13)] rounded-2xl p-[2.5rem_2.75rem] w-[360px] text-center" style={{ boxShadow: '0 32px 80px rgba(0,0,0,0.7)' }}>
              <div className="text-[64px] leading-none mb-5">
                {gameState === 'draw' ? '🤝' : gameState === 'White wins' ? '♔' : '♚'}
              </div>
              <h2 className="text-[#eeeed2] text-2xl font-normal m-0 mb-2 tracking-wide">
                {gameState === 'draw' ? 'Its a Draw' : gameState === 'White wins' ? 'White Wins' : 'Black Wins'}
              </h2>
              <p className="text-[#7a8074] text-[13px] mt-1 mb-8 leading-relaxed">
                {gameState === 'draw' ? 'Neither side has legal moves — stalemate.' : `Checkmate! The ${gameState === 'White wins' ? 'white' : 'black'} pieces claim victory.`}
              </p>
              <div className="w-full h-px mb-7" style={{ background: 'rgba(238,238,210,0.08)' }} />
              <button
                className="w-full bg-[#769656] hover:bg-[#86a862] border-none rounded-[10px] py-[13px] text-white text-sm font-semibold tracking-widest cursor-pointer transition-colors font-['Georgia',serif] mb-3"
                onClick={() => { setGameState(null); setModalVisible(true); }}
              >
                Play Again
              </button>
              <button
                className="w-full border-none bg-transparent text-[#5a6254] hover:text-[#9aa090] text-[13px] cursor-pointer py-2 transition-colors font-['Georgia',serif] disabled:opacity-40 disabled:cursor-not-allowed"
                onClick={enterReview}
                disabled={reviewLoading}
              >
                {reviewLoading ? 'Loading...' : 'Review Board'}
              </button>
              {reviewError && (
                <p className="text-[#ff6b6b] text-[11px] mt-3 mb-0">{reviewError}</p>
              )}
            </div>
          </div>
        )}

        {promotionVisible && (
          <div className="fixed inset-0 z-50 bg-[rgba(36,40,30,0.80)] backdrop-blur-[5px] flex items-center justify-center">
            <div className="bg-[#32362c] border border-[rgba(238,238,210,0.13)] rounded-2xl p-8 text-center">
              <p className="text-[#7a8074] text-[11px] tracking-[0.1em] uppercase mb-6 mt-0">Promote pawn</p>
              <div className="flex gap-3.5 justify-center">
                {(['q', 'r', 'b', 'n'] as const).map(p => {
                  const key = myColor === 'white' ? p.toUpperCase() : p;
                  return (
                    <button
                      key={p}
                      className="bg-[#1e211b] border border-[rgba(238,238,210,0.15)] rounded-xl px-4 py-3.5 cursor-pointer transition-colors hover:bg-[#363a2e]"
                      onClick={() => {
                        setPromotionVisible(false);
                        if (pendingPromotion) move(pendingPromotion.from, pendingPromotion.to, p);
                        setPendingPromotion(null);
                      }}
                    >
                      <span className="text-[42px] leading-none" style={{ color: myColor === 'white' ? '#fff' : '#1a1a1a', textShadow: myColor === 'white' ? '0 1px 4px rgba(0,0,0,0.65)' : 'none' }}>{SYMBOLS[key]}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {review && (
          <div className="fixed inset-0 z-50 bg-[rgba(20,24,16,0.92)] backdrop-blur-[6px] flex items-center justify-center flex-col gap-5 font-['Georgia',serif]">
            <div className="text-center">
              <div className="text-[#eeeed2] text-base mb-1">
                {review.whiteName} <span className="text-[#7a8074] text-xs">(white)</span>
                {' '}vs{' '}
                {review.blackName} <span className="text-[#7a8074] text-xs">(black)</span>
              </div>
              <div className="text-[#7a8074] text-xs">
                {review.winner ? `Result: ${review.winner}` : 'In progress'} — ply {review.index} / {review.boards.length - 1}
              </div>
            </div>

            <div className="rounded-[7px] overflow-hidden border-[3px] border-[#1a1d18]" style={{ boxShadow: '0 16px 60px rgba(0,0,0,0.6)' }}>
              {review.boards[review.index].map((row, i) => (
                <div key={i} className="flex">
                  {row.map((square, j) => {
                    const isLight = (i + j) % 2 === 0;
                    return (
                      <div
                        key={j}
                        className="chess-sq flex items-center justify-center"
                        style={{ background: isLight ? BOARD_LIGHT : BOARD_DARK }}
                      >
                        {renderPiece(square.piece)}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="flex gap-3">
              <button
                className="bg-[#32362c] border border-[rgba(238,238,210,0.13)] rounded-[9px] px-5 py-2.5 text-[#eeeed2] text-sm cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[#3c4133] transition-colors"
                disabled={review.index === 0}
                onClick={() => setReview(r => r && { ...r, index: r.index - 1 })}
              >
                ← Prev
              </button>
              <button
                className="bg-[#32362c] border border-[rgba(238,238,210,0.13)] rounded-[9px] px-5 py-2.5 text-[#eeeed2] text-sm cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[#3c4133] transition-colors"
                disabled={review.index === review.boards.length - 1}
                onClick={() => setReview(r => r && { ...r, index: r.index + 1 })}
              >
                Next →
              </button>
              <button
                className="bg-[#769656] hover:bg-[#86a862] border-none rounded-[9px] px-5 py-2.5 text-white text-sm cursor-pointer transition-colors"
                onClick={() => setReview(null)}
              >
                Exit
              </button>
            </div>
          </div>
        )}

        <div className="flex gap-4 items-stretch w-full max-w-[1440px]" style={{ height: 'calc(100vh - 32px)' }}>
          <div className="flex flex-col items-center gap-2.5 justify-center flex-1 min-w-0">
            <PlayerStrip isOpponent={true} />
            <div className="flex flex-col">
              <div className="flex">
                <div className="flex flex-col">
                  {ranks.map(r => (<div key={r} className="w-[22px] text-[11px] text-[#7a8074] text-center flex items-center justify-center shrink-0" style={{ height: 'var(--sq)' }}>{r}</div>))}
                </div>
                <div className="rounded-[7px] overflow-hidden border-[3px] border-[#1a1d18]" style={{ boxShadow: '0 16px 60px rgba(0,0,0,0.6), 0 4px 12px rgba(0,0,0,0.35)' }}>
                  {displayBoard.map((row, i) => (<div key={i} className="flex">{row.map((square, j) => {
                    const isSelected = selectedSquare?.position === square.position;
                    const isLight = (i + j) % 2 === 0;
                    const isLegal = legalMoves.includes(square.position);
                    let bg = isLight ? BOARD_LIGHT : BOARD_DARK;
                    if (isSelected) bg = isLight ? '#f6f669' : '#baca2b';
                    return (<button key={j} className="chess-sq border-none flex items-center justify-center relative cursor-pointer p-0 transition-[filter] duration-75 hover:brightness-[1.08]" style={{ background: bg }} onClick={() => handleSquarePress(i, j)}>
                      {renderPiece(square.piece)}
                      {isLegal && !square.piece && (<div className="absolute w-[30%] h-[30%] rounded-full bg-black/20 pointer-events-none" />)}
                      {isLegal && square.piece && (<div className="absolute inset-0 rounded-full border-4 border-black/25 pointer-events-none box-border" />)}
                    </button>);
                  })}</div>))}
                </div>
              </div>
              <div className="flex pl-[22px]">{files.map(f => (<span key={f} className="text-center text-[11px] text-[#7a8074] pt-[5px] shrink-0" style={{ width: 'var(--sq)' }}>{f}</span>))}</div>
            </div>
            <PlayerStrip isOpponent={false} />
            {!isConnected && !modalVisible && !gameState && !review && (<button className="border-none rounded-[9px] py-3 text-white font-semibold text-sm cursor-pointer font-['Georgia',serif] bg-[#769656] hover:bg-[#86a862] transition-colors" style={{ width: 'calc(8 * var(--sq) + 22px)' }} onClick={handleManualReconnect}>Reconnect</button>)}
          </div>

          <div className="chess-right-panel w-[270px] shrink-0 flex flex-col gap-3">
            <div className="rounded-xl px-[18px] py-[13px]" style={{ background: 'rgba(26,29,23,0.80)', border: '1px solid rgba(238,238,210,0.09)' }}>
              <div className="flex items-center gap-2.5">
                <div className="w-[9px] h-[9px] rounded-full shrink-0" style={{ background: isConnected ? BOARD_DARK : '#b04848', boxShadow: isConnected ? '0 0 8px rgba(118,150,86,0.65)' : 'none' }} />
                <span className="text-[#b0b8aa] text-[13px] flex-1">{status}</span>
                <button className="text-[#5a6254] hover:text-[#9aa090] text-[11px] cursor-pointer bg-transparent border-none font-['Georgia',serif] transition-colors" onClick={handleLogout}>
                  Sign out
                </button>
              </div>
            </div>

            <div className="rounded-xl flex flex-col flex-1 min-h-0 overflow-hidden" style={{ background: 'rgba(26,29,23,0.80)', border: '1px solid rgba(238,238,210,0.09)' }}>
              <div className="px-[18px] py-[11px] text-[#5a6254] text-[11px] tracking-[0.1em] uppercase shrink-0" style={{ borderBottom: '1px solid rgba(238,238,210,0.08)' }}>Chat</div>
              <div ref={chatScrollRef} className="chess-chat-scroll flex-1 overflow-y-auto p-3 flex flex-col gap-2">
                {chatMessages.length === 0 && (<span className="text-[#3a4034] text-xs italic">No messages yet</span>)}
                {chatMessages.map((msg, i) => (<div key={i} className={`flex flex-col ${msg.sender === 'You' ? 'items-end' : 'items-start'}`}>
                  <div className="rounded-[9px] px-3 py-[7px] max-w-[88%]" style={{ background: msg.sender === 'You' ? 'rgba(118,150,86,0.2)' : 'rgba(238,238,210,0.05)' }}>
                    <div className="text-[#5a6254] text-[10px] mb-[3px]">{msg.sender}</div>
                    <div className="text-[#e8e4d8] text-[13px]">{msg.text}</div>
                  </div>
                </div>))}
              </div>
              <div className="p-[10px_12px] flex gap-2 shrink-0" style={{ borderTop: '1px solid rgba(238,238,210,0.08)' }}>
                <input className="flex-1 bg-[#1e211b] border border-[rgba(238,238,210,0.13)] rounded-[7px] px-3 py-2 text-[#eeeed2] text-[13px] outline-none min-w-0 font-['Georgia',serif] focus:border-[rgba(118,150,86,0.55)]" type="text" placeholder="Say something..." value={chatInput} onChange={e => setChatInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') sendChatMsg(); }} />
                <button className="bg-[#769656] border-none rounded-[7px] px-4 text-white text-base cursor-pointer shrink-0 h-9 leading-9 hover:bg-[#86a862] transition-colors" onClick={sendChatMsg}>↑</button>
              </div>
            </div>

            <button className="rounded-xl px-4 py-3.5 text-[#a8b0a2] text-sm cursor-pointer text-center font-['Georgia',serif] w-full transition-all duration-150 disabled:opacity-40 disabled:cursor-not-allowed enabled:hover:text-[#eeeed2]" style={{ background: 'rgba(26,29,23,0.80)', border: '1px solid rgba(238,238,210,0.12)' }} disabled={!isConnected || !!gameState}>½&nbsp;&nbsp;Offer Draw</button>
          </div>
        </div>
      </div>
    </>
  );
}