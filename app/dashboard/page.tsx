'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';

interface Player {
  id: number;
  name: string;
  team_id: number;
  team_name?: string;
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

interface LeagueInfo {
  id: number;
  name: string;
  invite_code: string;
}

interface HappyHourEvent {
  id: number;
  league_id: number;
  multiplier: number;
  remaining_ms: number;
}

export default function DashboardPage() {
  const router = useRouter();
  const [teams, setTeams] = useState<Team[]>([]);
  const [expandedTeamId, setExpandedTeamId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [leagueId, setLeagueId] = useState<string | null>(null);
  const [leagueInfo, setLeagueInfo] = useState<LeagueInfo | null>(null);

  // Player switcher state
  const [currentPlayerName, setCurrentPlayerName] = useState<string | null>(null);
  const [leaguePlayers, setLeaguePlayers] = useState<Player[]>([]);
  const [showPlayerSwitcher, setShowPlayerSwitcher] = useState(false);
  const switcherRef = useRef<HTMLDivElement>(null);

  // Happy Hour state
  const [happyHour, setHappyHour] = useState<HappyHourEvent | null>(null);
  const happyHourInterval = useRef<NodeJS.Timeout | null>(null);
  const countdownInterval = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const savedLeagueId = localStorage.getItem('leagueId');
    const savedPlayerName = localStorage.getItem('playerName');
    setLeagueId(savedLeagueId);
    setCurrentPlayerName(savedPlayerName);

    if (savedLeagueId) {
      fetchLeagueInfo(savedLeagueId);
      fetchLeaguePlayers(savedLeagueId);
      checkHappyHour(savedLeagueId);
      happyHourInterval.current = setInterval(() => checkHappyHour(savedLeagueId), 10000);
    }

    return () => {
      if (happyHourInterval.current) clearInterval(happyHourInterval.current);
      if (countdownInterval.current) clearInterval(countdownInterval.current);
    };
  }, []);

  useEffect(() => {
    fetchTeams();
    const interval = setInterval(fetchTeams, 5000);
    return () => clearInterval(interval);
  }, [leagueId]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (switcherRef.current && !switcherRef.current.contains(event.target as Node)) {
        setShowPlayerSwitcher(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchLeagueInfo = async (id: string) => {
    try {
      const response = await fetch(`/api/leagues/${id}`);
      if (response.ok) {
        const data = await response.json();
        setLeagueInfo(data);
      }
    } catch (error) {
      console.error('Error fetching league info:', error);
    }
  };

  const fetchLeaguePlayers = async (id: string) => {
    try {
      const response = await fetch(`/api/players?leagueId=${id}`);
      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data)) setLeaguePlayers(data);
      }
    } catch (error) {
      console.error('Error fetching league players:', error);
    }
  };

  const checkHappyHour = async (lid: string) => {
    try {
      const response = await fetch(`/api/events/active?leagueId=${lid}`);
      const data = await response.json();
      if (data && data.remaining_ms > 0) {
        setHappyHour(data);
        if (countdownInterval.current) clearInterval(countdownInterval.current);
        countdownInterval.current = setInterval(() => {
          setHappyHour(prev => {
            if (!prev) return null;
            const newRemaining = prev.remaining_ms - 1000;
            if (newRemaining <= 0) {
              if (countdownInterval.current) clearInterval(countdownInterval.current);
              return null;
            }
            return { ...prev, remaining_ms: newRemaining };
          });
        }, 1000);
      } else {
        setHappyHour(null);
        if (countdownInterval.current) clearInterval(countdownInterval.current);
      }
    } catch (error) {
      console.error('Error checking happy hour:', error);
    }
  };

  const formatCountdown = (ms: number): string => {
    const totalSeconds = Math.max(0, Math.floor(ms / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const fetchTeams = async () => {
    try {
      const savedLeagueId = localStorage.getItem('leagueId');
      const url = savedLeagueId ? `/api/teams?leagueId=${savedLeagueId}` : '/api/teams';
      const response = await fetch(url);
      const data = await response.json();
      if (!Array.isArray(data)) return;
      setTeams((prevTeams) =>
        data.map((team: Team) => {
          const prev = prevTeams.find((t) => t.id === team.id);
          return prev?.players ? { ...team, players: prev.players } : team;
        })
      );
    } catch (error) {
      console.error('Error fetching teams:', error);
    } finally {
      setLoading(false);
    }
  };

  const switchPlayer = (player: Player) => {
    localStorage.setItem('playerName', player.name);
    localStorage.setItem('playerId', player.id.toString());
    localStorage.setItem('teamId', player.team_id.toString());
    setCurrentPlayerName(player.name);
    setShowPlayerSwitcher(false);
  };

  const signOut = () => {
    localStorage.removeItem('playerName');
    localStorage.removeItem('playerId');
    localStorage.removeItem('teamId');
    localStorage.removeItem('leagueId');
    router.push('/signup');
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
        if (leagueId) {
          fetchLeaguePlayers(leagueId);
        }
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

  // Group players by team for the switcher dropdown
  const playersByTeam: Record<string, Player[]> = {};
  leaguePlayers.forEach(player => {
    const teamName = player.team_name || 'Unknown';
    if (!playersByTeam[teamName]) {
      playersByTeam[teamName] = [];
    }
    playersByTeam[teamName].push(player);
  });

  const getDrunkInfo = (drinkCount: number) => {
    const level = drinkCount === 0 ? 0 : drinkCount <= 2 ? 1 : drinkCount <= 5 ? 2 : drinkCount <= 10 ? 3 : 4;
    const status = ['Sober', 'Buzzed', 'Tipsy', 'Drunk', 'Wasted'][level];
    const badgeClass = [
      '',
      'text-green-400 bg-green-900/30',
      'text-yellow-400 bg-yellow-900/30',
      'text-orange-400 bg-orange-900/30',
      'text-red-400 bg-red-900/30',
    ][level];
    return { level, status, badgeClass };
  };

  // Drunk level effects based on current player's drink count
  const currentPlayerId = typeof window !== 'undefined' ? localStorage.getItem('playerId') : null;
  const currentPlayer = leaguePlayers.find(p => p.id.toString() === currentPlayerId);
  const currentDrinkCount = currentPlayer ? Number(currentPlayer.drink_count) || 0 : 0;
  const drunkLevel = currentDrinkCount === 0 ? 0
    : currentDrinkCount <= 2 ? 1
    : currentDrinkCount <= 5 ? 2
    : currentDrinkCount <= 10 ? 3
    : 4;
  const drunkStatus = ['Sober', 'Buzzed', 'Tipsy', 'Drunk', 'Wasted'][drunkLevel];
  const swayClass = ['', 'animate-sway-buzzed', 'animate-sway-tipsy', 'animate-sway-drunk', 'animate-sway-wasted-rainbow'][drunkLevel];
  const blurAmount = [0, 0, 0.4, 0.9, 0][drunkLevel];
  const hueRotate = [0, 0, 8, 25, 0][drunkLevel];
  const saturate = [1, 1, 1.1, 1.3, 1][drunkLevel];
  const brightness = [1, 1, 1, 0.95, 1][drunkLevel];

  if (loading) {
    return (
      <div className="min-h-screen bg-espn-darker flex items-center justify-center">
        <div className="text-white text-xl">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-espn-darker overflow-hidden">
      {/* Header */}
      <div className="bg-espn-dark border-b border-espn-gray">
        <div className="max-w-6xl mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-white mb-1">Fantasy Drinking</h1>
              {leagueInfo ? (
                <div className="flex items-center space-x-3">
                  <p className="text-espn-accent font-medium">{leagueInfo.name}</p>
                  <span className="text-gray-600 text-xs font-mono bg-espn-gray px-2 py-0.5 rounded">
                    {leagueInfo.invite_code}
                  </span>
                </div>
              ) : (
                <p className="text-gray-400">Live Team Leaderboard</p>
              )}
            </div>

            {/* Player Switcher */}
            {currentPlayerName && (
              <div className="relative" ref={switcherRef}>
                <button
                  onClick={() => setShowPlayerSwitcher(!showPlayerSwitcher)}
                  className="flex items-center space-x-2 bg-espn-gray hover:bg-espn-lightgray px-4 py-2 rounded-lg transition-colors"
                >
                  <div className="w-8 h-8 bg-espn-accent rounded-full flex items-center justify-center text-white text-sm font-bold">
                    {currentPlayerName.charAt(0).toUpperCase()}
                  </div>
                  <span className="text-white font-medium text-sm">{currentPlayerName}</span>
                  {drunkLevel > 0 && (
                    <span className={`text-xs font-bold px-1.5 py-0.5 rounded-full ${
                      drunkLevel === 1 ? 'text-green-400 bg-green-900/30' :
                      drunkLevel === 2 ? 'text-yellow-400 bg-yellow-900/30' :
                      drunkLevel === 3 ? 'text-orange-400 bg-orange-900/30' :
                      'text-red-400 bg-red-900/30'
                    }`}>
                      {drunkStatus}
                    </span>
                  )}
                  <svg
                    className={`w-4 h-4 text-gray-400 transition-transform ${showPlayerSwitcher ? 'rotate-180' : ''}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {showPlayerSwitcher && (
                  <div className="absolute right-0 mt-2 w-64 bg-espn-dark border border-espn-gray rounded-lg shadow-xl z-50 max-h-80 overflow-y-auto">
                    <div className="px-4 py-2 border-b border-espn-gray">
                      <p className="text-gray-400 text-xs font-medium uppercase">Switch Player</p>
                    </div>
                    {Object.entries(playersByTeam).map(([teamName, players]) => (
                      <div key={teamName}>
                        <div className="px-4 py-1.5 bg-espn-darker">
                          <p className="text-gray-500 text-xs font-medium">{teamName}</p>
                        </div>
                        {players.map((player) => (
                          <button
                            key={player.id}
                            onClick={() => switchPlayer(player)}
                            className={`w-full text-left px-4 py-2 hover:bg-espn-gray transition-colors flex items-center justify-between ${
                              player.name === currentPlayerName ? 'bg-espn-gray' : ''
                            }`}
                          >
                            <div className="flex items-center space-x-2">
                              <div className="w-6 h-6 bg-espn-lightgray rounded-full flex items-center justify-center text-white text-xs font-bold">
                                {player.name.charAt(0).toUpperCase()}
                              </div>
                              <span className="text-white text-sm">{player.name}</span>
                            </div>
                            <span className="text-espn-accent text-xs font-bold">{player.total_points} pts</span>
                          </button>
                        ))}
                      </div>
                    ))}

                    {/* Sign Out */}
                    <div className="border-t border-espn-gray">
                      <button
                        onClick={signOut}
                        className="w-full text-left px-4 py-2.5 hover:bg-espn-gray transition-colors text-red-400 text-sm font-medium"
                      >
                        Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Happy Hour Banner */}
      {happyHour && (
        <div className="animate-pulse-glow bg-gradient-to-r from-yellow-600 via-orange-500 to-yellow-600 text-white text-center py-3 px-4 font-bold shadow-lg">
          <div className="text-lg">HAPPY HOUR — {happyHour.multiplier}X POINTS</div>
          <div className="text-sm font-medium opacity-90">{formatCountdown(happyHour.remaining_ms)} remaining</div>
        </div>
      )}

      <div
        className={`max-w-6xl mx-auto p-4 ${swayClass}`}
        style={{
          filter: drunkLevel > 0 && drunkLevel < 4 ? `blur(${blurAmount}px) hue-rotate(${hueRotate}deg) saturate(${saturate}) brightness(${brightness})` : undefined,
          transition: 'filter 1s ease',
        }}
      >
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
                                <div className="flex items-center space-x-2">
                                  <span className="text-white font-medium">{player.name}</span>
                                  {getDrunkInfo(Number(player.drink_count) || 0).level > 0 && (
                                    <span className={`text-xs font-bold px-1.5 py-0.5 rounded-full ${getDrunkInfo(Number(player.drink_count) || 0).badgeClass}`}>
                                      {getDrunkInfo(Number(player.drink_count) || 0).status}
                                    </span>
                                  )}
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

        {/* Action Button */}
        <button
          onClick={() => router.push('/score')}
          className="w-full mt-6 bg-espn-accent hover:bg-orange-600 text-white font-bold py-4 px-6 rounded-lg transition-colors shadow-lg"
        >
          Add Drinks
        </button>

        {/* Admin Link */}
        <div className="mt-6 text-center">
          <button
            onClick={() => router.push('/admin')}
            className="text-gray-600 hover:text-gray-400 text-xs transition-colors"
          >
            Admin
          </button>
        </div>
      </div>
    </div>
  );
}
