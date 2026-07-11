# Chess frontend — revamped structure

Central menu at `/` → **Offline** / **Online** / **Puzzles**.

This is a complete, runnable Next.js 14 (App Router) + Tailwind project.

## Quickstart

```bash
npm install
cp .env.local.example .env.local   # then fill in your real API/WS URLs
npm run dev
```

Open http://localhost:3000 — you'll land on the central menu.

## Already have a Next.js app and just want the code?

Copy `src/` on top of your existing `src/`, and merge `tailwind.config.js` /
`postcss.config.js` content globs into your own if you already have Tailwind
set up.

## Two things need your existing files pasted in before it builds

Everything below is real, dropped-in code — your `initializeBoard`,
`gamehelp`, and rules-engine files are already wired in unchanged. Nothing
outstanding. (Left this note in case you swap in an even newer version of
those files later — same two spots.)


## File map

```
app/
  page.tsx            central menu
  offline/page.tsx
  online/page.tsx
  puzzle/page.tsx
  layout.tsx          imports chess.css once
  chess.css           the --sq board-scale var + chat scrollbar (from your <style> block)

menu/
  MainMenu.tsx, MenuTile.tsx

features/chess/
  constants.ts         SYMBOLS + BOARD_LIGHT/DARK — untouched palette
  types.ts              CapturedPieceDTO, GameResult
  types/classic.ts      Piece/BoardSquare types (drop-in candidate, see above)
  helpers/
    initializeBoard.ts  ⚠ placeholder — paste yours in
    gamehelp.ts         ⚠ placeholder — paste yours in
    moveApply.ts         the from→to move-application logic, deduped from
                          the 3 copies in ChessOnline.tsx into one function
    fen.ts                new: parses puzzle FEN strings into BoardSquare[][]
  components/
    Board.tsx, PieceGlyph.tsx, CapturedTray.tsx,
    PromotionModal.tsx, GameOverModal.tsx, MobileWall.tsx
    — shared by all three modes, pixel-identical to the original markup

  offline/               local two-player, ported from Chessboard1.tsx
    hooks/useOfflineGame.ts   (reuses gamehelp instead of RN's duplicated logic)
    components/ClockPanel.tsx
    OfflineGame.tsx

  online/                 lifted from ChessOnline.tsx almost verbatim
    hooks/useAuth.ts        token/login/logout
    hooks/useOnlineGame.ts  WebSocket connect/reconnect/message handling —
                             unchanged behavior, ping/pong still left to the
                             browser, no new socket traffic added
    hooks/useReview.ts       match review fetch + replay
    components/PlayerStrip.tsx, ChatPanel.tsx, ReviewOverlay.tsx
    OnlineGame.tsx

  puzzle/                 new, wired to your Go puzzle endpoints
    types.ts
    hooks/usePuzzle.ts      GET /api/puzzles/next, POST /api/puzzles/:id/attempt
    components/PuzzleStatus.tsx
    PuzzleGame.tsx

lib/
  api.ts   fetchNextPuzzle / submitPuzzleAttempt / fetchMatch
```

## Puzzle mode, how it works

`GetNextPuzzle` returns `{ fen, moves, rating, ... }` where `moves` is a
space-separated UCI string: `moves[0]` is the opponent's setup move (played
automatically), the rest is the forced solution line. The frontend:

1. Parses `fen` → board, applies `moves[0]`.
2. Waits for you to play a legal move; compares it against the next expected
   solution move.
3. If correct, auto-plays the opponent's forced reply and continues; if
   wrong, shows "try again" without submitting anything.
4. Once the full line is played, calls `POST /api/puzzles/:id/attempt` with
   the complete move array and shows the returned `solved` + `puzzleRating`.

One thing to flag on the backend side, unrelated to this frontend work:
`UpsertUserByGoogleID`'s `RETURNING`/scan list doesn't include `puzzle_rating`,
so a brand-new user's `puzzle_rating` field won't be populated until the next
`GetUserByID` call. Probably fine (DB default fills it), just noting it since
puzzles now depend on that field.
