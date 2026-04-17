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
        if (!data?.player) {
          router.push('/');
          return;
        }
        const lid = data.player.league_id?.toString() || null;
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
    <div className="min-h-screen bg-espn-darker">
      <div className="max-w-6xl mx-auto p-4">
        {/* Header */}
        <div className="bg-espn-dark rounded-lg p-6 mb-6 shadow-xl">
          <h1 className="text-2xl font-bold text-white mb-2">Manage Teams & Players</h1>
          <p className="text-gray-400">Add, remove, or move players between teams</p>
        </div>

        {/* Add Player Section */}
        <div className="bg-espn-dark rounded-lg p-6 mb-6 shadow-xl">
          <h2 className="text-lg font-bold text-white mb-4">Add Player to Team</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <select
              value={selectedTeam || ''}
              onChange={(e) => setSelectedTeam(parseInt(e.target.value))}
              className="px-4 py-3 bg-espn-gray text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-espn-accent"
            >
              <option value="">Select a team</option>
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name} (ID: {team.id})
                </option>
              ))}
            </select>
            <input
              type="text"
              value={newPlayerName}
              onChange={(e) => setNewPlayerName(e.target.value)}
              placeholder="Player name"
              className="px-4 py-3 bg-espn-gray text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-espn-accent"
            />
            <button
              onClick={addPlayer}
              className="bg-espn-accent hover:bg-orange-600 text-white font-bold py-3 px-4 rounded-lg transition-colors"
            >
              Add Player
            </button>
          </div>
        </div>

        {/* Teams List */}
        <div className="bg-espn-dark rounded-lg p-6 mb-6 shadow-xl">
          <h2 className="text-lg font-bold text-white mb-4">Teams</h2>
          <div className="space-y-2">
            {teams.map((team) => (
              <div
                key={team.id}
                className="bg-espn-gray rounded-lg p-4 flex items-center justify-between"
              >
                {editingTeamId === team.id ? (
                  <div className="flex-1 flex items-center space-x-2">
                    <input
                      type="text"
                      value={editingTeamName}
                      onChange={(e) => setEditingTeamName(e.target.value)}
                      className="flex-1 px-3 py-2 bg-espn-darker text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-espn-accent"
                      autoFocus
                    />
                    <button
                      onClick={() => updateTeamName(team.id)}
                      className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm"
                    >
                      Save
                    </button>
                    <button
                      onClick={() => {
                        setEditingTeamId(null);
                        setEditingTeamName('');
                      }}
                      className="bg-gray-600 hover:bg-gray-700 text-white px-4 py-2 rounded-lg text-sm"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <>
                    <div>
                      <div className="text-white font-bold">{team.name}</div>
                      <div className="text-gray-400 text-sm">
                        ID: {team.id} &bull; {team.total_points} points
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        setEditingTeamId(team.id);
                        setEditingTeamName(team.name);
                      }}
                      className="bg-espn-blue hover:bg-blue-600 text-white px-4 py-2 rounded-lg text-sm"
                    >
                      Rename
                    </button>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Players List */}
        <div className="bg-espn-dark rounded-lg p-6 shadow-xl">
          <h2 className="text-lg font-bold text-white mb-4">All Players</h2>
          <div className="space-y-2">
            {players.map((player) => (
              <div
                key={player.id}
                className="bg-espn-gray rounded-lg p-4 flex items-center justify-between"
              >
                <div>
                  <div className="text-white font-bold">{player.name}</div>
                  <div className="text-gray-400 text-sm">
                    Team: {player.team_name} &bull; {player.total_points} points &bull; {player.drink_count} drinks
                  </div>
                </div>
                <div className="flex space-x-2">
                  <button
                    onClick={() => movePlayer(player.id, player.name)}
                    className="bg-espn-blue hover:bg-blue-600 text-white px-4 py-2 rounded-lg text-sm"
                  >
                    Move
                  </button>
                  <button
                    onClick={() => removePlayer(player.id, player.name)}
                    className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Back Button */}
        <button
          onClick={() => router.push('/dashboard')}
          className="w-full mt-6 bg-espn-gray hover:bg-espn-lightgray text-white font-bold py-3 px-4 rounded-lg transition-colors"
        >
          Back to Dashboard
        </button>
      </div>
    </div>
  );
}
