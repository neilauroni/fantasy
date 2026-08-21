'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';

interface Player {
  id: number;
  name: string;
  team_id: number | null;
  team_name: string | null;
  total_points: number;
  drink_count: number;
}

interface Team {
  id: number;
  name: string;
  total_points: number;
}

type AccessState = 'checking' | 'locked' | 'unlocked' | 'denied';

export default function ManagePage() {
  const router = useRouter();
  const [teams, setTeams] = useState<Team[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [leagueId, setLeagueId] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [accessState, setAccessState] = useState<AccessState>('checking');
  const [passwordRequired, setPasswordRequired] = useState(true);
  const [managePassword, setManagePassword] = useState('');
  const [unlocking, setUnlocking] = useState(false);
  const [accessError, setAccessError] = useState('');

  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  const [assignTeamId, setAssignTeamId] = useState('');
  const [assignPlayerId, setAssignPlayerId] = useState('');
  const [newTeamName, setNewTeamName] = useState('');
  const [editingTeamId, setEditingTeamId] = useState<number | null>(null);
  const [editingTeamName, setEditingTeamName] = useState('');
  const [movingPlayerId, setMovingPlayerId] = useState<number | null>(null);

  const notify = (text: string, error = false) => {
    setMessage(text);
    setIsError(error);
    setTimeout(() => setMessage(''), 3000);
  };

  useEffect(() => {
    fetch('/api/auth/me')
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (!data || data.state !== 'ready') {
          router.replace('/');
          return;
        }
        const lid = data.league?.id?.toString() || data.player?.league_id?.toString() || null;
        setLeagueId(lid);
        setAuthChecked(true);
      })
      .catch(() => router.replace('/'));
  }, [router]);

  // Management controls stay hidden until the server confirms this session is
  // both a league owner (or admin) and currently unlocked.
  const checkAccess = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/manage-access');
      if (res.status === 401) {
        router.replace('/');
        return;
      }
      if (!res.ok) {
        setAccessState('denied');
        return;
      }
      const data = await res.json();
      setPasswordRequired(data.passwordRequired !== false);
      setAccessState(data.authorized ? 'unlocked' : 'locked');
    } catch {
      setAccessState('denied');
    }
  }, [router]);

  useEffect(() => {
    if (authChecked) checkAccess();
  }, [authChecked, checkAccess]);

  const fetchData = useCallback(async () => {
    try {
      const leagueParam = leagueId ? `?leagueId=${leagueId}` : '';
      const [teamsRes, playersRes] = await Promise.all([
        fetch(`/api/teams${leagueParam}`),
        fetch(`/api/players${leagueParam}`),
      ]);
      if (teamsRes.ok) {
        const data = await teamsRes.json();
        setTeams(Array.isArray(data) ? data : []);
      }
      if (playersRes.ok) {
        const data = await playersRes.json();
        setPlayers(Array.isArray(data) ? data : []);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    }
  }, [leagueId]);

  useEffect(() => {
    if (accessState === 'unlocked') fetchData();
  }, [accessState, fetchData]);

  const unlock = async () => {
    if (!managePassword) return;
    setUnlocking(true);
    setAccessError('');
    try {
      const res = await fetch('/api/auth/manage-access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: managePassword }),
      });
      const data = await res.json().catch(() => ({}));
      // Never keep the entered value around, successful or not.
      setManagePassword('');
      if (res.ok && data.authorized) {
        setAccessState('unlocked');
        return;
      }
      setAccessError(data.error || 'Unable to unlock management access.');
    } catch {
      setAccessError('An error occurred. Please try again.');
    } finally {
      setUnlocking(false);
    }
  };

  const lock = async () => {
    try {
      await fetch('/api/auth/manage-access', { method: 'DELETE' });
    } catch {
      // fall through to the re-check below
    }
    setTeams([]);
    setPlayers([]);
    setEditingTeamId(null);
    setMovingPlayerId(null);
    setAccessState('checking');
    checkAccess();
  };

  /** Runs a management mutation and surfaces the backend error body. */
  const manageRequest = async (
    input: string,
    init: RequestInit,
    fallback: string,
  ): Promise<boolean> => {
    try {
      const res = await fetch(input, init);
      if (res.ok) return true;
      const data = await res.json().catch(() => ({}));
      if (data.code === 'MANAGE_AUTH_REQUIRED') {
        setAccessState('locked');
        setAccessError('Your management session expired. Enter the password again.');
        return false;
      }
      notify(data.error || fallback, true);
      return false;
    } catch (error) {
      console.error(fallback, error);
      notify(fallback, true);
      return false;
    }
  };

  const createTeam = async () => {
    if (!newTeamName.trim() || !leagueId) return;
    const ok = await manageRequest(
      '/api/teams',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newTeamName.trim(), leagueId: Number(leagueId) }),
      },
      'Failed to create team.',
    );
    if (ok) {
      setNewTeamName('');
      notify('Team created.');
      await fetchData();
    }
  };

  const assignFreeAgent = async () => {
    if (!assignTeamId || !assignPlayerId) {
      notify('Select a team and a free agent.', true);
      return;
    }
    const ok = await manageRequest(
      '/api/teams/manage',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teamId: Number(assignTeamId), playerId: Number(assignPlayerId) }),
      },
      'Failed to assign player.',
    );
    if (ok) {
      setAssignPlayerId('');
      notify('Player assigned.');
      await fetchData();
    }
  };

  const removePlayer = async (playerId: number, playerName: string) => {
    if (!confirm(`Remove ${playerName} from their team? They stay in the league as a free agent.`)) {
      return;
    }
    const ok = await manageRequest(
      `/api/players/manage?id=${playerId}`,
      { method: 'DELETE' },
      'Failed to remove player.',
    );
    if (ok) {
      notify(`${playerName} is now a free agent.`);
      await fetchData();
    }
  };

  const movePlayer = async (playerId: number, playerName: string, newTeamId: number) => {
    const ok = await manageRequest(
      '/api/players/manage',
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId, newTeamId }),
      },
      'Failed to move player.',
    );
    setMovingPlayerId(null);
    if (ok) {
      notify(`${playerName} moved.`);
      await fetchData();
    }
  };

  const updateTeamName = async (teamId: number) => {
    if (!editingTeamName.trim()) {
      setEditingTeamId(null);
      return;
    }
    const ok = await manageRequest(
      '/api/teams/manage',
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teamId, newName: editingTeamName.trim() }),
      },
      'Failed to rename team.',
    );
    if (ok) {
      setEditingTeamId(null);
      setEditingTeamName('');
      await fetchData();
    }
  };

  const freeAgents = players.filter(p => p.team_id === null);

  const bottomNav = (
    <nav className="fixed bottom-0 inset-x-0 bg-app-card/90 backdrop-blur-xl border-t border-app-separator z-50">
      <div className="flex items-stretch justify-around max-w-lg mx-auto" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <button onClick={() => router.push('/dashboard')} className="flex-1 flex flex-col items-center pt-2 pb-1 text-label-tertiary active:text-app-accent transition-colors">
          <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="12" width="5" height="9" rx="1" />
            <rect x="9.5" y="4" width="5" height="17" rx="1" />
            <rect x="16" y="8" width="5" height="13" rx="1" />
          </svg>
          <span className="text-[10px] mt-0.5 font-medium">Leaderboard</span>
        </button>
        <button onClick={() => router.push('/score')} className="flex-1 flex flex-col items-center pt-2 pb-1 text-label-tertiary active:text-app-accent transition-colors">
          <svg className="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 8v8M8 12h8" />
          </svg>
          <span className="text-[10px] mt-0.5 font-medium">Score</span>
        </button>
        <button className="flex-1 flex flex-col items-center pt-2 pb-1 text-app-accent">
          <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
            <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" />
          </svg>
          <span className="text-[10px] mt-0.5 font-medium">Manage</span>
        </button>
      </div>
    </nav>
  );

  const shell = (body: React.ReactNode) => (
    <div className="h-screen bg-app-bg flex flex-col overflow-hidden">
      <header className="bg-app-card/80 backdrop-blur-lg border-b border-app-separator shrink-0 z-40" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="px-5 py-3 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-white">Manage</h1>
            <p className="text-label-secondary text-sm">Teams &amp; Players</p>
          </div>
          {accessState === 'unlocked' && passwordRequired && (
            <button
              onClick={lock}
              className="bg-app-elevated active:opacity-80 text-label-secondary font-medium py-2 px-3.5 rounded-xl transition-opacity text-xs"
            >
              Lock
            </button>
          )}
        </div>
      </header>

      <div className="flex-1 overflow-y-auto min-h-0">
        <div className="px-4 pt-4" style={{ paddingBottom: 'max(96px, calc(76px + env(safe-area-inset-bottom)))' }}>
          {body}
        </div>
      </div>

      {bottomNav}
    </div>
  );

  if (accessState === 'checking') {
    return shell(
      <div className="text-label-secondary text-center py-16 text-sm">Loading...</div>
    );
  }

  if (accessState === 'denied') {
    return shell(
      <div className="bg-app-card rounded-2xl p-6 text-center">
        <h2 className="text-base font-bold text-white mb-2">Manager Access Only</h2>
        <p className="text-label-secondary text-sm">
          Only the owner of this league can manage teams and rosters. Ask your
          league owner to make roster changes.
        </p>
      </div>
    );
  }

  if (accessState === 'locked') {
    return shell(
      <div className="bg-app-card rounded-2xl p-6">
        <h2 className="text-base font-bold text-white mb-1.5">Manager Password</h2>
        <p className="text-label-secondary text-sm mb-4">
          Enter the management password to unlock roster controls for 12 hours.
        </p>
        <input
          type="password"
          name="manage-password"
          autoComplete="off"
          value={managePassword}
          onChange={(e) => { setManagePassword(e.target.value); setAccessError(''); }}
          onKeyDown={(e) => e.key === 'Enter' && unlock()}
          placeholder="Management password"
          className="w-full px-4 py-3.5 bg-app-elevated text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-app-accent placeholder:text-label-tertiary"
        />
        {accessError && <p className="text-app-red text-sm mt-2">{accessError}</p>}
        <button
          onClick={unlock}
          disabled={!managePassword || unlocking}
          className="w-full mt-4 bg-app-accent active:opacity-80 disabled:opacity-40 text-white font-semibold py-3.5 px-4 rounded-xl transition-opacity"
        >
          {unlocking ? 'Unlocking...' : 'Unlock'}
        </button>
      </div>
    );
  }

  return shell(
    <>
      {message && (
        <div className={`rounded-2xl p-3.5 mb-4 text-center font-semibold text-sm ${
          isError
            ? 'bg-app-red/10 border border-app-red/20 text-app-red'
            : 'bg-app-green/10 border border-app-green/20 text-app-green'
        }`}>
          {message}
        </div>
      )}

      {/* Create Team */}
      <div className="bg-app-card rounded-2xl p-4 mb-5">
        <h2 className="text-base font-bold text-white mb-3">Create Team</h2>
        <div className="flex gap-2.5">
          <input
            type="text"
            value={newTeamName}
            onChange={(e) => setNewTeamName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && createTeam()}
            placeholder="Team name"
            className="flex-1 px-4 py-3 bg-app-elevated text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-app-accent text-sm placeholder:text-label-tertiary"
          />
          <button
            onClick={createTeam}
            disabled={!newTeamName.trim()}
            className="bg-app-green active:opacity-80 disabled:opacity-40 text-white font-semibold py-3 px-5 rounded-xl transition-opacity text-sm"
          >
            Create
          </button>
        </div>
      </div>

      {/* Assign Free Agent */}
      <div className="bg-app-card rounded-2xl p-4 mb-5">
        <h2 className="text-base font-bold text-white mb-1">Assign Free Agent</h2>
        <p className="text-label-tertiary text-xs mb-3">
          Only registered league members can be rostered. Players join as free
          agents when they enter the league.
        </p>
        {freeAgents.length === 0 ? (
          <p className="text-label-secondary text-sm py-2">No free agents available.</p>
        ) : (
          <div className="space-y-2.5">
            <select
              value={assignPlayerId}
              onChange={(e) => setAssignPlayerId(e.target.value)}
              className="w-full px-4 py-3 bg-app-elevated text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-app-accent text-sm"
            >
              <option value="">Select a free agent</option>
              {freeAgents.map((player) => (
                <option key={player.id} value={player.id}>
                  {player.name} &mdash; {player.total_points} pts
                </option>
              ))}
            </select>
            <div className="flex gap-2.5">
              <select
                value={assignTeamId}
                onChange={(e) => setAssignTeamId(e.target.value)}
                className="flex-1 px-4 py-3 bg-app-elevated text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-app-accent text-sm"
              >
                <option value="">Select a team</option>
                {teams.map((team) => (
                  <option key={team.id} value={team.id}>
                    {team.name}
                  </option>
                ))}
              </select>
              <button
                onClick={assignFreeAgent}
                disabled={!assignTeamId || !assignPlayerId}
                className="bg-app-accent active:opacity-80 disabled:opacity-40 text-white font-semibold py-3 px-5 rounded-xl transition-opacity text-sm"
              >
                Assign
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Teams */}
      <div className="bg-app-card rounded-2xl overflow-hidden mb-5">
        <div className="px-4 py-3 border-b border-app-separator">
          <h2 className="text-base font-bold text-white">Teams</h2>
        </div>
        {teams.length === 0 ? (
          <div className="p-6 text-center text-label-secondary text-sm">No teams yet.</div>
        ) : (
          <div className="divide-y divide-app-separator">
            {teams.map((team) => (
              <div key={team.id} className="px-4 py-3 flex items-center justify-between">
                {editingTeamId === team.id ? (
                  <div className="flex-1 flex items-center gap-2">
                    <input
                      type="text"
                      value={editingTeamName}
                      onChange={(e) => setEditingTeamName(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && updateTeamName(team.id)}
                      className="flex-1 px-3 py-2 bg-app-bg text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-app-accent text-sm"
                      autoFocus
                    />
                    <button
                      onClick={() => updateTeamName(team.id)}
                      className="text-app-green text-xs font-semibold px-2"
                    >
                      Save
                    </button>
                    <button
                      onClick={() => { setEditingTeamId(null); setEditingTeamName(''); }}
                      className="text-label-tertiary text-xs font-semibold px-2"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <>
                    <div>
                      <div className="text-white font-semibold text-sm">{team.name}</div>
                      <div className="text-label-tertiary text-xs">{team.total_points} points</div>
                    </div>
                    <button
                      onClick={() => { setEditingTeamId(team.id); setEditingTeamName(team.name); }}
                      className="text-app-blue text-xs font-semibold px-3 py-1.5 rounded-lg active:bg-app-blue/10 transition-colors"
                    >
                      Rename
                    </button>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Players */}
      <div className="bg-app-card rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-app-separator">
          <h2 className="text-base font-bold text-white">All Players</h2>
        </div>
        {players.length === 0 ? (
          <div className="p-6 text-center text-label-secondary text-sm">No players yet.</div>
        ) : (
          <div className="divide-y divide-app-separator">
            {players.map((player) => (
              <div key={player.id} className="px-4 py-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-white font-semibold text-sm">{player.name}</div>
                    <div className="text-label-tertiary text-xs">
                      {player.team_id === null ? 'Free Agent' : player.team_name}
                      {' · '}{player.total_points} pts{' · '}{player.drink_count} drinks
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setMovingPlayerId(movingPlayerId === player.id ? null : player.id)}
                      className="text-app-blue text-xs font-semibold px-2.5 py-1.5 rounded-lg active:bg-app-blue/10 transition-colors"
                    >
                      {player.team_id === null ? 'Assign' : 'Move'}
                    </button>
                    {player.team_id !== null && (
                      <button
                        onClick={() => removePlayer(player.id, player.name)}
                        className="text-app-red text-xs font-semibold px-2.5 py-1.5 rounded-lg active:bg-app-red/10 transition-colors"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>

                {movingPlayerId === player.id && (
                  <div className="mt-2.5 flex gap-2">
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        const target = Number(e.target.value);
                        if (target) movePlayer(player.id, player.name, target);
                      }}
                      className="flex-1 px-3 py-2 bg-app-elevated text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-app-accent text-sm"
                      autoFocus
                    >
                      <option value="">Move to team...</option>
                      {teams
                        .filter((team) => team.id !== player.team_id)
                        .map((team) => (
                          <option key={team.id} value={team.id}>
                            {team.name}
                          </option>
                        ))}
                    </select>
                    <button
                      onClick={() => setMovingPlayerId(null)}
                      className="text-label-tertiary text-xs font-semibold px-3"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
