'use client';

import { useState, useEffect } from 'react';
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
  team_id: number;
  team_name: string;
  league_id: number;
  league_name: string;
  total_points: number;
  drink_count: number;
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
  const [activeEvents, setActiveEvents] = useState<Record<number, ActiveEvent>>({});
  const [triggering, setTriggering] = useState<number | null>(null);
  const [message, setMessage] = useState('');

  const [selectedTeam, setSelectedTeam] = useState<number | null>(null);
  const [newPlayerName, setNewPlayerName] = useState('');
  const [editingTeamId, setEditingTeamId] = useState<number | null>(null);
  const [editingTeamName, setEditingTeamName] = useState('');
  const [expandedLeague, setExpandedLeague] = useState<number | null>(null);

  useEffect(() => {
    fetch('/api/auth/me')
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (!data || data.state !== 'ready') {
          router.push('/');
          return;
        }
        if (!data.account?.isAdmin) {
          router.push('/dashboard');
          return;
        }
        setAuthorized(true);
        setCheckingAuth(false);
      })
      .catch(() => router.push('/'));
  }, [router]);

  useEffect(() => {
    if (authorized) {
      fetchAllData();
      const interval = setInterval(fetchAllData, 5000);
      return () => clearInterval(interval);
    }
  }, [authorized]);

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

  const fetchAllData = async () => {
    try {
      const [leaguesRes, teamsRes, playersRes] = await Promise.all([
        fetch('/api/leagues'),
        fetch('/api/teams'),
        fetch('/api/players'),
      ]);
      if (leaguesRes.ok) setLeagues(await leaguesRes.json());
      if (teamsRes.ok) setTeams(await teamsRes.json());
      if (playersRes.ok) setPlayers(await playersRes.json());

      // Check active events for each league
      const leaguesData = leaguesRes.ok ? await leaguesRes.clone().json() : leagues;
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
  };

  const triggerHappyHour = async (leagueId: number) => {
    setTriggering(leagueId);
    setMessage('');

    try {
      const response = await fetch(`/api/events/active?leagueId=${leagueId}`, {
        method: 'POST',
      });
      const data = await response.json();

      if (response.status === 403) {
        setMessage('Permission denied.');
      } else if (data.already_active) {
        setMessage('Happy Hour is already active in this league!');
      } else {
        setMessage('Happy Hour activated! Double points for 10 minutes.');
        setActiveEvents(prev => ({ ...prev, [leagueId]: data }));
      }
    } catch (error) {
      console.error('Error triggering happy hour:', error);
      setMessage('Failed to trigger Happy Hour');
    }

    setTriggering(null);
    setTimeout(() => setMessage(''), 3000);
  };

  const deleteLeague = async (leagueId: number, leagueName: string) => {
    if (!confirm(`Delete league "${leagueName}" and ALL its teams, players, and drinks?`)) {
      return;
    }

    try {
      const response = await fetch(`/api/leagues?id=${leagueId}`, { method: 'DELETE' });
      if (response.ok) {
        setMessage(`League "${leagueName}" deleted.`);
        await fetchAllData();
      } else if (response.status === 403) {
        setMessage('Permission denied.');
      } else {
        setMessage('Failed to delete league.');
      }
    } catch (error) {
      console.error('Error deleting league:', error);
      setMessage('Failed to delete league.');
    }
    setTimeout(() => setMessage(''), 3000);
  };

  const deleteTeam = async (teamId: number, teamName: string) => {
    if (!confirm(`Delete team "${teamName}"? Players will be unassigned.`)) {
      return;
    }

    try {
      const response = await fetch(`/api/teams?id=${teamId}`, { method: 'DELETE' });
      if (response.ok) {
        setMessage(`Team "${teamName}" deleted. Players unassigned.`);
        await fetchAllData();
      } else if (response.status === 403) {
        setMessage('Permission denied.');
      } else {
        setMessage('Failed to delete team.');
      }
    } catch (error) {
      console.error('Error deleting team:', error);
      setMessage('Failed to delete team.');
    }
    setTimeout(() => setMessage(''), 3000);
  };

  const addPlayer = async () => {
    if (!selectedTeam || !newPlayerName.trim()) {
      setMessage('Select a team and enter a player name');
      setTimeout(() => setMessage(''), 2000);
      return;
    }

    try {
      const response = await fetch('/api/teams/manage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teamId: selectedTeam,
          playerName: newPlayerName.trim(),
        }),
      });

      if (response.ok) {
        setNewPlayerName('');
        setMessage('Player added.');
        await fetchAllData();
      } else {
        const data = await response.json();
        setMessage(data.error || 'Failed to add player.');
      }
    } catch (error) {
      console.error('Error adding player:', error);
      setMessage('Failed to add player.');
    }
    setTimeout(() => setMessage(''), 3000);
  };

  const removePlayer = async (playerId: number, playerName: string) => {
    if (!confirm(`Unassign ${playerName} from their team?`)) return;

    try {
      const response = await fetch(`/api/players/manage?id=${playerId}`, { method: 'DELETE' });
      if (response.ok) {
        setMessage(`${playerName} unassigned.`);
        await fetchAllData();
      } else if (response.status === 403) {
        setMessage('Permission denied.');
      } else {
        setMessage('Failed to unassign player.');
      }
    } catch (error) {
      console.error('Error unassigning player:', error);
      setMessage('Failed to unassign player.');
    }
    setTimeout(() => setMessage(''), 3000);
  };

  const movePlayer = async (playerId: number, playerName: string) => {
    const teamOptions = teams.map(t => `${t.id}: ${t.name}`).join('\n');
    const targetTeamId = prompt(`Move ${playerName} to which team?\n\n${teamOptions}\n\nEnter team ID:`);
    if (!targetTeamId) return;

    try {
      const response = await fetch('/api/players/manage', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId,
          newTeamId: parseInt(targetTeamId),
        }),
      });

      if (response.ok) {
        setMessage(`${playerName} moved.`);
        await fetchAllData();
      } else {
        const data = await response.json();
        setMessage(data.error || 'Failed to move player.');
      }
    } catch (error) {
      console.error('Error moving player:', error);
      setMessage('Failed to move player.');
    }
    setTimeout(() => setMessage(''), 3000);
  };

  const updateTeamName = async (teamId: number) => {
    if (!editingTeamName.trim()) {
      setEditingTeamId(null);
      return;
    }

    try {
      const response = await fetch('/api/teams/manage', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teamId,
          newName: editingTeamName.trim(),
        }),
      });

      if (response.ok) {
        setEditingTeamId(null);
        setEditingTeamName('');
        await fetchAllData();
      } else if (response.status === 403) {
        setMessage('Permission denied.');
        setTimeout(() => setMessage(''), 3000);
      }
    } catch (error) {
      console.error('Error updating team name:', error);
    }
  };

  const formatCountdown = (ms: number): string => {
    const totalSeconds = Math.max(0, Math.floor(ms / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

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
            message.includes('Failed') || message.includes('denied')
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

        {/* Manage Leagues & Teams */}
        <div className="bg-app-card rounded-2xl overflow-hidden mb-5">
          <div className="px-4 py-3 border-b border-app-separator">
            <h2 className="text-base font-bold text-white">Manage Leagues & Teams</h2>
          </div>

          {/* Add Player */}
          <div className="px-4 py-3.5 border-b border-app-separator">
            <h3 className="text-xs font-bold text-label-tertiary uppercase mb-2.5">Add Player to Team</h3>
            <div className="flex gap-2">
              <select
                value={selectedTeam || ''}
                onChange={(e) => setSelectedTeam(parseInt(e.target.value))}
                className="flex-1 px-3 py-2.5 bg-app-elevated text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-app-accent text-sm"
              >
                <option value="">Select team</option>
                {teams.map((team) => (
                  <option key={team.id} value={team.id}>
                    {team.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={newPlayerName}
                onChange={(e) => setNewPlayerName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addPlayer()}
                placeholder="Player name"
                className="flex-1 px-3 py-2.5 bg-app-elevated text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-app-accent text-sm placeholder:text-label-tertiary"
              />
              <button
                onClick={addPlayer}
                className="bg-app-accent active:opacity-80 text-white font-semibold py-2.5 px-4 rounded-xl transition-opacity text-sm"
              >
                Add
              </button>
            </div>
          </div>

          {/* Leagues tree */}
          {leagues.length === 0 ? (
            <div className="p-8 text-center text-label-secondary text-sm">No leagues found</div>
          ) : (
            <div className="divide-y divide-app-separator">
              {leagues.map((league) => {
                const leagueTeams = teams.filter(t => t.league_id === league.id);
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
                          {isExpanded ? '\u25BC' : '\u25B6'}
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
                                        <div key={player.id} className="px-3.5 py-2 flex items-center justify-between border-b border-app-separator/30 last:border-b-0">
                                          <div>
                                            <span className="text-label-primary text-sm">{player.name}</span>
                                            <span className="text-label-quaternary text-xs ml-2">{player.total_points} pts &middot; {player.drink_count} drinks</span>
                                          </div>
                                          <div className="flex items-center gap-3">
                                            <button onClick={() => movePlayer(player.id, player.name)} className="text-app-blue text-xs">Move</button>
                                            <button onClick={() => removePlayer(player.id, player.name)} className="text-app-red text-xs">Unassign</button>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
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
      </div>
    </div>
  );
}
