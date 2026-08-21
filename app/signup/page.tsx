'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

interface LeagueInfo {
  id: number;
  name: string;
  invite_code?: string;
  inviteCode?: string;
  team_count?: number;
  player_count?: number;
}

interface LeagueOption {
  id: number;
  name: string;
  playerId: number;
  teamName: string;
  totalPoints: number;
}

type Mode =
  | 'auth'
  | 'register'
  | 'choose-league'
  | 'league-choice'
  | 'join-league'
  | 'create-league'
  | 'signup-name'
  | 'team-choice'
  | 'join-team'
  | 'signup-team';

export default function SignupPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('auth');
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState('');

  // Multi-league selection
  const [leagueOptions, setLeagueOptions] = useState<LeagueOption[]>([]);

  const [playerName, setPlayerName] = useState('');
  const [teamName, setTeamName] = useState('');
  const [teammates, setTeammates] = useState<string[]>([]);

  const [selectedLeague, setSelectedLeague] = useState<LeagueInfo | null>(null);
  const [leagueName, setLeagueName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [leagueError, setLeagueError] = useState('');
  const [leagueTeams, setLeagueTeams] = useState<any[]>([]);

  // Account info
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    handleAuthCheck();
  }, []);

  const handleAuthCheck = async () => {
    try {
      const res = await fetch('/api/auth/me');
      if (!res.ok) {
        setCheckingSession(false);
        return;
      }
      const data = await res.json();
      routeOnAuthState(data);
    } catch {
      setCheckingSession(false);
    }
  };

  const routeOnAuthState = (data: any) => {
    if (data.account?.isAdmin) setIsAdmin(true);

    switch (data.state) {
      case 'ready':
        router.push('/dashboard');
        return;

      case 'choose_league':
        setLeagueOptions(data.leagues || []);
        setMode('choose-league');
        setCheckingSession(false);
        return;

      case 'onboarding':
        if (data.pendingLeague) {
          setSelectedLeague({
            id: data.pendingLeague.id,
            name: data.pendingLeague.name,
            inviteCode: data.pendingLeague.inviteCode,
          });
          setMode('signup-name');
        } else {
          setMode('league-choice');
        }
        setCheckingSession(false);
        return;

      default:
        setCheckingSession(false);
    }
  };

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

      routeOnAuthState(data);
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

      routeOnAuthState(data);
    } catch {
      setAuthError('An error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectLeague = async (leagueId: number) => {
    setLoading(true);
    try {
      const res = await fetch('/api/auth/select-league', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leagueId }),
      });
      if (res.ok) {
        router.push('/dashboard');
      } else {
        const data = await res.json();
        setAuthError(data.error || 'Failed to select league');
      }
    } catch {
      setAuthError('An error occurred.');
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
      const data = await response.json();

      if (response.ok) {
        setSelectedLeague(data);
        setMode('signup-name');
      } else if (response.status === 409) {
        setLeagueError(data.error || 'You are already a member of this league.');
      } else {
        setLeagueError(data.error || 'Invalid invite code. Please try again.');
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
      const data = await response.json();

      if (response.ok) {
        setSelectedLeague(data);
        setMode('signup-name');
      } else {
        alert(data.error || 'Failed to create league');
      }
    } catch {
      alert('An error occurred');
    }

    setLoading(false);
  };

  const fetchLeagueTeams = async () => {
    if (!selectedLeague) return;
    setLoading(true);
    try {
      const response = await fetch(`/api/teams?leagueId=${selectedLeague.id}`);
      const teams = await response.json();
      setLeagueTeams(Array.isArray(teams) ? teams : []);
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
      <div className="min-h-screen bg-app-bg flex items-center justify-center">
        <div className="text-label-secondary text-lg">Loading...</div>
      </div>
    );
  }

  const leagueCode = selectedLeague?.invite_code || selectedLeague?.inviteCode;

  return (
    <div className="min-h-screen bg-app-bg flex items-center justify-center p-5" style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <div className="max-w-md w-full bg-app-card rounded-3xl shadow-xl p-7">
        <h1 className="text-2xl font-bold text-white mb-1 text-center">
          Fantasy Drinking
        </h1>
        <p className="text-label-secondary text-center text-sm mb-7">
          Track your team&apos;s drinks and compete!
        </p>

        {/* Login */}
        {mode === 'auth' && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-label-secondary mb-2">Username</label>
              <input
                type="text"
                value={username}
                onChange={e => { setUsername(e.target.value); setAuthError(''); }}
                onKeyDown={e => e.key === 'Enter' && handleLogin()}
                placeholder="Enter your username"
                className="w-full px-4 py-3.5 bg-app-elevated text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-app-accent placeholder:text-label-tertiary"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-label-secondary mb-2">Password</label>
              <input
                type="password"
                value={password}
                onChange={e => { setPassword(e.target.value); setAuthError(''); }}
                onKeyDown={e => e.key === 'Enter' && handleLogin()}
                placeholder="Enter your password"
                className="w-full px-4 py-3.5 bg-app-elevated text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-app-accent placeholder:text-label-tertiary"
              />
            </div>
            {authError && <p className="text-app-red text-sm">{authError}</p>}
            <button
              onClick={handleLogin}
              disabled={!username.trim() || !password || loading}
              className="w-full bg-app-accent active:opacity-80 disabled:opacity-40 text-white font-semibold py-3.5 px-4 rounded-xl transition-opacity"
            >
              {loading ? 'Logging in...' : 'Log In'}
            </button>
            <div className="text-center pt-1">
              <span className="text-label-secondary text-sm">Don&apos;t have an account? </span>
              <button
                onClick={() => { setMode('register'); setAuthError(''); setPassword(''); setConfirmPassword(''); }}
                className="text-app-accent text-sm font-medium"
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
              <label className="block text-sm font-medium text-label-secondary mb-2">Username</label>
              <input
                type="text"
                value={username}
                onChange={e => { setUsername(e.target.value); setAuthError(''); }}
                placeholder="Choose a username"
                className="w-full px-4 py-3.5 bg-app-elevated text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-app-accent placeholder:text-label-tertiary"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-label-secondary mb-2">Password</label>
              <input
                type="password"
                value={password}
                onChange={e => { setPassword(e.target.value); setAuthError(''); }}
                placeholder="At least 6 characters"
                className="w-full px-4 py-3.5 bg-app-elevated text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-app-accent placeholder:text-label-tertiary"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-label-secondary mb-2">Confirm Password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={e => { setConfirmPassword(e.target.value); setAuthError(''); }}
                onKeyDown={e => e.key === 'Enter' && handleRegister()}
                placeholder="Repeat your password"
                className="w-full px-4 py-3.5 bg-app-elevated text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-app-accent placeholder:text-label-tertiary"
              />
            </div>
            {authError && <p className="text-app-red text-sm">{authError}</p>}
            <button
              onClick={handleRegister}
              disabled={!username.trim() || !password || !confirmPassword || loading}
              className="w-full bg-app-green active:opacity-80 disabled:opacity-40 text-white font-semibold py-3.5 px-4 rounded-xl transition-opacity"
            >
              {loading ? 'Creating account...' : 'Create Account'}
            </button>
            <button
              onClick={() => { setMode('auth'); setAuthError(''); setPassword(''); setConfirmPassword(''); }}
              className="w-full bg-app-elevated active:opacity-80 text-white font-semibold py-3.5 px-4 rounded-xl transition-opacity"
            >
              Back to Login
            </button>
          </div>
        )}

        {/* Choose League (multi-league account) */}
        {mode === 'choose-league' && (
          <div className="space-y-4">
            <div className="mb-4">
              <label className="block text-sm font-medium text-label-secondary mb-3">
                Select a League to Enter
              </label>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {leagueOptions.map((league) => (
                  <button
                    key={league.id}
                    onClick={() => handleSelectLeague(league.id)}
                    disabled={loading}
                    className="w-full bg-app-elevated active:bg-app-tertiary disabled:opacity-50 text-left px-4 py-3.5 rounded-xl transition-colors"
                  >
                    <div className="flex justify-between items-center">
                      <div>
                        <div className="text-white font-medium">{league.name}</div>
                        <div className="text-label-secondary text-sm">{league.teamName}</div>
                      </div>
                      <div className="text-app-accent font-bold">
                        {league.totalPoints} pts
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
            {authError && <p className="text-app-red text-sm mb-2">{authError}</p>}
            <button
              onClick={() => setMode('league-choice')}
              className="w-full bg-app-elevated active:opacity-80 text-white font-semibold py-3.5 px-4 rounded-xl transition-opacity"
            >
              Join Another League
            </button>
            <button
              onClick={() => setMode('auth')}
              className="w-full bg-app-elevated active:opacity-80 text-label-secondary font-semibold py-3.5 px-4 rounded-xl transition-opacity"
            >
              Sign Out
            </button>
          </div>
        )}

        {/* League Choice */}
        {mode === 'league-choice' && (
          <div className="space-y-3">
            <p className="text-label-secondary text-sm text-center mb-3">
              Join or create a league to get started
            </p>
            <button
              onClick={() => setMode('join-league')}
              className="w-full bg-app-elevated active:bg-app-tertiary text-white font-semibold py-3.5 px-4 rounded-xl transition-colors"
            >
              Join a League
            </button>
            <button
              onClick={() => setMode('create-league')}
              className="w-full bg-app-green active:opacity-80 text-white font-semibold py-3.5 px-4 rounded-xl transition-opacity"
            >
              Create a League
            </button>
          </div>
        )}

        {/* Join League by Invite Code */}
        {mode === 'join-league' && (
          <div className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-label-secondary mb-2">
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
                className="w-full px-4 py-3.5 bg-app-elevated text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-app-accent text-center text-2xl tracking-widest uppercase placeholder:text-label-tertiary placeholder:text-base placeholder:tracking-normal"
              />
              {leagueError && (
                <p className="text-app-red text-sm mt-2">{leagueError}</p>
              )}
            </div>
            <div className="flex gap-3">
              <button
                onClick={goBackToLeagueChoice}
                className="flex-1 bg-app-elevated active:opacity-80 text-white font-semibold py-3.5 px-4 rounded-xl transition-opacity"
              >
                Back
              </button>
              <button
                onClick={handleJoinLeague}
                disabled={!inviteCode.trim() || loading}
                className="flex-1 bg-app-accent active:opacity-80 disabled:opacity-40 text-white font-semibold py-3.5 px-4 rounded-xl transition-opacity"
              >
                {loading ? 'Joining...' : 'Join'}
              </button>
            </div>
          </div>
        )}

        {/* Create League */}
        {mode === 'create-league' && (
          <div className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-label-secondary mb-2">
                League Name
              </label>
              <input
                type="text"
                value={leagueName}
                onChange={(e) => setLeagueName(e.target.value)}
                placeholder="Enter league name"
                className="w-full px-4 py-3.5 bg-app-elevated text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-app-accent placeholder:text-label-tertiary"
              />
            </div>
            <div className="flex gap-3">
              <button
                onClick={goBackToLeagueChoice}
                className="flex-1 bg-app-elevated active:opacity-80 text-white font-semibold py-3.5 px-4 rounded-xl transition-opacity"
              >
                Back
              </button>
              <button
                onClick={handleCreateLeague}
                disabled={!leagueName.trim() || loading}
                className="flex-1 bg-app-green active:opacity-80 disabled:opacity-40 text-white font-semibold py-3.5 px-4 rounded-xl transition-opacity"
              >
                {loading ? 'Creating...' : 'Create League'}
              </button>
            </div>
          </div>
        )}

        {/* Signup Step 1: Your Name */}
        {mode === 'signup-name' && (
          <div className="space-y-5">
            {selectedLeague && (
              <div className="bg-app-elevated rounded-xl p-3 text-center">
                <div className="text-label-tertiary text-xs">League</div>
                <div className="text-white font-semibold">{selectedLeague.name}</div>
                {leagueCode && (
                  <div className="text-label-quaternary text-xs font-mono mt-1">
                    Code: {leagueCode}
                  </div>
                )}
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-label-secondary mb-2">
                Your Display Name
              </label>
              <input
                type="text"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="How you'll appear in the league"
                className="w-full px-4 py-3.5 bg-app-elevated text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-app-accent placeholder:text-label-tertiary"
              />
            </div>
            <div className="flex gap-3">
              <button
                onClick={goBackToLeagueChoice}
                className="flex-1 bg-app-elevated active:opacity-80 text-white font-semibold py-3.5 px-4 rounded-xl transition-opacity"
              >
                Back
              </button>
              <button
                onClick={() => playerName.trim() && setMode('team-choice')}
                disabled={!playerName.trim()}
                className="flex-1 bg-app-accent active:opacity-80 disabled:opacity-40 text-white font-semibold py-3.5 px-4 rounded-xl transition-opacity"
              >
                Continue
              </button>
            </div>
          </div>
        )}

        {/* Team Choice: Create or Join */}
        {mode === 'team-choice' && (
          <div className="space-y-3">
            {selectedLeague && (
              <div className="bg-app-elevated rounded-xl p-3 text-center mb-2">
                <div className="text-label-tertiary text-xs">League</div>
                <div className="text-white font-semibold">{selectedLeague.name}</div>
              </div>
            )}
            <p className="text-label-secondary text-center text-sm">
              Hi <span className="text-white font-semibold">{playerName}</span>, how do you want to join?
            </p>
            <button
              onClick={() => setMode('signup-team')}
              className="w-full bg-app-accent active:opacity-80 text-white font-semibold py-4 px-4 rounded-xl transition-opacity"
            >
              Create a New Team
            </button>
            <button
              onClick={fetchLeagueTeams}
              disabled={loading}
              className="w-full bg-app-blue active:opacity-80 disabled:opacity-40 text-white font-semibold py-4 px-4 rounded-xl transition-opacity"
            >
              {loading ? 'Loading...' : 'Join an Existing Team'}
            </button>
            <button
              onClick={handleJoinWithoutTeam}
              disabled={loading}
              className="w-full bg-app-elevated active:bg-app-tertiary disabled:opacity-50 text-white font-semibold py-4 px-4 rounded-xl transition-colors"
            >
              {loading ? 'Joining...' : 'Join without a team'}
            </button>
            <button
              onClick={() => setMode('signup-name')}
              className="w-full bg-app-elevated active:opacity-80 text-white font-semibold py-3.5 px-4 rounded-xl transition-opacity"
            >
              Back
            </button>
          </div>
        )}

        {/* Join Existing Team */}
        {mode === 'join-team' && (
          <div className="space-y-4">
            {selectedLeague && (
              <div className="bg-app-elevated rounded-xl p-3 text-center">
                <div className="text-label-tertiary text-xs">League</div>
                <div className="text-white font-semibold">{selectedLeague.name}</div>
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-label-secondary mb-3">
                Select a Team to Join
              </label>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {leagueTeams.length === 0 ? (
                  <p className="text-label-secondary text-center py-4 text-sm">
                    No teams in this league yet. Go back and create one!
                  </p>
                ) : (
                  leagueTeams.map((team: any) => (
                    <button
                      key={team.id}
                      onClick={() => handleJoinExistingTeam(team.id)}
                      disabled={loading}
                      className="w-full bg-app-elevated active:bg-app-tertiary disabled:opacity-50 text-left px-4 py-3.5 rounded-xl transition-colors"
                    >
                      <div className="flex justify-between items-center">
                        <div>
                          <div className="text-white font-medium">{team.name}</div>
                          <div className="text-label-secondary text-sm">
                            {Number(team.player_count) || 0} players
                          </div>
                        </div>
                        <div className="text-app-accent font-bold">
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
              className="w-full bg-app-elevated active:opacity-80 text-white font-semibold py-3.5 px-4 rounded-xl transition-opacity"
            >
              Back
            </button>
          </div>
        )}

        {/* Signup Step 2: Team Details */}
        {mode === 'signup-team' && (
          <div className="space-y-5">
            {selectedLeague && (
              <div className="bg-app-elevated rounded-xl p-3 text-center">
                <div className="text-label-tertiary text-xs">League</div>
                <div className="text-white font-semibold">{selectedLeague.name}</div>
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-label-secondary mb-2">
                Team Name
              </label>
              <input
                type="text"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="Enter team name"
                className="w-full px-4 py-3.5 bg-app-elevated text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-app-accent placeholder:text-label-tertiary"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-label-secondary mb-2">
                Teammates
              </label>
              {teammates.map((teammate, index) => (
                <div key={index} className="flex gap-2 mb-3">
                  <input
                    type="text"
                    value={teammate}
                    onChange={(e) => handleTeammateChange(index, e.target.value)}
                    placeholder={`Teammate ${index + 1}`}
                    className="flex-1 px-4 py-3.5 bg-app-elevated text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-app-accent placeholder:text-label-tertiary"
                  />
                  <button
                    onClick={() => handleRemoveTeammate(index)}
                    className="px-3.5 py-3.5 bg-app-elevated active:bg-app-red text-label-tertiary active:text-white rounded-xl transition-colors"
                  >
                    &times;
                  </button>
                </div>
              ))}
              <button
                onClick={handleAddTeammate}
                className="text-app-accent text-sm font-medium"
              >
                + Add Teammate
              </button>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setMode('team-choice')}
                className="flex-1 bg-app-elevated active:opacity-80 text-white font-semibold py-3.5 px-4 rounded-xl transition-opacity"
              >
                Back
              </button>
              <button
                onClick={handleSubmit}
                disabled={!teamName.trim() || loading}
                className="flex-1 bg-app-accent active:opacity-80 disabled:opacity-40 text-white font-semibold py-3.5 px-4 rounded-xl transition-opacity"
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
