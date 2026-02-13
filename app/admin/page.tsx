'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

interface League {
  id: number;
  name: string;
  invite_code: string;
  team_count: number;
  player_count: number;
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
  const [password, setPassword] = useState('');
  const [authenticated, setAuthenticated] = useState(false);
  const [leagues, setLeagues] = useState<League[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [activeEvents, setActiveEvents] = useState<Record<number, ActiveEvent>>({});
  const [triggering, setTriggering] = useState<number | null>(null);
  const [resetting, setResetting] = useState(false);
  const [message, setMessage] = useState('');

  // Manage teams state
  const [selectedTeam, setSelectedTeam] = useState<number | null>(null);
  const [newPlayerName, setNewPlayerName] = useState('');
  const [editingTeamId, setEditingTeamId] = useState<number | null>(null);
  const [editingTeamName, setEditingTeamName] = useState('');
  const [expandedLeague, setExpandedLeague] = useState<number | null>(null);

  useEffect(() => {
    if (authenticated) {
      fetchAllData();
      const interval = setInterval(fetchAllData, 5000);
      return () => clearInterval(interval);
    }
  }, [authenticated]);

  // Countdown timer for active events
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
      const leaguesData = await leaguesRes.json();
      setLeagues(leaguesData);
      setTeams(await teamsRes.json());
      setPlayers(await playersRes.json());

      // Check active events for each league
      for (const league of leaguesData) {
        const eventResponse = await fetch(`/api/events/active?leagueId=${league.id}`);
        const eventData = await eventResponse.json();
        if (eventData && eventData.remaining_ms > 0) {
          setActiveEvents(prev => ({ ...prev, [league.id]: eventData }));
        }
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    }
  };

  const handleLogin = () => {
    if (password === 'twin') {
      setAuthenticated(true);
    } else {
      setMessage('Wrong password');
      setTimeout(() => setMessage(''), 2000);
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

      if (data.already_active) {
        setMessage(`Happy Hour is already active in this league!`);
      } else {
        setMessage(`Happy Hour activated! Double points for 10 minutes.`);
        setActiveEvents(prev => ({ ...prev, [leagueId]: data }));
      }
    } catch (error) {
      console.error('Error triggering happy hour:', error);
      setMessage('Failed to trigger Happy Hour');
    }

    setTriggering(null);
    setTimeout(() => setMessage(''), 3000);
  };

  const resetAllData = async () => {
    if (!confirm('Are you sure you want to reset ALL data? This will delete all leagues, teams, players, and drinks.')) {
      return;
    }

    setResetting(true);
    try {
      const response = await fetch('/api/admin/reset?secret=change-me-in-production', { method: 'POST' });
      if (response.ok) {
        setMessage('All data has been reset.');
        setLeagues([]);
        setTeams([]);
        setPlayers([]);
        setActiveEvents({});
      } else {
        setMessage('Failed to reset data.');
      }
    } catch (error) {
      console.error('Error resetting data:', error);
      setMessage('Failed to reset data.');
    }
    setResetting(false);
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
    if (!confirm(`Delete team "${teamName}" and all its players and drinks?`)) {
      return;
    }

    try {
      const response = await fetch(`/api/teams?id=${teamId}`, { method: 'DELETE' });
      if (response.ok) {
        setMessage(`Team "${teamName}" deleted.`);
        await fetchAllData();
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
    if (!confirm(`Remove ${playerName}?`)) return;

    try {
      const response = await fetch(`/api/players/manage?id=${playerId}`, { method: 'DELETE' });
      if (response.ok) {
        setMessage(`${playerName} removed.`);
        await fetchAllData();
      } else {
        setMessage('Failed to remove player.');
      }
    } catch (error) {
      console.error('Error removing player:', error);
      setMessage('Failed to remove player.');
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
        setMessage('Failed to move player. Check the team ID.');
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

  if (!authenticated) {
    return (
      <div className="min-h-screen bg-espn-darker flex items-center justify-center p-4">
        <div className="max-w-sm w-full bg-espn-dark rounded-lg shadow-xl p-8">
          <h1 className="text-2xl font-bold text-white mb-6 text-center">Admin Console</h1>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
            placeholder="Enter password"
            className="w-full px-4 py-3 bg-espn-gray text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-espn-accent mb-4"
            autoFocus
          />
          {message && (
            <p className="text-red-400 text-sm text-center mb-4">{message}</p>
          )}
          <button
            onClick={handleLogin}
            className="w-full bg-espn-accent hover:bg-orange-600 text-white font-bold py-3 px-4 rounded-lg transition-colors"
          >
            Login
          </button>
          <button
            onClick={() => router.back()}
            className="w-full mt-3 bg-espn-gray hover:bg-espn-lightgray text-white font-bold py-3 px-4 rounded-lg transition-colors"
          >
            Back
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-espn-darker p-4">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-white">Admin Console</h1>
          <button
            onClick={() => router.push('/dashboard')}
            className="bg-espn-gray hover:bg-espn-lightgray text-white font-medium py-2 px-4 rounded-lg transition-colors text-sm"
          >
            Back to Dashboard
          </button>
        </div>

        {message && (
          <div className={`rounded-lg p-4 mb-6 text-center font-bold ${
            message.includes('Failed') || message.includes('Wrong') || message.includes('already taken')
              ? 'bg-red-900 border border-red-600 text-red-200'
              : 'bg-green-900 border border-green-600 text-green-200'
          }`}>
            {message}
          </div>
        )}

        {/* Happy Hour Control */}
        <div className="bg-espn-dark rounded-lg shadow-xl overflow-hidden mb-6">
          <div className="px-6 py-4 border-b border-espn-gray">
            <h2 className="text-lg font-bold text-white">Happy Hour Control</h2>
            <p className="text-gray-400 text-sm mt-1">Activate double points for 10 minutes in any league</p>
          </div>

          {leagues.length === 0 ? (
            <div className="p-8 text-center text-gray-400">No leagues found</div>
          ) : (
            <div className="divide-y divide-espn-gray">
              {leagues.map((league) => {
                const activeEvent = activeEvents[league.id];
                const isActive = activeEvent && activeEvent.remaining_ms > 0;

                return (
                  <div key={league.id} className="px-6 py-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-white font-bold text-lg">{league.name}</div>
                        <div className="text-gray-400 text-sm">
                          {league.team_count} teams &middot; {league.player_count} players
                          <span className="text-gray-600 ml-2 font-mono text-xs">{league.invite_code}</span>
                        </div>
                      </div>

                      {isActive ? (
                        <div className="text-center">
                          <div className="animate-pulse-glow bg-gradient-to-r from-yellow-600 to-orange-500 text-white font-bold py-2 px-4 rounded-lg">
                            <div className="text-xs">HAPPY HOUR ACTIVE</div>
                            <div className="text-lg font-mono">{formatCountdown(activeEvent.remaining_ms)}</div>
                          </div>
                        </div>
                      ) : (
                        <button
                          onClick={() => triggerHappyHour(league.id)}
                          disabled={triggering === league.id}
                          className="bg-yellow-600 hover:bg-yellow-500 disabled:bg-gray-600 text-white font-bold py-3 px-6 rounded-lg transition-colors"
                        >
                          {triggering === league.id ? 'Activating...' : 'Start Happy Hour'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Manage Leagues, Teams & Players */}
        <div className="bg-espn-dark rounded-lg shadow-xl overflow-hidden mb-6">
          <div className="px-6 py-4 border-b border-espn-gray">
            <h2 className="text-lg font-bold text-white">Manage Leagues & Teams</h2>
          </div>

          {/* Add Player */}
          <div className="px-6 py-4 border-b border-espn-gray">
            <h3 className="text-sm font-bold text-gray-400 uppercase mb-3">Add Player to Team</h3>
            <div className="flex gap-2">
              <select
                value={selectedTeam || ''}
                onChange={(e) => setSelectedTeam(parseInt(e.target.value))}
                className="flex-1 px-3 py-2 bg-espn-gray text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-espn-accent text-sm"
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
                className="flex-1 px-3 py-2 bg-espn-gray text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-espn-accent text-sm"
              />
              <button
                onClick={addPlayer}
                className="bg-espn-accent hover:bg-orange-600 text-white font-bold py-2 px-4 rounded-lg transition-colors text-sm"
              >
                Add
              </button>
            </div>
          </div>

          {/* Leagues with teams and players */}
          {leagues.length === 0 ? (
            <div className="p-8 text-center text-gray-400">No leagues found</div>
          ) : (
            <div className="divide-y divide-espn-gray">
              {leagues.map((league) => {
                const leagueTeams = teams.filter(t => t.league_id === league.id);
                const isExpanded = expandedLeague === league.id;

                return (
                  <div key={league.id}>
                    {/* League header */}
                    <div className="px-6 py-3 flex items-center justify-between bg-espn-darker/50">
                      <button
                        onClick={() => setExpandedLeague(isExpanded ? null : league.id)}
                        className="flex-1 text-left"
                      >
                        <div className="text-white font-bold">{league.name}</div>
                        <div className="text-gray-500 text-xs font-mono">{league.invite_code} &middot; {leagueTeams.length} teams</div>
                      </button>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setExpandedLeague(isExpanded ? null : league.id)}
                          className="text-gray-400 hover:text-white text-sm px-2"
                        >
                          {isExpanded ? '▼' : '▶'}
                        </button>
                        <button
                          onClick={() => deleteLeague(league.id, league.name)}
                          className="bg-red-600/20 hover:bg-red-600 text-red-400 hover:text-white px-3 py-1 rounded text-xs font-bold transition-colors"
                        >
                          Delete League
                        </button>
                      </div>
                    </div>

                    {/* Expanded: teams and players */}
                    {isExpanded && (
                      <div className="px-6 pb-4">
                        {leagueTeams.length === 0 ? (
                          <div className="py-4 text-center text-gray-500 text-sm">No teams in this league</div>
                        ) : (
                          <div className="space-y-3 mt-3">
                            {leagueTeams.map((team) => {
                              const teamPlayers = players.filter(p => p.team_id === team.id);

                              return (
                                <div key={team.id} className="bg-espn-gray rounded-lg overflow-hidden">
                                  {/* Team header */}
                                  <div className="px-4 py-3 flex items-center justify-between">
                                    {editingTeamId === team.id ? (
                                      <div className="flex-1 flex items-center gap-2">
                                        <input
                                          type="text"
                                          value={editingTeamName}
                                          onChange={(e) => setEditingTeamName(e.target.value)}
                                          onKeyDown={(e) => e.key === 'Enter' && updateTeamName(team.id)}
                                          className="flex-1 px-3 py-1 bg-espn-darker text-white rounded focus:outline-none focus:ring-2 focus:ring-espn-accent text-sm"
                                          autoFocus
                                        />
                                        <button
                                          onClick={() => updateTeamName(team.id)}
                                          className="bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded text-xs"
                                        >
                                          Save
                                        </button>
                                        <button
                                          onClick={() => { setEditingTeamId(null); setEditingTeamName(''); }}
                                          className="bg-gray-600 hover:bg-gray-700 text-white px-3 py-1 rounded text-xs"
                                        >
                                          Cancel
                                        </button>
                                      </div>
                                    ) : (
                                      <>
                                        <div>
                                          <span className="text-white font-bold">{team.name}</span>
                                          <span className="text-gray-400 text-sm ml-2">{team.total_points} pts &middot; {teamPlayers.length} players</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                          <button
                                            onClick={() => { setEditingTeamId(team.id); setEditingTeamName(team.name); }}
                                            className="text-blue-400 hover:text-blue-300 text-xs font-bold"
                                          >
                                            Rename
                                          </button>
                                          <button
                                            onClick={() => deleteTeam(team.id, team.name)}
                                            className="text-red-400 hover:text-red-300 text-xs font-bold"
                                          >
                                            Delete
                                          </button>
                                        </div>
                                      </>
                                    )}
                                  </div>

                                  {/* Players */}
                                  {teamPlayers.length > 0 && (
                                    <div className="border-t border-espn-darker/50">
                                      {teamPlayers.map((player) => (
                                        <div key={player.id} className="px-4 py-2 flex items-center justify-between border-b border-espn-darker/30 last:border-b-0">
                                          <div>
                                            <span className="text-gray-200 text-sm">{player.name}</span>
                                            <span className="text-gray-500 text-xs ml-2">{player.total_points} pts &middot; {player.drink_count} drinks</span>
                                          </div>
                                          <div className="flex items-center gap-2">
                                            <button
                                              onClick={() => movePlayer(player.id, player.name)}
                                              className="text-blue-400 hover:text-blue-300 text-xs"
                                            >
                                              Move
                                            </button>
                                            <button
                                              onClick={() => removePlayer(player.id, player.name)}
                                              className="text-red-400 hover:text-red-300 text-xs"
                                            >
                                              Remove
                                            </button>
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

        {/* Reset Data */}
        <div className="bg-espn-dark rounded-lg shadow-xl overflow-hidden mt-6">
          <div className="px-6 py-4 border-b border-espn-gray">
            <h2 className="text-lg font-bold text-red-400">Danger Zone</h2>
          </div>
          <div className="px-6 py-4">
            <p className="text-gray-400 text-sm mb-4">
              This will permanently delete all leagues, teams, players, drinks, and events.
            </p>
            <button
              onClick={resetAllData}
              disabled={resetting}
              className="bg-red-600 hover:bg-red-500 disabled:bg-gray-600 text-white font-bold py-3 px-6 rounded-lg transition-colors"
            >
              {resetting ? 'Resetting...' : 'Reset All Data'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
