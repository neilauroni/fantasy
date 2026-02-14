'use client';

import { useState, useEffect, useRef } from 'react';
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

interface HappyHourEvent {
  id: number;
  league_id: number;
  multiplier: number;
  remaining_ms: number;
}

export default function ScorePage() {
  const router = useRouter();
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [playerName, setPlayerName] = useState('');
  const [stats, setStats] = useState<PlayerStats | null>(null);
  const [drinkHistory, setDrinkHistory] = useState<Drink[]>([]);
  const [loading, setLoading] = useState(false);
  const [playerNotFound, setPlayerNotFound] = useState(false);
  const [confirmDrink, setConfirmDrink] = useState<{ type: string; points: number; key: number } | null>(null);
  const toastTimeout = useRef<NodeJS.Timeout | null>(null);
  const [cooldown, setCooldown] = useState(false);
  const cooldownTimeout = useRef<NodeJS.Timeout | null>(null);

  // Happy Hour state
  const [happyHour, setHappyHour] = useState<HappyHourEvent | null>(null);
  const happyHourInterval = useRef<NodeJS.Timeout | null>(null);
  const countdownInterval = useRef<NodeJS.Timeout | null>(null);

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

    // Start happy hour polling
    const leagueId = localStorage.getItem('leagueId');
    if (leagueId) {
      checkHappyHour(leagueId);
      happyHourInterval.current = setInterval(() => checkHappyHour(leagueId), 10000);
    }

    return () => {
      if (happyHourInterval.current) clearInterval(happyHourInterval.current);
      if (countdownInterval.current) clearInterval(countdownInterval.current);
    };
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

  const multiplier = happyHour ? happyHour.multiplier : 1;

  const addDrink = async (drinkType: 'beer' | 'wine' | 'shot') => {
    if (!playerId) {
      alert('Please create a team first!');
      return;
    }
    if (cooldown) return;

    setLoading(true);
    setCooldown(true);
    if (cooldownTimeout.current) clearTimeout(cooldownTimeout.current);
    cooldownTimeout.current = setTimeout(() => setCooldown(false), 1500);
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
        const drink = await response.json();
        const actualPoints = drink.points;
        if (toastTimeout.current) clearTimeout(toastTimeout.current);
        setConfirmDrink({ type: drinkType, points: actualPoints, key: Date.now() });
        toastTimeout.current = setTimeout(() => setConfirmDrink(null), 1800);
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

  const checkHappyHour = async (leagueId: string) => {
    try {
      const response = await fetch(`/api/events/active?leagueId=${leagueId}`);
      const data = await response.json();
      if (data && data.remaining_ms > 0) {
        setHappyHour(data);
        // Start countdown timer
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
    wine: '🍸',
    shot: '🥃',
  };

  const drinkLabel: Record<string, string> = {
    beer: 'Beer/Seltzer',
    wine: 'Wine/Mixed Drink',
    shot: 'Shot',
  };

  // Drunk level effects based on drink count
  const totalDrinks = stats?.drink_count || 0;
  const drunkLevel = totalDrinks === 0 ? 0
    : totalDrinks <= 4 ? 1
    : totalDrinks <= 9 ? 2
    : totalDrinks <= 17 ? 3
    : 4;
  const drunkStatus = ['Sober', 'Buzzed', 'Tipsy', 'Drunk', 'Wasted'][drunkLevel];
  const drunkColor = ['text-gray-400', 'text-green-400', 'text-yellow-400', 'text-orange-400', 'text-red-400'][drunkLevel];
  const swayClass = ['', 'animate-sway-buzzed', 'animate-sway-tipsy', 'animate-sway-drunk', 'animate-sway-wasted-rainbow'][drunkLevel];
  const blurAmount = [0, 0, 0.4, 0.9, 0][drunkLevel];
  const hueRotate = [0, 0, 8, 25, 0][drunkLevel];
  const saturate = [1, 1, 1.1, 1.3, 1][drunkLevel];
  const brightness = [1, 1, 1, 0.95, 1][drunkLevel];

  return (
    <div className="min-h-screen bg-espn-darker overflow-hidden">
      {/* Drink Confirmation Toast */}
      {confirmDrink && (
        <div key={confirmDrink.key} className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
          <div className="animate-toast-life bg-espn-dark border-2 border-espn-green rounded-2xl px-10 py-8 shadow-2xl text-center">
            <div className="text-6xl mb-3">{drinkEmoji[confirmDrink.type]}</div>
            <div className="text-white font-bold text-xl mb-1">{drinkLabel[confirmDrink.type]}</div>
            <div className="text-espn-green font-black text-3xl">+{confirmDrink.points} pts</div>
          </div>
        </div>
      )}

      {/* Happy Hour Banner */}
      {happyHour && (
        <div className="animate-pulse-glow bg-gradient-to-r from-yellow-600 via-orange-500 to-yellow-600 text-white text-center py-3 px-4 font-bold shadow-lg">
          <div className="text-lg">HAPPY HOUR — {happyHour.multiplier}X POINTS</div>
          <div className="text-sm font-medium opacity-90">{formatCountdown(happyHour.remaining_ms)} remaining</div>
        </div>
      )}

      <div
        className={`max-w-2xl mx-auto p-4 ${swayClass}`}
        style={{
          filter: drunkLevel > 0 && drunkLevel < 4 ? `blur(${blurAmount}px) hue-rotate(${hueRotate}deg) saturate(${saturate}) brightness(${brightness})` : undefined,
          transition: 'filter 1s ease',
        }}
      >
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
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-white mb-1">{playerName || 'Loading...'}</h1>
              <p className="text-gray-400">{stats?.team_name || 'No team'}</p>
            </div>
            {stats && (
              <div className={`text-sm font-bold px-3 py-1 rounded-full border ${
                drunkLevel === 0 ? 'border-gray-600 text-gray-400' :
                drunkLevel === 1 ? 'border-green-600 text-green-400 bg-green-900/30' :
                drunkLevel === 2 ? 'border-yellow-600 text-yellow-400 bg-yellow-900/30' :
                drunkLevel === 3 ? 'border-orange-600 text-orange-400 bg-orange-900/30' :
                'border-red-600 text-red-400 bg-red-900/30'
              }`}>
                {drunkStatus}
              </div>
            )}
          </div>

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
              disabled={loading || !playerId || cooldown}
              className="relative overflow-hidden bg-espn-gray hover:bg-espn-lightgray disabled:cursor-not-allowed text-white font-bold py-4 px-4 rounded-lg transition-colors"
            >
              {cooldown && (
                <div className="absolute inset-0 bg-espn-green/20 animate-cooldown-fill rounded-lg" />
              )}
              <div className="relative">
                <div className="text-2xl mb-1">🍺</div>
                <div className="text-sm">Beer/Seltzer</div>
                <div className={`text-xs mt-1 ${multiplier > 1 ? 'text-yellow-400 font-bold' : 'text-espn-accent'}`}>
                  {multiplier > 1 ? `${1 * multiplier} pts (2X!)` : '1 pt'}
                </div>
              </div>
            </button>
            <button
              onClick={() => addDrink('wine')}
              disabled={loading || !playerId || cooldown}
              className="relative overflow-hidden bg-espn-gray hover:bg-espn-lightgray disabled:cursor-not-allowed text-white font-bold py-4 px-4 rounded-lg transition-colors"
            >
              {cooldown && (
                <div className="absolute inset-0 bg-espn-green/20 animate-cooldown-fill rounded-lg" />
              )}
              <div className="relative">
                <div className="text-2xl mb-1">🍸</div>
                <div className="text-sm">Wine/Mixed Drink</div>
                <div className={`text-xs mt-1 ${multiplier > 1 ? 'text-yellow-400 font-bold' : 'text-espn-accent'}`}>
                  {multiplier > 1 ? `${2 * multiplier} pts (2X!)` : '2 pts'}
                </div>
              </div>
            </button>
            <button
              onClick={() => addDrink('shot')}
              disabled={loading || !playerId || cooldown}
              className="relative overflow-hidden bg-espn-gray hover:bg-espn-lightgray disabled:cursor-not-allowed text-white font-bold py-4 px-4 rounded-lg transition-colors"
            >
              {cooldown && (
                <div className="absolute inset-0 bg-espn-green/20 animate-cooldown-fill rounded-lg" />
              )}
              <div className="relative">
                <div className="text-2xl mb-1">🥃</div>
                <div className="text-sm">Shot</div>
                <div className={`text-xs mt-1 ${multiplier > 1 ? 'text-yellow-400 font-bold' : 'text-espn-accent'}`}>
                  {multiplier > 1 ? `${3 * multiplier} pts (2X!)` : '3 pts'}
                </div>
              </div>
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
