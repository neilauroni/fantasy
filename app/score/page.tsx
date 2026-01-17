'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

interface Drink {
  id: number;
  drink_type: string;
  points: number;
  timestamp: string;
}

interface PlayerStats {
  total_points: number;
  drink_count: number;
  name: string;
  team_name: string;
}

export default function ScorePage() {
  const router = useRouter();
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [playerName, setPlayerName] = useState('');
  const [stats, setStats] = useState<PlayerStats | null>(null);
  const [drinkHistory, setDrinkHistory] = useState<Drink[]>([]);
  const [loading, setLoading] = useState(false);
  const [playerNotFound, setPlayerNotFound] = useState(false);

  useEffect(() => {
    const name = localStorage.getItem('playerName');
    if (!name) {
      router.push('/signup');
      return;
    }
    setPlayerName(name);

    // Check if we have a saved player ID
    const savedPlayerId = localStorage.getItem('playerId');
    if (savedPlayerId) {
      fetchPlayerById(savedPlayerId);
    } else {
      fetchPlayerData(name);
    }
  }, [router]);

  const fetchPlayerById = async (id: string) => {
    try {
      const response = await fetch(`/api/players/${id}`);
      if (response.ok) {
        const player = await response.json();
        setPlayerId(id);
        setPlayerNotFound(false);
        setStats({
          total_points: player.total_points,
          drink_count: player.drink_count,
          name: player.name,
          team_name: player.team_name,
        });

        const historyResponse = await fetch(`/api/drinks/${id}`);
        const history = await historyResponse.json();
        setDrinkHistory(history);
      } else {
        // Fallback to name search
        fetchPlayerData(playerName);
      }
    } catch (error) {
      console.error('Error fetching player by ID:', error);
      fetchPlayerData(playerName);
    }
  };

  const fetchPlayerData = async (name: string) => {
    try {
      const playersResponse = await fetch('/api/players');
      const players = await playersResponse.json();
      const player = players.find((p: any) => p.name === name);

      if (player) {
        setPlayerId(player.id.toString());
        setPlayerNotFound(false);
        localStorage.setItem('playerId', player.id.toString());
        setStats({
          total_points: player.total_points,
          drink_count: player.drink_count,
          name: player.name,
          team_name: player.team_name,
        });

        const historyResponse = await fetch(`/api/drinks/${player.id}`);
        const history = await historyResponse.json();
        setDrinkHistory(history);
      } else {
        setPlayerNotFound(true);
      }
    } catch (error) {
      console.error('Error fetching player data:', error);
    }
  };

  const addDrink = async (drinkType: 'beer' | 'wine' | 'shot') => {
    if (!playerId) {
      alert('Please create a team first!');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/drinks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          player_id: playerId,
          drink_type: drinkType,
        }),
      });

      if (response.ok) {
        // Refresh using player ID for accuracy
        await fetchPlayerById(playerId);
      }
    } catch (error) {
      console.error('Error adding drink:', error);
    }
    setLoading(false);
  };

  const deleteDrink = async (drinkId: number) => {
    if (!confirm('Are you sure you want to remove this drink?')) {
      return;
    }

    try {
      const response = await fetch(`/api/drinks?id=${drinkId}`, {
        method: 'DELETE',
      });

      if (response.ok && playerId) {
        await fetchPlayerById(playerId);
      }
    } catch (error) {
      console.error('Error deleting drink:', error);
    }
  };

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  const drinkEmoji: Record<string, string> = {
    beer: '🍺',
    wine: '🍷',
    shot: '🥃',
  };

  return (
    <div className="min-h-screen bg-espn-darker">
      <div className="max-w-2xl mx-auto p-4">
        {/* Player Not Found Warning */}
        {playerNotFound && (
          <div className="bg-yellow-900 border border-yellow-600 rounded-lg p-4 mb-6">
            <p className="text-yellow-200 font-bold mb-2">Player Not Found</p>
            <p className="text-yellow-300 text-sm mb-3">
              No player named &quot;{playerName}&quot; was found. Please create a team first.
            </p>
            <button
              onClick={() => router.push('/signup')}
              className="bg-espn-accent hover:bg-orange-600 text-white font-bold py-2 px-4 rounded-lg transition-colors text-sm"
            >
              Create Team
            </button>
          </div>
        )}

        {/* Header */}
        <div className="bg-espn-dark rounded-lg p-6 mb-6 shadow-xl">
          <h1 className="text-2xl font-bold text-white mb-1">{playerName || 'Loading...'}</h1>
          <p className="text-gray-400">{stats?.team_name || 'No team'}</p>

          <div className="grid grid-cols-2 gap-4 mt-6">
            <div className="bg-espn-gray rounded-lg p-4 text-center">
              <div className="text-3xl font-bold text-espn-accent">
                {stats?.total_points || 0}
              </div>
              <div className="text-sm text-gray-400 mt-1">Total Points</div>
            </div>
            <div className="bg-espn-gray rounded-lg p-4 text-center">
              <div className="text-3xl font-bold text-espn-blue">
                {stats?.drink_count || 0}
              </div>
              <div className="text-sm text-gray-400 mt-1">Total Drinks</div>
            </div>
          </div>
        </div>

        {/* Quick Add Buttons */}
        <div className="bg-espn-dark rounded-lg p-6 mb-6 shadow-xl">
          <h2 className="text-lg font-bold text-white mb-4">Add Drink</h2>
          {!playerId && !playerNotFound && (
            <p className="text-gray-400 text-sm mb-4">Loading player data...</p>
          )}
          <div className="grid grid-cols-3 gap-3">
            <button
              onClick={() => addDrink('beer')}
              disabled={loading || !playerId}
              className="bg-espn-gray hover:bg-espn-lightgray disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-4 px-4 rounded-lg transition-colors"
            >
              <div className="text-2xl mb-1">🍺</div>
              <div className="text-sm">Beer/Seltzer</div>
              <div className="text-xs text-espn-accent mt-1">1 pt</div>
            </button>
            <button
              onClick={() => addDrink('wine')}
              disabled={loading || !playerId}
              className="bg-espn-gray hover:bg-espn-lightgray disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-4 px-4 rounded-lg transition-colors"
            >
              <div className="text-2xl mb-1">🍷</div>
              <div className="text-sm">Wine</div>
              <div className="text-xs text-espn-accent mt-1">2 pts</div>
            </button>
            <button
              onClick={() => addDrink('shot')}
              disabled={loading || !playerId}
              className="bg-espn-gray hover:bg-espn-lightgray disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-4 px-4 rounded-lg transition-colors"
            >
              <div className="text-2xl mb-1">🥃</div>
              <div className="text-sm">Shot</div>
              <div className="text-xs text-espn-accent mt-1">3 pts</div>
            </button>
          </div>
        </div>

        {/* Drink History */}
        <div className="bg-espn-dark rounded-lg p-6 shadow-xl">
          <h2 className="text-lg font-bold text-white mb-4">Recent Drinks</h2>
          {drinkHistory.length === 0 ? (
            <p className="text-gray-400 text-center py-8">No drinks yet. Add your first drink above!</p>
          ) : (
            <div className="space-y-2">
              {drinkHistory.map((drink) => (
                <div
                  key={drink.id}
                  className="bg-espn-gray rounded-lg p-3 flex items-center justify-between group"
                >
                  <div className="flex items-center space-x-3">
                    <span className="text-2xl">{drinkEmoji[drink.drink_type]}</span>
                    <div>
                      <div className="text-white font-medium capitalize">
                        {drink.drink_type}
                      </div>
                      <div className="text-xs text-gray-400">
                        {formatTime(drink.timestamp)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center space-x-3">
                    <div className="text-espn-accent font-bold">
                      +{drink.points}
                    </div>
                    <button
                      onClick={() => deleteDrink(drink.id)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity text-red-400 hover:text-red-300 text-sm font-medium"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Navigation */}
        <button
          onClick={() => router.push('/dashboard')}
          className="w-full mt-6 bg-espn-gray hover:bg-espn-lightgray text-white font-bold py-3 px-4 rounded-lg transition-colors"
        >
          View Leaderboard
        </button>
      </div>
    </div>
  );
}
