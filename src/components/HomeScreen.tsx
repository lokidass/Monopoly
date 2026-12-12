import React, { useState } from 'react';
import {
  Bot,
  Globe,
  Handshake,
  Lock,
  Play,
  RefreshCw,
  Shield,
  Swords,
  Users,
} from 'lucide-react';
import { PLAYER_COLORS, PlayerAvatarId, PublicRoomSummary } from '@shared/types';
import { AVATAR_OPTIONS, AvatarIcon } from './Icons';

interface HomeScreenProps {
  playerName: string;
  setPlayerName: (name: string) => void;
  avatar: PlayerAvatarId;
  setAvatar: (a: PlayerAvatarId) => void;
  color: string;
  setColor: (c: string) => void;
  publicRooms: PublicRoomSummary[];
  onCreateRoom: (opts: { isPublic: boolean; vsBotsCount?: number }) => void;
  onJoinRoom: (code: string) => void;
  onRefreshRooms: () => void;
  connected: boolean;
  connectionError: boolean;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  playerName,
  setPlayerName,
  avatar,
  setAvatar,
  color,
  setColor,
  publicRooms,
  onCreateRoom,
  onJoinRoom,
  onRefreshRooms,
  connected,
  connectionError,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [botCount, setBotCount] = useState(3);

  return (
    <div className="min-h-screen bg-[#0e0c18] text-white flex flex-col items-center justify-center p-4 md:p-8 relative overflow-hidden">
      <div className="pointer-events-none fixed -top-40 -left-40 w-[520px] h-[520px] rounded-full bg-violet-600/15 blur-[130px]" />
      <div className="pointer-events-none fixed -bottom-40 -right-40 w-[520px] h-[520px] rounded-full bg-amber-500/10 blur-[130px]" />

      {/* Header */}
      <div className="text-center mb-8 relative z-10 max-w-2xl">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-500/10 border border-violet-400/25 text-violet-300 text-xs font-semibold mb-3">
          <Swords className="w-3.5 h-3.5 text-amber-400" />
          Monopoly &times; Military Warfare &times; Diplomacy
        </div>
        <h1 className="text-5xl md:text-6xl font-extrabold tracking-tight bg-gradient-to-r from-white via-violet-200 to-amber-200 bg-clip-text text-transparent">
          DOMINION
        </h1>
        <p className="text-slate-400 mt-2 text-sm md:text-base">
          Claim global territories, build Bases &amp; Factories, deploy Tanks &amp; Artillery, sign binding Contracts, and broker Ceasefires.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 mt-4 text-xs text-slate-300">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#181428] border border-violet-500/20">
            <Swords className="w-3.5 h-3.5 text-rose-400" /> Infantry, Tanks &amp; Artillery
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#181428] border border-violet-500/20">
            <Handshake className="w-3.5 h-3.5 text-sky-400" /> Alliances &amp; Custom Contracts
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#181428] border border-violet-500/20">
            <Shield className="w-3.5 h-3.5 text-emerald-400" /> Ceasefire &amp; War Cards
          </span>
        </div>
      </div>

      {/* Main Grid */}
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 relative z-10">
        {/* Left Card */}
        <div className="lg:col-span-7 bg-[#171326]/95 border border-violet-500/25 rounded-2xl p-6 shadow-2xl backdrop-blur">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-bold text-white">Commander Profile</h2>
            <span
              title={connectionError ? 'Cannot reach the Socket.IO game server. Check the server logs. On Vercel, connect Upstash Redis and redeploy.' : undefined}
              className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full ${
                connected
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                  : connectionError
                    ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                    : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  connected ? 'bg-emerald-400 animate-pulse' : connectionError ? 'bg-rose-400' : 'bg-amber-400'
                }`}
              />
              {connected ? 'Command Server Online' : connectionError ? 'Command Server Offline' : 'Connecting...'}
            </span>
          </div>

          {connectionError && !connected && (
            <p className="text-xs text-rose-300/80 mb-4 -mt-2">
              Unable to reach the game server. On Vercel, connect an Upstash Redis database and redeploy; for split hosting, check VITE_SERVER_URL.
            </p>
          )}

          <div className="mb-5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Commander Name
            </label>
            <div className="flex items-center gap-3">
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 shadow-lg border border-white/20"
                style={{ backgroundColor: color }}
              >
                <AvatarIcon avatar={avatar} className="w-5 h-5 text-white" />
              </div>
              <input
                type="text"
                maxLength={18}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="Enter your callsign..."
                className="w-full bg-[#0e0c18] border border-violet-500/25 rounded-xl px-4 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-violet-400 transition"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Faction Color
              </label>
              <div className="flex flex-wrap gap-2">
                {PLAYER_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`w-7 h-7 rounded-full transition transform cursor-pointer ${
                      color === c ? 'ring-2 ring-white ring-offset-2 ring-offset-[#171326] scale-110' : 'opacity-75 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Emblem
              </label>
              <div className="flex flex-wrap gap-1.5">
                {AVATAR_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAvatar(opt.id)}
                    title={opt.label}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center border transition cursor-pointer ${
                      avatar === opt.id
                        ? 'bg-violet-600 border-violet-400 text-white shadow'
                        : 'bg-[#0e0c18] border-violet-500/20 text-slate-400 hover:text-white'
                    }`}
                  >
                    <AvatarIcon avatar={opt.id} className="w-4 h-4" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-[#0e0c18]/90 border border-violet-500/25 rounded-xl p-4 mb-4">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-2">
                <Bot className="w-5 h-5 text-violet-400" />
                <div>
                  <div className="text-sm font-bold text-white">Skirmish vs AI Commanders</div>
                  <div className="text-xs text-slate-400">Bots build bases, recruit armies, sign treaties &amp; wage war</div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 bg-[#171326] px-2.5 py-1 rounded-lg border border-violet-500/20">
                <span className="text-xs text-slate-400">Rivals:</span>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setBotCount(n)}
                    className={`w-6 h-6 rounded text-xs font-bold cursor-pointer transition ${
                      botCount === n ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              disabled={!connected}
              onClick={() => onCreateRoom({ isPublic: false, vsBotsCount: botCount })}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 disabled:opacity-50 font-bold text-white shadow-lg shadow-violet-600/25 flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              Launch Match vs {botCount} AI {botCount === 1 ? 'Commander' : 'Commanders'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              disabled={!connected}
              onClick={() => onCreateRoom({ isPublic: false })}
              className="py-3 px-4 rounded-xl bg-[#221d38] hover:bg-[#2c2648] border border-violet-500/30 font-semibold text-sm text-white flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
            >
              <Lock className="w-4 h-4 text-violet-400" />
              Create Private Room
            </button>
            <button
              type="button"
              disabled={!connected}
              onClick={() => onCreateRoom({ isPublic: true })}
              className="py-3 px-4 rounded-xl bg-[#221d38] hover:bg-[#2c2648] border border-indigo-500/30 font-semibold text-sm text-white flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
            >
              <Globe className="w-4 h-4 text-sky-400" />
              Create Public Room
            </button>
          </div>
        </div>

        {/* Right Card */}
        <div className="lg:col-span-5 bg-[#171326]/95 border border-violet-500/25 rounded-2xl p-6 shadow-2xl backdrop-blur flex flex-col">
          <h2 className="text-lg font-bold text-white mb-4">Join Campaign</h2>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (joinCode.trim()) onJoinRoom(joinCode.trim().toUpperCase());
            }}
            className="flex gap-2 mb-6"
          >
            <input
              type="text"
              maxLength={8}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="Room Code (e.g. AB12CD)"
              className="flex-1 bg-[#0e0c18] border border-violet-500/25 rounded-xl px-3.5 py-2.5 text-sm uppercase tracking-wider text-white placeholder-slate-500 focus:outline-none focus:border-violet-400"
            />
            <button
              type="submit"
              disabled={!connected || !joinCode.trim()}
              className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-40 font-semibold text-sm text-white transition cursor-pointer"
            >
              Join
            </button>
          </form>

          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              Public Campaigns ({publicRooms.length})
            </span>
            <button
              type="button"
              onClick={onRefreshRooms}
              className="text-xs text-violet-300 hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              Refresh
            </button>
          </div>

          <div className="flex-1 min-h-[180px] max-h-[280px] overflow-y-auto space-y-2 pr-1">
            {publicRooms.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-8 px-4 rounded-xl bg-[#0e0c18]/60 border border-dashed border-violet-500/20">
                <Globe className="w-7 h-7 text-slate-500 mb-2" />
                <p className="text-sm text-slate-400">No public campaigns active.</p>
                <p className="text-xs text-slate-500 mt-1">Create one or skirmish against AI Commanders!</p>
              </div>
            ) : (
              publicRooms.map((r) => (
                <div
                  key={r.roomCode}
                  className="flex items-center justify-between p-3 rounded-xl bg-[#0e0c18]/90 border border-violet-500/20 hover:border-violet-400/50 transition"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-white">{r.hostName}&apos;s Room</span>
                      <span className="text-[11px] px-1.5 py-0.5 rounded bg-violet-500/20 text-violet-300 font-mono">
                        {r.roomCode}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      {r.playerCount}/{r.maxPlayers} players &bull;{' '}
                      {r.mapId === 'us_tour' ? 'US Tour' : 'Classic World'} &bull;{' '}
                      <span className={r.phase === 'lobby' ? 'text-emerald-400' : 'text-amber-400'}>
                        {r.phase === 'lobby' ? 'Open' : 'Active'}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={r.phase !== 'lobby' || r.playerCount >= r.maxPlayers}
                    onClick={() => onJoinRoom(r.roomCode)}
                    className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-xs font-bold text-white cursor-pointer"
                  >
                    Join
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
