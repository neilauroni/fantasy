'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

interface Player {
  id: number;
  name: string;
  total_points: number;
  drink_count: number;
}

interface Team {
  id: number;
  name: string;
  total_points: number;
  player_count?: number;
  players?: Player[];
}

export default function DashboardPage() {
  const router = useRouter();
  const [teams, setTeams] = useState<Team[]>([]);
  const [expandedTeamId, setExpandedTeamId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTeams();
    const interval = setInterval(fetchTeams, 5000);
    return () => clearInterval(interval);
  }, []);

  const fetchTeams = async () => {
    try {
      const response = await fetch('/api/teams');
      const data = await response.json();
      setTeams(data);
    } catch (error) {
      console.error('Error fetching teams:', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleTeam = async (teamId: number) => {
    if (expandedTeamId === teamId) {
      setExpandedTeamId(null);
      return;
    }

    try {
      const response = await fetch(`/api/teams/${teamId}`);
      const teamData = await response.json();

      setTeams((prevTeams) =>
        prevTeams.map((team) =>
          team.id === teamId ? { ...team, players: teamData.players } : team
        )
      );
      setExpandedTeamId(teamId);
    } catch (error) {
      console.error('Error fetching team details:', error);
    }
  };

  const deleteTeam = async (teamId: number, teamName: string) => {
    if (!confirm(`Are you sure you want to delete team "${teamName}"? This will remove all players and their drinks.`)) {
      return;
    }

    try {
      const response = await fetch(`/api/teams?id=${teamId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        await fetchTeams();
      }
    } catch (error) {
      console.error('Error deleting team:', error);
    }
  };

  const teamColors = [
    'bg-blue-600',
    'bg-red-600',
    'bg-green-600',
    'bg-purple-600',
    'bg-yellow-600',
    'bg-pink-600',
    'bg-indigo-600',
    'bg-orange-600',
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-espn-darker flex items-center justify-center">
        <div className="text-white text-xl">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-espn-darker">
      {/* Header */}
      <div className="bg-espn-dark border-b border-espn-gray">
        <div className="max-w-6xl mx-auto px-4 py-6">
          <h1 className="text-3xl font-bold text-white mb-2">Fantasy Drinking</h1>
          <p className="text-gray-400">Live Team Leaderboard</p>
        </div>
      </div>

      <div className="max-w-6xl mx-auto p-4">
        {/* Stats Header */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="bg-espn-dark rounded-lg p-4 text-center shadow-lg">
            <div className="text-2xl font-bold text-white">{teams.length}</div>
            <div className="text-sm text-gray-400 mt-1">Teams</div>
          </div>
          <div className="bg-espn-dark rounded-lg p-4 text-center shadow-lg">
            <div className="text-2xl font-bold text-espn-accent">
              {teams.reduce((sum, team) => sum + (Number(team.total_points) || 0), 0)}
            </div>
            <div className="text-sm text-gray-400 mt-1">Total Points</div>
          </div>
          <div className="bg-espn-dark rounded-lg p-4 text-center shadow-lg">
            <div className="text-2xl font-bold text-espn-green">
              {teams[0]?.name || 'N/A'}
            </div>
            <div className="text-sm text-gray-400 mt-1">Leading Team</div>
          </div>
        </div>

        {/* Leaderboard */}
        <div className="bg-espn-dark rounded-lg shadow-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-espn-gray">
            <h2 className="text-xl font-bold text-white">Team Rankings</h2>
          </div>

          <div className="divide-y divide-espn-gray">
            {teams.length === 0 ? (
              <div className="p-8 text-center text-gray-400">
                No teams yet. Create your first team!
              </div>
            ) : (
              teams.map((team, index) => (
                <div key={team.id}>
                  {/* Team Row */}
                  <div
                    onClick={() => toggleTeam(team.id)}
                    className="px-6 py-4 hover:bg-espn-gray cursor-pointer transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-4 flex-1">
                        {/* Rank */}
                        <div className="w-12 text-center">
                          <div
                            className={`text-2xl font-bold ${
                              index === 0
                                ? 'text-yellow-400'
                                : index === 1
                                ? 'text-gray-300'
                                : index === 2
                                ? 'text-orange-400'
                                : 'text-gray-500'
                            }`}
                          >
                            {index + 1}
                          </div>
                        </div>

                        {/* Team Badge */}
                        <div
                          className={`w-12 h-12 rounded-lg ${
                            teamColors[index % teamColors.length]
                          } flex items-center justify-center text-white font-bold text-lg shadow-lg`}
                        >
                          {team.name.charAt(0).toUpperCase()}
                        </div>

                        {/* Team Info */}
                        <div className="flex-1">
                          <div className="text-white font-bold text-lg">
                            {team.name}
                          </div>
                          <div className="text-gray-400 text-sm">
                            {Number(team.player_count) || 0} players
                          </div>
                        </div>

                        {/* Points */}
                        <div className="text-right">
                          <div className="text-espn-accent font-bold text-2xl">
                            {team.total_points || 0}
                          </div>
                          <div className="text-gray-400 text-xs">points</div>
                        </div>

                        {/* Expand Icon */}
                        <div className="text-gray-400 ml-4">
                          <svg
                            className={`w-6 h-6 transition-transform ${
                              expandedTeamId === team.id ? 'rotate-180' : ''
                            }`}
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M19 9l-7 7-7-7"
                            />
                          </svg>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Expanded Player Breakdown */}
                  {expandedTeamId === team.id && team.players && (
                    <div className="bg-espn-darker px-6 py-4">
                      <div className="space-y-2 mb-3">
                        {team.players.map((player) => (
                          <div
                            key={player.id}
                            className="flex items-center justify-between bg-espn-gray rounded-lg px-4 py-3"
                          >
                            <div className="flex items-center space-x-3">
                              <div className="w-8 h-8 bg-espn-lightgray rounded-full flex items-center justify-center text-white text-sm font-bold">
                                {player.name.charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <div className="text-white font-medium">
                                  {player.name}
                                </div>
                                <div className="text-gray-400 text-xs">
                                  {player.drink_count} drinks
                                </div>
                              </div>
                            </div>
                            <div className="text-espn-accent font-bold">
                              {player.total_points} pts
                            </div>
                          </div>
                        ))}
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteTeam(team.id, team.name);
                        }}
                        className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-lg transition-colors text-sm"
                      >
                        Delete Team
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-3 gap-4 mt-6">
          <button
            onClick={() => router.push('/score')}
            className="bg-espn-accent hover:bg-orange-600 text-white font-bold py-4 px-6 rounded-lg transition-colors shadow-lg"
          >
            Add Drinks
          </button>
          <button
            onClick={() => router.push('/signup')}
            className="bg-espn-gray hover:bg-espn-lightgray text-white font-bold py-4 px-6 rounded-lg transition-colors shadow-lg"
          >
            New Team
          </button>
          <button
            onClick={() => router.push('/manage')}
            className="bg-espn-blue hover:bg-blue-600 text-white font-bold py-4 px-6 rounded-lg transition-colors shadow-lg"
          >
            Manage Teams
          </button>
        </div>
      </div>
    </div>
  );
}
