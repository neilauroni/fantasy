'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';

interface League {
  id: number;
  name: string;
  invite_code: string;
  team_count: number;
  player_count: number;
  is_owner?: boolean;
}

interface Team {
  id: number;
  name: string;
  league_id: number;
  total_points: number;
  player_count: number;
}

interface Player {
  id: number;
  name: string;
  team_id: number | null;
  team_name: string | null;
  league_id: number;
  league_name: string;
  total_points: number;
  drink_count: number;
}

interface Membership {
  player_id: number;
  player_name: string;
  league_id: number;
  league_name: string;
  team_id: number | null;
  team_name: string | null;
}

interface RegisteredUser {
  id: number;
  username: string;
  is_admin: boolean;
  created_at: string;
  memberships: Membership[];
}

interface ActiveEvent {
  id: number;
  league_id: number;
  multiplier: number;
  remaining_ms: number;
  already_active?: boolean;
}

export default function AdminPage() {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [leagues, setLeagues] = useState<League[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [users, setUsers] = useState<RegisteredUser[]>([]);
  const [activeEvents, setActiveEvents] = useState<Record<number, ActiveEvent>>({});
  const [triggering, setTriggering] = useState<number | null>(null);
  const [message, setMessage] = useState('');

  const [createTeamLeagueId, setCreateTeamLeagueId] = useState('');
  const [newTeamName, setNewTeamName] = useState('');

  const [assignLeagueId, setAssignLeagueId] = useState('');
  const [assignPlayerId, setAssignPlayerId] = useState('');
  const [assignTeamId, setAssignTeamId] = useState('');

  const [editingTeamId, setEditingTeamId] = useState<number | null>(null);
  const [editingTeamName, setEditingTeamName] = useState('');
  const [expandedLeague, setExpandedLeague] = useState<number | null>(null);
  const [movingPlayerId, setMovingPlayerId] = useState<number | null>(null);
  const [showUsers, setShowUsers] = useState(false);

  const notify = (text: string) => {
    setMessage(text);
    setTimeout(() => setMessage(''), 3000);
  };

  // An administrator without a league persona still needs the global console,
  // so admin status is checked before the `ready` auth state.
  useEffect(() => {
    fetch('/api/auth/me')
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (!data) {
          router.replace('/');
          return;
        }
        if (data.account?.isAdmin) {
          setAuthorized(true);
          setCheckingAuth(false);
          return;
        }
        router.replace(data.state === 'ready' ? '/dashboard' : '/');
      })
      .catch(() => router.replace('/'));
  }, [router]);

  const fetchAllData = useCallback(async () => {
    try {
      const [leaguesRes, teamsRes, playersRes, usersRes] = await Promise.all([
        fetch('/api/leagues'),
        fetch('/api/teams'),
        fetch('/api/players'),
        fetch('/api/admin/users'),
      ]);

      // Each response body is parsed exactly once.
      const leaguesData: League[] = leaguesRes.ok ? await leaguesRes.json() : [];
      if (leaguesRes.ok) setLeagues(leaguesData);
      if (teamsRes.ok) setTeams(await teamsRes.json());
      if (playersRes.ok) setPlayers(await playersRes.json());
      if (usersRes.ok) setUsers(await usersRes.json());

      for (const league of leaguesData) {
        try {
          const eventResponse = await fetch(`/api/events/active?leagueId=${league.id}`);
          if (eventResponse.ok) {
            const eventData = await eventResponse.json();
            if (eventData && eventData.remaining_ms > 0) {
              setActiveEvents(prev => ({ ...prev, [league.id]: eventData }));
            }
          }
        } catch {
          // skip individual event check failures
        }
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    }
  }, []);

  useEffect(() => {
    if (authorized) {
      fetchAllData();
      const interval = setInterval(fetchAllData, 5000);
      return () => clearInterval(interval);
    }
  }, [authorized, fetchAllData]);

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveEvents(prev => {
        const updated: Record<number, ActiveEvent> = {};
        for (const [key, event] of Object.entries(prev)) {
          const newRemaining = event.remaining_ms - 1000;
          if (newRemaining > 0) {
            updated[Number(key)] = { ...event, remaining_ms: newRemaining };
          }
        }
        return updated;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  /** Runs a mutation and surfaces the backend error body verbatim. */
  const adminRequest = async (
    input: string,
    init: RequestInit,
    fallback: string,
  ): Promise<boolean> => {
    try {
      const res = await fetch(input, init);
      if (res.ok) return true;
      const data = await res.json().catch(() => ({}));
      notify(data.error || fallback);
      return false;
    } catch (error) {
      console.error(fallback, error);
      notify(fallback);
      return false;
    }
  };

  const triggerHappyHour = async (leagueId: number) => {
    setTriggering(leagueId);
    setMessage('');

    try {
      const response = await fetch(`/api/events/active?leagueId=${leagueId}`, {
        method: 'POST',
      });
      const data = await response.json();

      if (!response.ok) {
        notify(data.error || 'Failed to trigger Happy Hour');
      } else if (data.already_active) {
        notify('Happy Hour is already active in this league!');
      } else {
        notify('Happy Hour activated! Double points for 10 minutes.');
        setActiveEvents(prev => ({ ...prev, [leagueId]: data }));
      }
    } catch (error) {
      console.error('Error triggering happy hour:', error);
      notify('Failed to trigger Happy Hour');
    }

    setTriggering(null);
  };

  const deleteLeague = async (leagueId: number, leagueName: string) => {
    if (!confirm(`Delete league "${leagueName}" and ALL its teams, players, and drinks?`)) {
      return;
    }
    const ok = await adminRequest(
      `/api/leagues?id=${leagueId}`,
      { method: 'DELETE' },
      'Failed to delete league.',
    );
    if (ok) {
      notify(`League "${leagueName}" deleted.`);
      await fetchAllData();
    }
  };

  const createTeam = async () => {
    if (!createTeamLeagueId || !newTeamName.trim()) {
      notify('Select a league and enter a team name.');
      return;
    }
    const ok = await adminRequest(
      '/api/teams',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newTeamName.trim(), leagueId: Number(createTeamLeagueId) }),
      },
      'Failed to create team.',
    );
    if (ok) {
      setNewTeamName('');
      notify('Team created.');
      await fetchAllData();
    }
  };

  const deleteTeam = async (teamId: number, teamName: string) => {
    if (!confirm(`Delete team "${teamName}"? Players become free agents.`)) {
      return;
    }
    const ok = await adminRequest(
      `/api/teams?id=${teamId}`,
      { method: 'DELETE' },
      'Failed to delete team.',
    );
    if (ok) {
      notify(`Team "${teamName}" deleted. Players are now free agents.`);
      await fetchAllData();
    }
  };

  const assignFreeAgent = async () => {
    if (!assignTeamId || !assignPlayerId) {
      notify('Select a free agent and a team.');
      return;
    }
    const ok = await adminRequest(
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
      await fetchAllData();
    }
  };

  const removePlayer = async (playerId: number, playerName: string) => {
    if (!confirm(`Unassign ${playerName} from their team? They stay in the league as a free agent.`)) return;
    const ok = await adminRequest(
      `/api/players/manage?id=${playerId}`,
      { method: 'DELETE' },
      'Failed to unassign player.',
    );
    if (ok) {
      notify(`${playerName} unassigned.`);
      await fetchAllData();
    }
  };

  const movePlayer = async (playerId: number, playerName: string, newTeamId: number) => {
    const ok = await adminRequest(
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
      await fetchAllData();
    }
  };

  const updateTeamName = async (teamId: number) => {
    if (!editingTeamName.trim()) {
      setEditingTeamId(null);
      return;
    }
    const ok = await adminRequest(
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
      await fetchAllData();
    }
  };

  const formatCountdown = (ms: number): string => {
    const totalSeconds = Math.max(0, Math.floor(ms / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const formatDate = (value: string): string => {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleDateString();
  };

  // Membership rows carry the owning account, so free agents can be labeled
  // with the username behind the league profile.
  const accountByPlayerId = new Map<number, RegisteredUser>();
  for (const user of users) {
    for (const membership of user.memberships) {
      accountByPlayerId.set(membership.player_id, user);
    }
  }

  const assignLeague = assignLeagueId ? Number(assignLeagueId) : null;
  const assignableFreeAgents = players.filter(
    p => p.team_id === null && (assignLeague === null || p.league_id === assignLeague),
  );
  const assignableTeams = teams.filter(
    t => assignLeague === null || t.league_id === assignLeague,
  );

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-app-bg flex items-center justify-center">
        <div className="text-label-secondary text-lg">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-app-bg" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="max-w-2xl mx-auto px-4 pt-4 pb-8" style={{ paddingBottom: 'max(32px, env(safe-area-inset-bottom))' }}>
        <div className="flex items-center justify-between mb-5">
          <h1 className="text-xl font-bold text-white">Admin Console</h1>
          <button
            onClick={() => router.push('/dashboard')}
            className="bg-app-elevated active:opacity-80 text-white font-medium py-2 px-4 rounded-xl transition-opacity text-sm"
          >
            Dashboard
          </button>
        </div>

        {message && (
          <div className={`rounded-2xl p-4 mb-5 text-center font-semibold text-sm ${
            message.includes('Failed') || message.includes('denied') || message.includes('required')
              ? 'bg-app-red/10 border border-app-red/20 text-app-red'
              : 'bg-app-green/10 border border-app-green/20 text-app-green'
          }`}>
            {message}
          </div>
        )}

        {/* Happy Hour Control */}
        <div className="bg-app-card rounded-2xl overflow-hidden mb-5">
          <div className="px-4 py-3 border-b border-app-separator">
            <h2 className="text-base font-bold text-white">Happy Hour Control</h2>
            <p className="text-label-tertiary text-xs mt-0.5">Activate double points for 10 minutes</p>
          </div>

          {leagues.length === 0 ? (
            <div className="p-8 text-center text-label-secondary text-sm">No leagues found</div>
          ) : (
            <div className="divide-y divide-app-separator">
              {leagues.map((league) => {
                const activeEvent = activeEvents[league.id];
                const isActive = activeEvent && activeEvent.remaining_ms > 0;

                return (
                  <div key={league.id} className="px-4 py-3.5">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-white font-semibold">{league.name}</div>
                        <div className="text-label-tertiary text-xs">
                          {league.team_count} teams &middot; {league.player_count} players
                          <span className="text-label-quaternary ml-2 font-mono">{league.invite_code}</span>
                        </div>
                      </div>

                      {isActive ? (
                        <div className="bg-app-yellow/10 border border-app-yellow/20 text-center py-2 px-4 rounded-xl">
                          <div className="text-app-yellow text-[10px] font-bold">ACTIVE</div>
                          <div className="text-app-yellow text-base font-mono font-bold">{formatCountdown(activeEvent.remaining_ms)}</div>
                        </div>
                      ) : (
                        <button
                          onClick={() => triggerHappyHour(league.id)}
                          disabled={triggering === league.id}
                          className="bg-app-yellow/20 active:opacity-80 disabled:opacity-40 text-app-yellow font-semibold py-2.5 px-5 rounded-xl transition-opacity text-sm"
                        >
                          {triggering === league.id ? 'Starting...' : 'Start'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Roster Tools */}
        <div className="bg-app-card rounded-2xl overflow-hidden mb-5">
          <div className="px-4 py-3 border-b border-app-separator">
            <h2 className="text-base font-bold text-white">Roster Tools</h2>
          </div>

          {/* Create Team */}
          <div className="px-4 py-3.5 border-b border-app-separator">
            <h3 className="text-xs font-bold text-label-tertiary uppercase mb-2.5">Create Blank Team</h3>
            <div className="flex gap-2">
              <select
                value={createTeamLeagueId}
                onChange={(e) => setCreateTeamLeagueId(e.target.value)}
                className="flex-1 px-3 py-2.5 bg-app-elevated text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-app-accent text-sm"
              >
                <option value="">Select league</option>
                {leagues.map((league) => (
                  <option key={league.id} value={league.id}>{league.name}</option>
                ))}
              </select>
              <input
                type="text"
                value={newTeamName}
                onChange={(e) => setNewTeamName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && createTeam()}
                placeholder="Team name"
                className="flex-1 px-3 py-2.5 bg-app-elevated text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-app-accent text-sm placeholder:text-label-tertiary"
              />
              <button
                onClick={createTeam}
                className="bg-app-green active:opacity-80 text-app-ink font-semibold py-2.5 px-4 rounded-xl transition-opacity text-sm"
              >
                Create
              </button>
            </div>
          </div>

          {/* Assign Free Agent */}
          <div className="px-4 py-3.5">
            <h3 className="text-xs font-bold text-label-tertiary uppercase mb-1">Assign Free Agent</h3>
            <p className="text-label-quaternary text-[11px] mb-2.5">
              Only registered league members can be rostered.
            </p>
            <div className="space-y-2">
              <select
                value={assignLeagueId}
                onChange={(e) => {
                  setAssignLeagueId(e.target.value);
                  setAssignPlayerId('');
                  setAssignTeamId('');
                }}
                className="w-full px-3 py-2.5 bg-app-elevated text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-app-accent text-sm"
              >
                <option value="">All leagues</option>
                {leagues.map((league) => (
                  <option key={league.id} value={league.id}>{league.name}</option>
                ))}
              </select>
              <div className="flex gap-2">
                <select
                  value={assignPlayerId}
                  onChange={(e) => setAssignPlayerId(e.target.value)}
                  className="flex-1 px-3 py-2.5 bg-app-elevated text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-app-accent text-sm"
                >
                  <option value="">
                    {assignableFreeAgents.length === 0 ? 'No free agents' : 'Select free agent'}
                  </option>
                  {assignableFreeAgents.map((player) => {
                    const account = accountByPlayerId.get(player.id);
                    return (
                      <option key={player.id} value={player.id}>
                        {player.name}
                        {account && account.username !== player.name ? ` (@${account.username})` : ''}
                        {' — '}{player.league_name}
                      </option>
                    );
                  })}
                </select>
                <select
                  value={assignTeamId}
                  onChange={(e) => setAssignTeamId(e.target.value)}
                  className="flex-1 px-3 py-2.5 bg-app-elevated text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-app-accent text-sm"
                >
                  <option value="">Select team</option>
                  {assignableTeams.map((team) => (
                    <option key={team.id} value={team.id}>{team.name}</option>
                  ))}
                </select>
                <button
                  onClick={assignFreeAgent}
                  disabled={!assignPlayerId || !assignTeamId}
                  className="bg-app-accent active:opacity-80 disabled:opacity-40 text-app-ink font-semibold py-2.5 px-4 rounded-xl transition-opacity text-sm"
                >
                  Assign
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Manage Leagues & Teams */}
        <div className="bg-app-card rounded-2xl overflow-hidden mb-5">
          <div className="px-4 py-3 border-b border-app-separator">
            <h2 className="text-base font-bold text-white">Manage Leagues &amp; Teams</h2>
          </div>

          {leagues.length === 0 ? (
            <div className="p-8 text-center text-label-secondary text-sm">No leagues found</div>
          ) : (
            <div className="divide-y divide-app-separator">
              {leagues.map((league) => {
                const leagueTeams = teams.filter(t => t.league_id === league.id);
                const leagueFreeAgents = players.filter(p => p.league_id === league.id && p.team_id === null);
                const isExpanded = expandedLeague === league.id;

                return (
                  <div key={league.id}>
                    <div className="px-4 py-3 flex items-center justify-between bg-app-bg/30">
                      <button
                        onClick={() => setExpandedLeague(isExpanded ? null : league.id)}
                        className="flex-1 text-left"
                      >
                        <div className="text-white font-semibold">{league.name}</div>
                        <div className="text-label-quaternary text-xs font-mono">{league.invite_code} &middot; {leagueTeams.length} teams</div>
                      </button>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setExpandedLeague(isExpanded ? null : league.id)}
                          className="text-label-tertiary text-sm px-2"
                        >
                          {isExpanded ? '▼' : '▶'}
                        </button>
                        <button
                          onClick={() => deleteLeague(league.id, league.name)}
                          className="bg-app-red/10 active:bg-app-red text-app-red active:text-white px-3 py-1 rounded-lg text-xs font-semibold transition-colors"
                        >
                          Delete
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="px-4 pb-3">
                        {leagueTeams.length === 0 ? (
                          <div className="py-4 text-center text-label-tertiary text-sm">No teams in this league</div>
                        ) : (
                          <div className="space-y-2.5 mt-2.5">
                            {leagueTeams.map((team) => {
                              const teamPlayers = players.filter(p => p.team_id === team.id);

                              return (
                                <div key={team.id} className="bg-app-elevated rounded-xl overflow-hidden">
                                  <div className="px-3.5 py-2.5 flex items-center justify-between">
                                    {editingTeamId === team.id ? (
                                      <div className="flex-1 flex items-center gap-2">
                                        <input
                                          type="text"
                                          value={editingTeamName}
                                          onChange={(e) => setEditingTeamName(e.target.value)}
                                          onKeyDown={(e) => e.key === 'Enter' && updateTeamName(team.id)}
                                          className="flex-1 px-3 py-1.5 bg-app-bg text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-app-accent text-sm"
                                          autoFocus
                                        />
                                        <button onClick={() => updateTeamName(team.id)} className="text-app-green text-xs font-semibold px-2">Save</button>
                                        <button onClick={() => { setEditingTeamId(null); setEditingTeamName(''); }} className="text-label-tertiary text-xs font-semibold px-2">Cancel</button>
                                      </div>
                                    ) : (
                                      <>
                                        <div>
                                          <span className="text-white font-semibold text-sm">{team.name}</span>
                                          <span className="text-label-tertiary text-xs ml-2">{team.total_points} pts &middot; {teamPlayers.length} players</span>
                                        </div>
                                        <div className="flex items-center gap-3">
                                          <button onClick={() => { setEditingTeamId(team.id); setEditingTeamName(team.name); }} className="text-app-blue text-xs font-semibold">Rename</button>
                                          <button onClick={() => deleteTeam(team.id, team.name)} className="text-app-red text-xs font-semibold">Delete</button>
                                        </div>
                                      </>
                                    )}
                                  </div>

                                  {teamPlayers.length > 0 && (
                                    <div className="border-t border-app-separator/50">
                                      {teamPlayers.map((player) => (
                                        <div key={player.id} className="px-3.5 py-2 border-b border-app-separator/30 last:border-b-0">
                                          <div className="flex items-center justify-between">
                                            <div>
                                              <span className="text-label-primary text-sm">{player.name}</span>
                                              <span className="text-label-quaternary text-xs ml-2">{player.total_points} pts &middot; {player.drink_count} drinks</span>
                                            </div>
                                            <div className="flex items-center gap-3">
                                              <button
                                                onClick={() => setMovingPlayerId(movingPlayerId === player.id ? null : player.id)}
                                                className="text-app-blue text-xs"
                                              >
                                                Move
                                              </button>
                                              <button onClick={() => removePlayer(player.id, player.name)} className="text-app-red text-xs">Unassign</button>
                                            </div>
                                          </div>

                                          {movingPlayerId === player.id && (
                                            <div className="mt-2 flex gap-2">
                                              <select
                                                defaultValue=""
                                                onChange={(e) => {
                                                  const target = Number(e.target.value);
                                                  if (target) movePlayer(player.id, player.name, target);
                                                }}
                                                className="flex-1 px-3 py-1.5 bg-app-bg text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-app-accent text-sm"
                                                autoFocus
                                              >
                                                <option value="">Move to team...</option>
                                                {leagueTeams
                                                  .filter(t => t.id !== player.team_id)
                                                  .map(t => (
                                                    <option key={t.id} value={t.id}>{t.name}</option>
                                                  ))}
                                              </select>
                                              <button
                                                onClick={() => setMovingPlayerId(null)}
                                                className="text-label-tertiary text-xs font-semibold px-2"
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
                              );
                            })}
                          </div>
                        )}

                        {leagueFreeAgents.length > 0 && (
                          <div className="mt-2.5 bg-app-elevated rounded-xl overflow-hidden">
                            <div className="px-3.5 py-2 border-b border-app-separator/50">
                              <span className="text-label-tertiary text-xs font-bold uppercase">Free Agents</span>
                            </div>
                            {leagueFreeAgents.map((player) => (
                              <div key={player.id} className="px-3.5 py-2 border-b border-app-separator/30 last:border-b-0">
                                <div className="flex items-center justify-between">
                                  <div>
                                    <span className="text-label-primary text-sm">{player.name}</span>
                                    <span className="text-label-quaternary text-xs ml-2">{player.total_points} pts &middot; {player.drink_count} drinks</span>
                                  </div>
                                  {leagueTeams.length > 0 && (
                                    <button
                                      onClick={() => setMovingPlayerId(movingPlayerId === player.id ? null : player.id)}
                                      className="text-app-blue text-xs"
                                    >
                                      Assign
                                    </button>
                                  )}
                                </div>

                                {movingPlayerId === player.id && (
                                  <div className="mt-2 flex gap-2">
                                    <select
                                      defaultValue=""
                                      onChange={(e) => {
                                        const target = Number(e.target.value);
                                        if (target) movePlayer(player.id, player.name, target);
                                      }}
                                      className="flex-1 px-3 py-1.5 bg-app-bg text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-app-accent text-sm"
                                      autoFocus
                                    >
                                      <option value="">Assign to team...</option>
                                      {leagueTeams.map(t => (
                                        <option key={t.id} value={t.id}>{t.name}</option>
                                      ))}
                                    </select>
                                    <button
                                      onClick={() => setMovingPlayerId(null)}
                                      className="text-label-tertiary text-xs font-semibold px-2"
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
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Registered Users */}
        <div className="bg-app-card rounded-2xl overflow-hidden">
          <button
            onClick={() => setShowUsers(!showUsers)}
            className="w-full px-4 py-3 border-b border-app-separator flex items-center justify-between text-left"
          >
            <div>
              <h2 className="text-base font-bold text-white">Registered Users</h2>
              <p className="text-label-tertiary text-xs mt-0.5">{users.length} accounts</p>
            </div>
            <span className="text-label-tertiary text-sm">{showUsers ? '▼' : '▶'}</span>
          </button>

          {showUsers && (
            users.length === 0 ? (
              <div className="p-8 text-center text-label-secondary text-sm">No registered users</div>
            ) : (
              <div className="divide-y divide-app-separator">
                {users.map((user) => (
                  <div key={user.id} className="px-4 py-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-white font-semibold text-sm">{user.username}</span>
                        {user.is_admin && (
                          <span className="bg-app-yellow/15 text-app-yellow text-[10px] font-bold px-1.5 py-0.5 rounded">
                            ADMIN
                          </span>
                        )}
                      </div>
                      <span className="text-label-quaternary text-xs">{formatDate(user.created_at)}</span>
                    </div>

                    {user.memberships.length === 0 ? (
                      <div className="text-label-tertiary text-xs mt-1">No league memberships</div>
                    ) : (
                      <div className="mt-1.5 space-y-1">
                        {user.memberships.map((membership) => (
                          <div key={membership.player_id} className="flex items-center justify-between text-xs">
                            <span className="text-label-secondary">
                              {membership.league_name}
                              {membership.player_name !== user.username && (
                                <span className="text-label-quaternary"> as {membership.player_name}</span>
                              )}
                            </span>
                            <span className={membership.team_name ? 'text-label-tertiary' : 'text-app-blue'}>
                              {membership.team_name || 'Free Agent'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}
