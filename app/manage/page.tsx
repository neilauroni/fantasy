'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

interface Player {
  id: number;
  name: string;
  team_id: number;
  team_name: string;
  total_points: number;
  drink_count: number;
}

interface Team {
  id: number;
  name: string;
  total_points: number;
}

export default function ManagePage() {
  const router = useRouter();
  const [teams, setTeams] = useState<Team[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [selectedTeam, setSelectedTeam] = useState<number | null>(null);
  const [newPlayerName, setNewPlayerName] = useState('');
  const [editingTeamId, setEditingTeamId] = useState<number | null>(null);
  const [editingTeamName, setEditingTeamName] = useState('');
  const [leagueId, setLeagueId] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/auth/me')
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (!data || data.state !== 'ready') {
          router.push('/');
          return;
        }
        const lid = data.league?.id?.toString() || data.player?.league_id?.toString() || null;
        setLeagueId(lid);
      })
      .catch(() => router.push('/'));
  }, [router]);

  useEffect(() => {
    if (leagueId !== null) fetchData();
  }, [leagueId]);

  const fetchData = async () => {
    try {
      const leagueParam = leagueId ? `?leagueId=${leagueId}` : '';
      const [teamsRes, playersRes] = await Promise.all([
        fetch(`/api/teams${leagueParam}`),
        fetch(`/api/players${leagueParam}`),
      ]);
      setTeams(await teamsRes.json());
      setPlayers(await playersRes.json());
    } catch (error) {
      console.error('Error fetching data:', error);
    }
  };

  const addPlayer = async () => {
    if (!selectedTeam || !newPlayerName.trim()) {
      alert('Please select a team and enter a player name');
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
        await fetchData();
      }
    } catch (error) {
      console.error('Error adding player:', error);
    }
  };

  const removePlayer = async (playerId: number, playerName: string) => {
    if (!confirm(`Remove ${playerName} from their team?`)) {
      return;
    }

    try {
      const response = await fetch(`/api/players/manage?id=${playerId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        await fetchData();
      }
    } catch (error) {
      console.error('Error removing player:', error);
    }
  };

  const movePlayer = async (playerId: number, playerName: string) => {
    const targetTeamId = prompt(`Enter team ID to move ${playerName} to:`);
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
        await fetchData();
      } else {
        alert('Failed to move player. Check the team ID.');
      }
    } catch (error) {
      console.error('Error moving player:', error);
    }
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
        await fetchData();
      }
    } catch (error) {
      console.error('Error updating team name:', error);
    }
  };

  return (
    <div className="h-screen bg-app-bg flex flex-col overflow-hidden">
      {/* Header */}
      <header className="bg-app-card/80 backdrop-blur-lg border-b border-app-separator shrink-0 z-40" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="px-5 py-3">
          <h1 className="text-lg font-bold text-white">Manage</h1>
          <p className="text-label-secondary text-sm">Teams & Players</p>
        </div>
      </header>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto min-h-0">
        <div className="px-4 pt-4" style={{ paddingBottom: 'max(96px, calc(76px + env(safe-area-inset-bottom)))' }}>
          {/* Add Player */}
          <div className="bg-app-card rounded-2xl p-4 mb-5">
            <h2 className="text-base font-bold text-white mb-3">Add Player to Team</h2>
            <div className="space-y-2.5">
              <select
                value={selectedTeam || ''}
                onChange={(e) => setSelectedTeam(parseInt(e.target.value))}
                className="w-full px-4 py-3 bg-app-elevated text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-app-accent text-sm"
              >
                <option value="">Select a team</option>
                {teams.map((team) => (
                  <option key={team.id} value={team.id}>
                    {team.name}
                  </option>
                ))}
              </select>
              <div className="flex gap-2.5">
                <input
                  type="text"
                  value={newPlayerName}
                  onChange={(e) => setNewPlayerName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addPlayer()}
                  placeholder="Player name"
                  className="flex-1 px-4 py-3 bg-app-elevated text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-app-accent text-sm placeholder:text-label-tertiary"
                />
                <button
                  onClick={addPlayer}
                  className="bg-app-accent active:opacity-80 text-white font-semibold py-3 px-5 rounded-xl transition-opacity text-sm"
                >
                  Add
                </button>
              </div>
            </div>
          </div>

          {/* Teams */}
          <div className="bg-app-card rounded-2xl overflow-hidden mb-5">
            <div className="px-4 py-3 border-b border-app-separator">
              <h2 className="text-base font-bold text-white">Teams</h2>
            </div>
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
          </div>

          {/* Players */}
          <div className="bg-app-card rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-app-separator">
              <h2 className="text-base font-bold text-white">All Players</h2>
            </div>
            <div className="divide-y divide-app-separator">
              {players.map((player) => (
                <div key={player.id} className="px-4 py-3 flex items-center justify-between">
                  <div>
                    <div className="text-white font-semibold text-sm">{player.name}</div>
                    <div className="text-label-tertiary text-xs">
                      {player.team_name} &middot; {player.total_points} pts &middot; {player.drink_count} drinks
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => movePlayer(player.id, player.name)}
                      className="text-app-blue text-xs font-semibold px-2.5 py-1.5 rounded-lg active:bg-app-blue/10 transition-colors"
                    >
                      Move
                    </button>
                    <button
                      onClick={() => removePlayer(player.id, player.name)}
                      className="text-app-red text-xs font-semibold px-2.5 py-1.5 rounded-lg active:bg-app-red/10 transition-colors"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Tab Bar */}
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
    </div>
  );
}
