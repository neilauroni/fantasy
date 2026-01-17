'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function SignupPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'choice' | 'login' | 'signup'>('choice');
  const [step, setStep] = useState<'name' | 'team'>('name');
  const [playerName, setPlayerName] = useState('');
  const [teamName, setTeamName] = useState('');
  const [teammates, setTeammates] = useState<string[]>(['']);
  const [loading, setLoading] = useState(false);
  const [existingPlayers, setExistingPlayers] = useState<any[]>([]);

  useEffect(() => {
    // Fetch existing players for login option
    const fetchPlayers = async () => {
      try {
        const response = await fetch('/api/players');
        const players = await response.json();
        setExistingPlayers(players);
      } catch (error) {
        console.error('Error fetching players:', error);
      }
    };
    fetchPlayers();
  }, []);

  const handleLogin = (player: any) => {
    localStorage.setItem('playerName', player.name);
    localStorage.setItem('playerId', player.id.toString());
    localStorage.setItem('teamId', player.team_id.toString());
    router.push('/dashboard');
  };

  const handleAddTeammate = () => {
    if (teammates.length < 2) {
      setTeammates([...teammates, '']);
    }
  };

  const handleTeammateChange = (index: number, value: string) => {
    const updated = [...teammates];
    updated[index] = value;
    setTeammates(updated);
  };

  const handleSubmit = async () => {
    setLoading(true);

    const allPlayers = [playerName, ...teammates.filter(t => t.trim())];

    if (allPlayers.length < 2) {
      alert('You need at least 2 players total (you + 1 teammate)');
      setLoading(false);
      return;
    }

    try {
      const response = await fetch('/api/teams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: teamName,
          players: allPlayers,
        }),
      });

      if (response.ok) {
        const team = await response.json();

        // Fetch the team details to get the players with their IDs
        const teamDetailsResponse = await fetch(`/api/teams/${team.id}`);
        const teamDetails = await teamDetailsResponse.json();

        console.log('Team created:', teamDetails);

        // Find the current player in the team
        const player = teamDetails.players?.find((p: any) => p.name === playerName);

        if (player) {
          console.log('Found player:', player);
          localStorage.setItem('playerName', playerName);
          localStorage.setItem('playerId', player.id.toString());
          localStorage.setItem('teamId', team.id);
        } else {
          console.warn('Player not found in team details, using fallback');
          // Save what we have and let the score page handle finding the player by name
          localStorage.setItem('playerName', playerName);
          localStorage.setItem('teamId', team.id);
        }

        router.push('/dashboard');
      } else {
        alert('Failed to create team');
      }
    } catch (error) {
      console.error('Error:', error);
      alert('An error occurred');
    }

    setLoading(false);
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

        {mode === 'choice' ? (
          <div className="space-y-4">
            <button
              onClick={() => setMode('login')}
              disabled={existingPlayers.length === 0}
              className="w-full bg-espn-accent hover:bg-orange-600 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-bold py-4 px-4 rounded-lg transition-colors"
            >
              {existingPlayers.length === 0 ? 'No Players Yet' : 'Login as Existing Player'}
            </button>
            <button
              onClick={() => setMode('signup')}
              className="w-full bg-espn-gray hover:bg-espn-lightgray text-white font-bold py-4 px-4 rounded-lg transition-colors"
            >
              Create New Team
            </button>
            <div className="mt-6 text-center">
              <button
                onClick={() => router.push('/dashboard')}
                className="text-gray-400 hover:text-white text-sm transition-colors"
              >
                View Leaderboard
              </button>
            </div>
          </div>
        ) : mode === 'login' ? (
          <div className="space-y-4">
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-300 mb-3">
                Select Your Name
              </label>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {existingPlayers.map((player) => (
                  <button
                    key={player.id}
                    onClick={() => handleLogin(player)}
                    className="w-full bg-espn-gray hover:bg-espn-lightgray text-left px-4 py-3 rounded-lg transition-colors group"
                  >
                    <div className="flex justify-between items-center">
                      <div>
                        <div className="text-white font-medium">{player.name}</div>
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
              onClick={() => setMode('choice')}
              className="w-full bg-espn-gray hover:bg-espn-lightgray text-white font-bold py-3 px-4 rounded-lg transition-colors"
            >
              Back
            </button>
          </div>
        ) : step === 'name' ? (
          <div className="space-y-6">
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
                onClick={() => setMode('choice')}
                className="flex-1 bg-espn-gray hover:bg-espn-lightgray text-white font-bold py-3 px-4 rounded-lg transition-colors"
              >
                Back
              </button>
              <button
                onClick={() => playerName.trim() && setStep('team')}
                disabled={!playerName.trim()}
                className="flex-1 bg-espn-accent hover:bg-orange-600 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-lg transition-colors"
              >
                Continue
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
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
                Teammates ({teammates.length}/2)
              </label>
              {teammates.map((teammate, index) => (
                <input
                  key={index}
                  type="text"
                  value={teammate}
                  onChange={(e) => handleTeammateChange(index, e.target.value)}
                  placeholder={`Teammate ${index + 1}`}
                  className="w-full px-4 py-3 bg-espn-gray text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-espn-accent mb-3"
                />
              ))}
              {teammates.length < 2 && (
                <button
                  onClick={handleAddTeammate}
                  className="text-espn-accent hover:text-orange-600 text-sm font-medium"
                >
                  + Add Teammate
                </button>
              )}
            </div>

            <div className="flex space-x-3">
              <button
                onClick={() => setStep('name')}
                className="flex-1 bg-espn-gray hover:bg-espn-lightgray text-white font-bold py-3 px-4 rounded-lg transition-colors"
              >
                Back
              </button>
              <button
                onClick={handleSubmit}
                disabled={!teamName.trim() || loading || teammates.filter(t => t.trim()).length < 1}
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
