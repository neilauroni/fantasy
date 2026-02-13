'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

interface LeagueInfo {
  id: number;
  name: string;
  invite_code: string;
  team_count?: number;
  player_count?: number;
}

export default function SignupPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'choice' | 'login' | 'login-select' | 'join-league' | 'create-league' | 'browse-leagues' | 'signup-name' | 'team-choice' | 'join-team' | 'signup-team'>('choice');
  const [playerName, setPlayerName] = useState('');
  const [teamName, setTeamName] = useState('');
  const [teammates, setTeammates] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [existingPlayers, setExistingPlayers] = useState<any[]>([]);

  // League state
  const [selectedLeague, setSelectedLeague] = useState<LeagueInfo | null>(null);
  const [leagueName, setLeagueName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [allLeagues, setAllLeagues] = useState<LeagueInfo[]>([]);
  const [leagueError, setLeagueError] = useState('');
  const [leagueTeams, setLeagueTeams] = useState<any[]>([]);
  const [loginPlayerOptions, setLoginPlayerOptions] = useState<any[]>([]);

  useEffect(() => {
    const fetchPlayers = async () => {
      try {
        const response = await fetch('/api/players');
        const players = await response.json();
        if (Array.isArray(players)) setExistingPlayers(players);
      } catch (error) {
        console.error('Error fetching players:', error);
      }
    };
    fetchPlayers();
  }, []);

  // Get unique player names from existing players
  const uniquePlayerNames = [...new Set(existingPlayers.map(p => p.name))];

  const handleLoginName = (name: string) => {
    const matches = existingPlayers.filter(p => p.name === name);
    if (matches.length === 1) {
      handleLogin(matches[0]);
    } else {
      setLoginPlayerOptions(matches);
      setMode('login-select');
    }
  };

  const handleLogin = (player: any) => {
    localStorage.setItem('playerName', player.name);
    localStorage.setItem('playerId', player.id.toString());
    localStorage.setItem('teamId', player.team_id.toString());
    if (player.league_id) {
      localStorage.setItem('leagueId', player.league_id.toString());
    }
    router.push('/dashboard');
  };

  const handleJoinLeague = async () => {
    if (!inviteCode.trim()) return;
    setLoading(true);
    setLeagueError('');

    try {
      const response = await fetch('/api/leagues/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invite_code: inviteCode.trim() }),
      });

      if (response.ok) {
        const league = await response.json();
        setSelectedLeague(league);
        setMode('signup-name');
      } else {
        setLeagueError('Invalid invite code. Please try again.');
      }
    } catch (error) {
      console.error('Error joining league:', error);
      setLeagueError('An error occurred. Please try again.');
    }

    setLoading(false);
  };

  const handleCreateLeague = async () => {
    if (!leagueName.trim()) return;
    setLoading(true);

    try {
      const response = await fetch('/api/leagues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: leagueName.trim() }),
      });

      if (response.ok) {
        const league = await response.json();
        setSelectedLeague(league);
        setMode('signup-name');
      } else {
        alert('Failed to create league');
      }
    } catch (error) {
      console.error('Error creating league:', error);
      alert('An error occurred');
    }

    setLoading(false);
  };

  const handleBrowseLeagues = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/leagues');
      const leagues = await response.json();
      if (Array.isArray(leagues)) setAllLeagues(leagues);
      setMode('browse-leagues');
    } catch (error) {
      console.error('Error fetching leagues:', error);
    }
    setLoading(false);
  };

  const handleSelectLeague = (league: LeagueInfo) => {
    setSelectedLeague(league);
    setMode('signup-name');
  };

  const fetchLeagueTeams = async () => {
    if (!selectedLeague) return;
    setLoading(true);
    try {
      const response = await fetch(`/api/teams?leagueId=${selectedLeague.id}`);
      const teams = await response.json();
      setLeagueTeams(teams);
      setMode('join-team');
    } catch (error) {
      console.error('Error fetching league teams:', error);
    }
    setLoading(false);
  };

  const handleJoinExistingTeam = async (teamId: number) => {
    if (!playerName.trim() || !selectedLeague) return;
    setLoading(true);

    try {
      const response = await fetch('/api/teams/manage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teamId, playerName: playerName.trim() }),
      });

      if (response.ok) {
        const player = await response.json();
        localStorage.setItem('playerName', playerName.trim());
        localStorage.setItem('playerId', player.id.toString());
        localStorage.setItem('teamId', teamId.toString());
        localStorage.setItem('leagueId', selectedLeague.id.toString());
        router.push('/dashboard');
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to join team');
      }
    } catch (error) {
      console.error('Error joining team:', error);
      alert('An error occurred');
    }

    setLoading(false);
  };

  const handleAddTeammate = () => {
    setTeammates([...teammates, '']);
  };

  const handleRemoveTeammate = (index: number) => {
    setTeammates(teammates.filter((_, i) => i !== index));
  };

  const handleTeammateChange = (index: number, value: string) => {
    const updated = [...teammates];
    updated[index] = value;
    setTeammates(updated);
  };

  const handleSubmit = async () => {
    if (!selectedLeague) {
      alert('No league selected');
      return;
    }

    setLoading(true);

    const allPlayers = [playerName, ...teammates.filter(t => t.trim())];

    try {
      const response = await fetch('/api/teams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: teamName,
          players: allPlayers,
          league_id: selectedLeague.id,
        }),
      });

      if (response.ok) {
        const team = await response.json();

        const teamDetailsResponse = await fetch(`/api/teams/${team.id}`);
        const teamDetails = await teamDetailsResponse.json();

        const player = teamDetails.players?.find((p: any) => p.name === playerName);

        if (player) {
          localStorage.setItem('playerName', playerName);
          localStorage.setItem('playerId', player.id.toString());
          localStorage.setItem('teamId', team.id.toString());
          localStorage.setItem('leagueId', selectedLeague.id.toString());
        } else {
          localStorage.setItem('playerName', playerName);
          localStorage.setItem('teamId', team.id.toString());
          localStorage.setItem('leagueId', selectedLeague.id.toString());
        }

        router.push('/dashboard');
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to create team');
      }
    } catch (error) {
      console.error('Error:', error);
      alert('An error occurred');
    }

    setLoading(false);
  };

  const goBackToLeagueChoice = () => {
    setSelectedLeague(null);
    setLeagueError('');
    setInviteCode('');
    setLeagueName('');
    setMode('choice');
  };

  return (
    <div className="min-h-screen bg-espn-darker flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-espn-dark rounded-lg shadow-xl p-8">
        <h1 className="text-3xl font-bold text-white mb-2 text-center">
          Fantasy Drinking
        </h1>
        <p className="text-gray-400 text-center mb-8">
          Track your team&apos;s drinks and compete!
        </p>

        {/* Initial Choice */}
        {mode === 'choice' && (
          <div className="space-y-4">
            <button
              onClick={() => setMode('login')}
              disabled={existingPlayers.length === 0}
              className="w-full bg-espn-accent hover:bg-orange-600 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-bold py-4 px-4 rounded-lg transition-colors"
            >
              {existingPlayers.length === 0 ? 'No Players Yet' : 'Login as Existing Player'}
            </button>

            <div className="border-t border-espn-gray pt-4 mt-2">
              <p className="text-gray-400 text-xs text-center mb-3 uppercase font-medium">New Player</p>
              <div className="space-y-3">
                <button
                  onClick={() => setMode('join-league')}
                  className="w-full bg-espn-gray hover:bg-espn-lightgray text-white font-bold py-3 px-4 rounded-lg transition-colors"
                >
                  Join a League
                </button>
                <button
                  onClick={() => setMode('create-league')}
                  className="w-full bg-espn-green hover:brightness-110 text-white font-bold py-3 px-4 rounded-lg transition-colors"
                >
                  Create a League
                </button>
                <button
                  onClick={handleBrowseLeagues}
                  disabled={loading}
                  className="w-full bg-espn-blue hover:bg-blue-600 disabled:bg-gray-600 text-white font-bold py-3 px-4 rounded-lg transition-colors"
                >
                  {loading ? 'Loading...' : 'Browse Leagues'}
                </button>
              </div>
            </div>

          </div>
        )}

        {/* Login */}
        {mode === 'login' && (
          <div className="space-y-4">
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-300 mb-3">
                Select Your Name
              </label>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {uniquePlayerNames.map((name) => (
                  <button
                    key={name}
                    onClick={() => handleLoginName(name)}
                    className="w-full bg-espn-gray hover:bg-espn-lightgray text-left px-4 py-3 rounded-lg transition-colors group"
                  >
                    <div className="flex justify-between items-center">
                      <div className="text-white font-medium">{name}</div>
                      {existingPlayers.filter(p => p.name === name).length > 1 && (
                        <div className="text-gray-400 text-xs">
                          {existingPlayers.filter(p => p.name === name).length} leagues
                        </div>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
            <button
              onClick={() => setMode('choice')}
              className="w-full bg-espn-gray hover:bg-espn-lightgray text-white font-bold py-3 px-4 rounded-lg transition-colors"
            >
              Back
            </button>
          </div>
        )}

        {/* Login - Select League/Team */}
        {mode === 'login-select' && (
          <div className="space-y-4">
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-300 mb-3">
                Select a League to Enter
              </label>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {loginPlayerOptions.map((player) => (
                  <button
                    key={player.id}
                    onClick={() => handleLogin(player)}
                    className="w-full bg-espn-gray hover:bg-espn-lightgray text-left px-4 py-3 rounded-lg transition-colors"
                  >
                    <div className="flex justify-between items-center">
                      <div>
                        <div className="text-white font-medium">{player.league_name}</div>
                        <div className="text-gray-400 text-sm">{player.team_name}</div>
                      </div>
                      <div className="text-espn-accent font-bold">
                        {player.total_points} pts
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
            <button
              onClick={() => setMode('login')}
              className="w-full bg-espn-gray hover:bg-espn-lightgray text-white font-bold py-3 px-4 rounded-lg transition-colors"
            >
              Back
            </button>
          </div>
        )}

        {/* Join League by Invite Code */}
        {mode === 'join-league' && (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Enter Invite Code
              </label>
              <input
                type="text"
                value={inviteCode}
                onChange={(e) => {
                  setInviteCode(e.target.value.toUpperCase());
                  setLeagueError('');
                }}
                placeholder="e.g. ABC123"
                maxLength={6}
                className="w-full px-4 py-3 bg-espn-gray text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-espn-accent text-center text-2xl tracking-widest uppercase"
              />
              {leagueError && (
                <p className="text-red-400 text-sm mt-2">{leagueError}</p>
              )}
            </div>
            <div className="flex space-x-3">
              <button
                onClick={goBackToLeagueChoice}
                className="flex-1 bg-espn-gray hover:bg-espn-lightgray text-white font-bold py-3 px-4 rounded-lg transition-colors"
              >
                Back
              </button>
              <button
                onClick={handleJoinLeague}
                disabled={!inviteCode.trim() || loading}
                className="flex-1 bg-espn-accent hover:bg-orange-600 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-lg transition-colors"
              >
                {loading ? 'Joining...' : 'Join'}
              </button>
            </div>
          </div>
        )}

        {/* Create League */}
        {mode === 'create-league' && (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                League Name
              </label>
              <input
                type="text"
                value={leagueName}
                onChange={(e) => setLeagueName(e.target.value)}
                placeholder="Enter league name"
                className="w-full px-4 py-3 bg-espn-gray text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-espn-accent"
              />
            </div>
            <div className="flex space-x-3">
              <button
                onClick={goBackToLeagueChoice}
                className="flex-1 bg-espn-gray hover:bg-espn-lightgray text-white font-bold py-3 px-4 rounded-lg transition-colors"
              >
                Back
              </button>
              <button
                onClick={handleCreateLeague}
                disabled={!leagueName.trim() || loading}
                className="flex-1 bg-espn-green hover:brightness-110 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-lg transition-colors"
              >
                {loading ? 'Creating...' : 'Create League'}
              </button>
            </div>
          </div>
        )}

        {/* Browse Leagues */}
        {mode === 'browse-leagues' && (
          <div className="space-y-4">
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-300 mb-3">
                Select a League
              </label>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {allLeagues.length === 0 ? (
                  <p className="text-gray-400 text-center py-4">
                    No leagues yet. Create the first one!
                  </p>
                ) : (
                  allLeagues.map((league) => (
                    <button
                      key={league.id}
                      onClick={() => handleSelectLeague(league)}
                      className="w-full bg-espn-gray hover:bg-espn-lightgray text-left px-4 py-3 rounded-lg transition-colors"
                    >
                      <div className="flex justify-between items-center">
                        <div>
                          <div className="text-white font-medium">{league.name}</div>
                          <div className="text-gray-400 text-sm">
                            {league.team_count || 0} teams &middot; {league.player_count || 0} players
                          </div>
                        </div>
                        <div className="text-gray-500 text-xs font-mono">
                          {league.invite_code}
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
            <button
              onClick={goBackToLeagueChoice}
              className="w-full bg-espn-gray hover:bg-espn-lightgray text-white font-bold py-3 px-4 rounded-lg transition-colors"
            >
              Back
            </button>
          </div>
        )}

        {/* Signup Step 1: Your Name */}
        {mode === 'signup-name' && (
          <div className="space-y-6">
            {selectedLeague && (
              <div className="bg-espn-gray rounded-lg p-3 text-center">
                <div className="text-gray-400 text-xs">League</div>
                <div className="text-white font-bold">{selectedLeague.name}</div>
                <div className="text-gray-500 text-xs font-mono mt-1">
                  Code: {selectedLeague.invite_code}
                </div>
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Your Name
              </label>
              <input
                type="text"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="Enter your name"
                className="w-full px-4 py-3 bg-espn-gray text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-espn-accent"
              />
            </div>

            <div className="flex space-x-3">
              <button
                onClick={goBackToLeagueChoice}
                className="flex-1 bg-espn-gray hover:bg-espn-lightgray text-white font-bold py-3 px-4 rounded-lg transition-colors"
              >
                Back
              </button>
              <button
                onClick={() => playerName.trim() && setMode('team-choice')}
                disabled={!playerName.trim()}
                className="flex-1 bg-espn-accent hover:bg-orange-600 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-lg transition-colors"
              >
                Continue
              </button>
            </div>
          </div>
        )}

        {/* Team Choice: Create or Join */}
        {mode === 'team-choice' && (
          <div className="space-y-4">
            {selectedLeague && (
              <div className="bg-espn-gray rounded-lg p-3 text-center">
                <div className="text-gray-400 text-xs">League</div>
                <div className="text-white font-bold">{selectedLeague.name}</div>
              </div>
            )}
            <p className="text-gray-300 text-center">
              Hi <span className="text-white font-bold">{playerName}</span>, how do you want to join?
            </p>
            <button
              onClick={() => setMode('signup-team')}
              className="w-full bg-espn-accent hover:bg-orange-600 text-white font-bold py-4 px-4 rounded-lg transition-colors"
            >
              Create a New Team
            </button>
            <button
              onClick={fetchLeagueTeams}
              disabled={loading}
              className="w-full bg-espn-blue hover:bg-blue-600 disabled:bg-gray-600 text-white font-bold py-4 px-4 rounded-lg transition-colors"
            >
              {loading ? 'Loading...' : 'Join an Existing Team'}
            </button>
            <button
              onClick={() => setMode('signup-name')}
              className="w-full bg-espn-gray hover:bg-espn-lightgray text-white font-bold py-3 px-4 rounded-lg transition-colors"
            >
              Back
            </button>
          </div>
        )}

        {/* Join Existing Team */}
        {mode === 'join-team' && (
          <div className="space-y-4">
            {selectedLeague && (
              <div className="bg-espn-gray rounded-lg p-3 text-center">
                <div className="text-gray-400 text-xs">League</div>
                <div className="text-white font-bold">{selectedLeague.name}</div>
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-3">
                Select a Team to Join
              </label>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {leagueTeams.length === 0 ? (
                  <p className="text-gray-400 text-center py-4">
                    No teams in this league yet. Go back and create one!
                  </p>
                ) : (
                  leagueTeams.map((team: any) => (
                    <button
                      key={team.id}
                      onClick={() => handleJoinExistingTeam(team.id)}
                      disabled={loading}
                      className="w-full bg-espn-gray hover:bg-espn-lightgray disabled:opacity-50 text-left px-4 py-3 rounded-lg transition-colors"
                    >
                      <div className="flex justify-between items-center">
                        <div>
                          <div className="text-white font-medium">{team.name}</div>
                          <div className="text-gray-400 text-sm">
                            {Number(team.player_count) || 0} players
                          </div>
                        </div>
                        <div className="text-espn-accent font-bold">
                          {team.total_points || 0} pts
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
            <button
              onClick={() => setMode('team-choice')}
              className="w-full bg-espn-gray hover:bg-espn-lightgray text-white font-bold py-3 px-4 rounded-lg transition-colors"
            >
              Back
            </button>
          </div>
        )}

        {/* Signup Step 2: Team Details */}
        {mode === 'signup-team' && (
          <div className="space-y-6">
            {selectedLeague && (
              <div className="bg-espn-gray rounded-lg p-3 text-center">
                <div className="text-gray-400 text-xs">League</div>
                <div className="text-white font-bold">{selectedLeague.name}</div>
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Team Name
              </label>
              <input
                type="text"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="Enter team name"
                className="w-full px-4 py-3 bg-espn-gray text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-espn-accent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Teammates
              </label>
              {teammates.map((teammate, index) => (
                <div key={index} className="flex space-x-2 mb-3">
                  <input
                    type="text"
                    value={teammate}
                    onChange={(e) => handleTeammateChange(index, e.target.value)}
                    placeholder={`Teammate ${index + 1}`}
                    className="flex-1 px-4 py-3 bg-espn-gray text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-espn-accent"
                  />
                  <button
                    onClick={() => handleRemoveTeammate(index)}
                    className="px-3 py-3 bg-espn-gray hover:bg-red-600 text-gray-400 hover:text-white rounded-lg transition-colors"
                  >
                    &times;
                  </button>
                </div>
              ))}
              <button
                onClick={handleAddTeammate}
                className="text-espn-accent hover:text-orange-600 text-sm font-medium"
              >
                + Add Teammate
              </button>
            </div>

            <div className="flex space-x-3">
              <button
                onClick={() => setMode('team-choice')}
                className="flex-1 bg-espn-gray hover:bg-espn-lightgray text-white font-bold py-3 px-4 rounded-lg transition-colors"
              >
                Back
              </button>
              <button
                onClick={handleSubmit}
                disabled={!teamName.trim() || loading}
                className="flex-1 bg-espn-accent hover:bg-orange-600 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-lg transition-colors"
              >
                {loading ? 'Creating...' : 'Create Team'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
