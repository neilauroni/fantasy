'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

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
  | 'create-league';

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

  const [leagueName, setLeagueName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [leagueError, setLeagueError] = useState('');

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

  // Joining or creating a league now returns a `ready` state with an
  // account-linked free-agent player, so there is no second signup stage.
  const routeOnAuthState = (data: any) => {
    switch (data.state) {
      case 'ready':
        router.replace('/dashboard');
        return;

      case 'choose_league':
        setLeagueOptions(data.leagues || []);
        setMode('choose-league');
        setCheckingSession(false);
        return;

      case 'onboarding':
        setMode('league-choice');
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

  const handleSignOut = async () => {
    setLoading(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // sign out locally regardless
    }
    setLeagueOptions([]);
    setUsername('');
    setPassword('');
    setConfirmPassword('');
    setAuthError('');
    setLeagueError('');
    setInviteCode('');
    setLeagueName('');
    setMode('auth');
    setLoading(false);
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
        router.replace('/dashboard');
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
        routeOnAuthState(data);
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
    setLeagueError('');

    try {
      const response = await fetch('/api/leagues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: leagueName.trim() }),
      });
      const data = await response.json();

      if (response.ok) {
        routeOnAuthState(data);
      } else {
        setLeagueError(data.error || 'Failed to create league');
      }
    } catch {
      setLeagueError('An error occurred. Please try again.');
    }

    setLoading(false);
  };

  const goBackToLeagueChoice = () => {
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
                name="username"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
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
                name="password"
                autoComplete="current-password"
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
              className="w-full bg-app-accent active:opacity-80 disabled:opacity-40 text-app-ink font-semibold py-3.5 px-4 rounded-xl transition-opacity"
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
                name="username"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                value={username}
                onChange={e => { setUsername(e.target.value); setAuthError(''); }}
                placeholder="Choose a username"
                className="w-full px-4 py-3.5 bg-app-elevated text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-app-accent placeholder:text-label-tertiary"
              />
              <p className="text-label-tertiary text-xs mt-2">
                This is also how you&apos;ll appear on the leaderboard.
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-label-secondary mb-2">Password</label>
              <input
                type="password"
                name="new-password"
                autoComplete="new-password"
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
                name="confirm-password"
                autoComplete="new-password"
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
              className="w-full bg-app-green active:opacity-80 disabled:opacity-40 text-app-ink font-semibold py-3.5 px-4 rounded-xl transition-opacity"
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
                        <div className="text-label-secondary text-sm">{league.teamName || 'Free Agent'}</div>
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
              onClick={handleSignOut}
              disabled={loading}
              className="w-full bg-app-elevated active:opacity-80 disabled:opacity-40 text-label-secondary font-semibold py-3.5 px-4 rounded-xl transition-opacity"
            >
              Sign Out
            </button>
          </div>
        )}

        {/* League Choice */}
        {mode === 'league-choice' && (
          <div className="space-y-3">
            <p className="text-label-secondary text-sm text-center mb-3">
              Join or create a league to get started. You&apos;ll enter as a free
              agent and can be picked up by a team.
            </p>
            <button
              onClick={() => setMode('join-league')}
              className="w-full bg-app-elevated active:bg-app-tertiary text-white font-semibold py-3.5 px-4 rounded-xl transition-colors"
            >
              Join a League
            </button>
            <button
              onClick={() => setMode('create-league')}
              className="w-full bg-app-green active:opacity-80 text-app-ink font-semibold py-3.5 px-4 rounded-xl transition-opacity"
            >
              Create a League
            </button>
            {leagueOptions.length > 0 && (
              <button
                onClick={() => { setLeagueError(''); setMode('choose-league'); }}
                className="w-full bg-app-elevated active:opacity-80 text-label-secondary font-semibold py-3.5 px-4 rounded-xl transition-opacity"
              >
                Back to My Leagues
              </button>
            )}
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
                onKeyDown={(e) => e.key === 'Enter' && handleJoinLeague()}
                placeholder="e.g. ABC123"
                maxLength={6}
                autoComplete="off"
                autoCapitalize="characters"
                autoCorrect="off"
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
                className="flex-1 bg-app-accent active:opacity-80 disabled:opacity-40 text-app-ink font-semibold py-3.5 px-4 rounded-xl transition-opacity"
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
                onChange={(e) => { setLeagueName(e.target.value); setLeagueError(''); }}
                onKeyDown={(e) => e.key === 'Enter' && handleCreateLeague()}
                placeholder="Enter league name"
                className="w-full px-4 py-3.5 bg-app-elevated text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-app-accent placeholder:text-label-tertiary"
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
                onClick={handleCreateLeague}
                disabled={!leagueName.trim() || loading}
                className="flex-1 bg-app-green active:opacity-80 disabled:opacity-40 text-app-ink font-semibold py-3.5 px-4 rounded-xl transition-opacity"
              >
                {loading ? 'Creating...' : 'Create League'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
