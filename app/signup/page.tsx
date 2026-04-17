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

type Mode =
  | 'auth'
  | 'register'
  | 'login-select'
  | 'league-choice'
  | 'join-league'
  | 'create-league'
  | 'browse-leagues'
  | 'signup-name'
  | 'team-choice'
  | 'join-team'
  | 'signup-team';

export default function SignupPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('auth');
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);

  // Auth state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [loginSelectPlayers, setLoginSelectPlayers] = useState<any[]>([]);

  // Player/team state
  const [playerName, setPlayerName] = useState('');
  const [teamName, setTeamName] = useState('');
  const [teammates, setTeammates] = useState<string[]>([]);

  // League state
  const [selectedLeague, setSelectedLeague] = useState<LeagueInfo | null>(null);
  const [leagueName, setLeagueName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [allLeagues, setAllLeagues] = useState<LeagueInfo[]>([]);
  const [leagueError, setLeagueError] = useState('');
  const [leagueTeams, setLeagueTeams] = useState<any[]>([]);

  // Check if already authenticated on mount
  useEffect(() => {
    fetch('/api/auth/me')
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data?.player) {
          router.push('/dashboard');
        } else if (data?.account) {
          // Logged in but no player yet — go to onboarding
          setMode('league-choice');
          setCheckingSession(false);
        } else {
          setCheckingSession(false);
        }
      })
      .catch(() => setCheckingSession(false));
  }, [router]);

  const handleLogin = async () => {
    if (!username.trim() || !password) return;
    setLoading(true);
    setAuthError('');

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = await res.json();

      if (!res.ok) {
        setAuthError(data.error || 'Login failed');
        return;
      }

      if (data.redirect) {
        router.push(data.redirect);
      } else if (data.needsOnboarding) {
        setMode('league-choice');
      } else if (data.players) {
        setLoginSelectPlayers(data.players);
        setMode('login-select');
      }
    } catch {
      setAuthError('An error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async () => {
    if (!username.trim() || !password) return;
    setLoading(true);
    setAuthError('');

    if (password !== confirmPassword) {
      setAuthError('Passwords do not match');
      setLoading(false);
      return;
    }

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = await res.json();

      if (!res.ok) {
        setAuthError(data.error || 'Registration failed');
        return;
      }

      setMode('league-choice');
    } catch {
      setAuthError('An error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectPlayer = async (playerId: number) => {
    setLoading(true);
    try {
      const res = await fetch('/api/auth/select-player', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId }),
      });
      if (res.ok) {
        router.push('/dashboard');
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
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
    } catch {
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
    } catch {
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
    } catch {
      // ignore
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
    } catch {
      // ignore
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
        router.push('/dashboard');
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to join team');
      }
    } catch {
      alert('An error occurred');
    }

    setLoading(false);
  };

  const handleJoinWithoutTeam = async () => {
    if (!playerName.trim() || !selectedLeague) return;
    setLoading(true);
    try {
      const response = await fetch('/api/players', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerName: playerName.trim(), leagueId: selectedLeague.id }),
      });
      if (response.ok) {
        router.push('/dashboard');
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to join league');
      }
    } catch {
      alert('An error occurred');
    }
    setLoading(false);
  };

  const handleAddTeammate = () => setTeammates([...teammates, '']);
  const handleRemoveTeammate = (index: number) => setTeammates(teammates.filter((_, i) => i !== index));
  const handleTeammateChange = (index: number, value: string) => {
    const updated = [...teammates];
    updated[index] = value;
    setTeammates(updated);
  };

  const handleSubmit = async () => {
    if (!selectedLeague) return;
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
        router.push('/dashboard');
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to create team');
      }
    } catch {
      alert('An error occurred');
    }

    setLoading(false);
  };

  const goBackToLeagueChoice = () => {
    setSelectedLeague(null);
    setLeagueError('');
    setInviteCode('');
    setLeagueName('');
    setMode('league-choice');
  };

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-espn-darker flex items-center justify-center">
        <div className="text-white text-xl">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-espn-darker flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-espn-dark rounded-lg shadow-xl p-8">
        <h1 className="text-3xl font-bold text-white mb-2 text-center">
          Fantasy Drinking
        </h1>
        <p className="text-gray-400 text-center mb-8">
          Track your team&apos;s drinks and compete!
        </p>

        {/* Login */}
        {mode === 'auth' && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Username</label>
              <input
                type="text"
                value={username}
                onChange={e => { setUsername(e.target.value); setAuthError(''); }}
                onKeyDown={e => e.key === 'Enter' && handleLogin()}
                placeholder="Enter your username"
                className="w-full px-4 py-3 bg-espn-gray text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-espn-accent"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Password</label>
              <input
                type="password"
                value={password}
                onChange={e => { setPassword(e.target.value); setAuthError(''); }}
                onKeyDown={e => e.key === 'Enter' && handleLogin()}
                placeholder="Enter your password"
                className="w-full px-4 py-3 bg-espn-gray text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-espn-accent"
              />
            </div>
            {authError && <p className="text-red-400 text-sm">{authError}</p>}
            <button
              onClick={handleLogin}
              disabled={!username.trim() || !password || loading}
              className="w-full bg-espn-accent hover:bg-orange-600 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-lg transition-colors"
            >
              {loading ? 'Logging in...' : 'Log In'}
            </button>
            <div className="text-center pt-2">
              <span className="text-gray-400 text-sm">Don&apos;t have an account? </span>
              <button
                onClick={() => { setMode('register'); setAuthError(''); setPassword(''); setConfirmPassword(''); }}
                className="text-espn-accent hover:text-orange-400 text-sm font-medium"
              >
                Create one
              </button>
            </div>
          </div>
        )}

        {/* Register */}
        {mode === 'register' && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Username</label>
              <input
                type="text"
                value={username}
                onChange={e => { setUsername(e.target.value); setAuthError(''); }}
                placeholder="Choose a username"
                className="w-full px-4 py-3 bg-espn-gray text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-espn-accent"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Password</label>
              <input
                type="password"
                value={password}
                onChange={e => { setPassword(e.target.value); setAuthError(''); }}
                placeholder="At least 6 characters"
                className="w-full px-4 py-3 bg-espn-gray text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-espn-accent"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Confirm Password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={e => { setConfirmPassword(e.target.value); setAuthError(''); }}
                onKeyDown={e => e.key === 'Enter' && handleRegister()}
                placeholder="Repeat your password"
                className="w-full px-4 py-3 bg-espn-gray text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-espn-accent"
              />
            </div>
            {authError && <p className="text-red-400 text-sm">{authError}</p>}
            <button
              onClick={handleRegister}
              disabled={!username.trim() || !password || !confirmPassword || loading}
              className="w-full bg-espn-green hover:brightness-110 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-lg transition-colors"
            >
              {loading ? 'Creating account...' : 'Create Account'}
            </button>
            <button
              onClick={() => { setMode('auth'); setAuthError(''); setPassword(''); setConfirmPassword(''); }}
              className="w-full bg-espn-gray hover:bg-espn-lightgray text-white font-bold py-3 px-4 rounded-lg transition-colors"
            >
              Back to Login
            </button>
          </div>
        )}

        {/* Login - Select League */}
        {mode === 'login-select' && (
          <div className="space-y-4">
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-300 mb-3">
                Select a League to Enter
              </label>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {loginSelectPlayers.map((player) => (
                  <button
                    key={player.id}
                    onClick={() => handleSelectPlayer(player.id)}
                    disabled={loading}
                    className="w-full bg-espn-gray hover:bg-espn-lightgray disabled:opacity-50 text-left px-4 py-3 rounded-lg transition-colors"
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
              onClick={() => setMode('auth')}
              className="w-full bg-espn-gray hover:bg-espn-lightgray text-white font-bold py-3 px-4 rounded-lg transition-colors"
            >
              Back
            </button>
          </div>
        )}

        {/* League Choice */}
        {mode === 'league-choice' && (
          <div className="space-y-4">
            <p className="text-gray-400 text-sm text-center mb-2">
              Join or create a league to get started
            </p>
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
                Your Display Name
              </label>
              <input
                type="text"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="How you'll appear in the league"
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
              onClick={handleJoinWithoutTeam}
              disabled={loading}
              className="w-full bg-espn-gray hover:bg-espn-lightgray disabled:opacity-50 text-white font-bold py-4 px-4 rounded-lg transition-colors"
            >
              {loading ? 'Joining...' : 'Join without a team'}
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
