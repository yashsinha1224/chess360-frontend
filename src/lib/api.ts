const API_URL = process.env.NEXT_PUBLIC_API_URL;

function authHeaders(token: string) {
  return { Authorization: `Bearer ${token}` };
}

export async function fetchNextPuzzle(token: string) {
  const res = await fetch(`${API_URL}/api/puzzles/next`, { headers: authHeaders(token) });
  if (!res.ok) throw new Error(`failed to load puzzle (${res.status})`);
  return res.json();
}

export async function submitPuzzleAttempt(token: string, puzzleId: string, moves: string[]) {
  const res = await fetch(`${API_URL}/api/puzzles/${puzzleId}/attempt`, {
    method: 'POST',
    headers: { ...authHeaders(token), 'Content-Type': 'application/json' },
    body: JSON.stringify({ moves }),
  });
  if (!res.ok) throw new Error(`failed to submit attempt (${res.status})`);
  return res.json();
}

export async function fetchMatch(token: string, matchId: string) {
  const res = await fetch(`${API_URL}/api/matches/${matchId}`, { headers: authHeaders(token) });
  if (!res.ok) throw new Error(`request failed (${res.status})`);
  return res.json();
}
