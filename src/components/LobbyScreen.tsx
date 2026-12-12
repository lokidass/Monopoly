import React, { useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Check,
  Copy,
  Crown,
  Globe,
  Lock,
  Play,
  Settings,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { GameState, MapId, RoomSettings } from '@shared/types';
import { AvatarIcon } from './Icons';

interface LobbyScreenProps {
  state: GameState;
  myPlayerId: string;
  onLeave: () => void;
  onStartGame: () => void;
  onAddBot: () => void;
  onRemovePlayer: (id: string) => void;
  onUpdateSettings: (partial: Partial<RoomSettings> & { isPublic?: boolean }) => void;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  state,
  myPlayerId,
  onLeave,
  onStartGame,
  onAddBot,
  onRemovePlayer,
  onUpdateSettings,
}) => {
  const [copied, setCopied] = useState(false);
  const me = state.players.find((p) => p.id === myPlayerId);
  const isHost = Boolean(me?.isHost);
  const { settings } = state;

  const inviteUrl = `${window.location.origin}?room=${state.roomCode}`;

  const copyInvite = () => {
    navigator.clipboard.writeText(inviteUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="min-h-screen bg-[#0e0c18] text-white p-4 md:p-8 flex flex-col items-center justify-center">
      <div className="w-full max-w-5xl">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <button
            type="button"
            onClick={onLeave}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#171326] hover:bg-[#221d38] border border-violet-500/20 text-sm text-slate-300 cursor-pointer transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Leave Lobby
          </button>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#171326] border border-violet-500/25">
              {state.isPublic ? (
                <Globe className="w-4 h-4 text-sky-400" />
              ) : (
                <Lock className="w-4 h-4 text-violet-400" />
              )}
              <span className="text-xs text-slate-400">Room Code:</span>
              <span className="font-mono font-bold text-white tracking-wider">{state.roomCode}</span>
            </div>

            <button
              type="button"
              onClick={copyInvite}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-violet-600/20 hover:bg-violet-600/30 border border-violet-500/40 text-xs font-semibold text-violet-200 cursor-pointer transition"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Invite Link Copied!' : 'Copy Invite Link'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Players */}
          <div className="lg:col-span-5 bg-[#171326] border border-violet-500/20 rounded-2xl p-5 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">
                Commanders ({state.players.length}/{settings.maxPlayers})
              </h2>
              {isHost && state.players.length < settings.maxPlayers && (
                <button
                  type="button"
                  onClick={onAddBot}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-bold text-white cursor-pointer transition"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Add AI Bot
                </button>
              )}
            </div>

            <div className="space-y-2.5 flex-1">
              {state.players.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-[#0e0c18] border border-violet-500/20"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center shadow border border-white/20"
                      style={{ backgroundColor: p.color }}
                    >
                      <AvatarIcon avatar={p.avatar} className="w-4 h-4 text-white" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-sm text-white">{p.name}</span>
                        {p.id === myPlayerId && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-violet-500/25 text-violet-200 font-semibold">
                            YOU
                          </span>
                        )}
                        {p.isHost && (
                          <span title="Host">
                            <Crown className="w-3.5 h-3.5 text-amber-400" />
                          </span>
                        )}
                        {p.isBot && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/25 text-indigo-300 font-semibold">
                            <Bot className="w-3 h-3" /> AI
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-slate-400">
                        ${settings.startingCash.toLocaleString()} &bull; {settings.startingSupplies} Supplies
                      </span>
                    </div>
                  </div>

                  {isHost && p.id !== myPlayerId && (
                    <button
                      type="button"
                      onClick={() => onRemovePlayer(p.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-5 pt-4 border-t border-violet-500/15">
              {isHost ? (
                <button
                  type="button"
                  disabled={state.players.length < 2}
                  onClick={onStartGame}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 disabled:opacity-40 font-bold text-white shadow-lg shadow-violet-600/25 flex items-center justify-center gap-2 cursor-pointer transition"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {state.players.length < 2 ? 'Add an AI Bot or Invite a Player' : 'Start Campaign'}
                </button>
              ) : (
                <div className="text-center text-sm text-slate-400 py-2">
                  Waiting for host to launch the campaign...
                </div>
              )}
            </div>
          </div>

          {/* Campaign Settings */}
          <div className="lg:col-span-7 bg-[#171326] border border-violet-500/20 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Settings className="w-5 h-5 text-violet-400" />
                <h2 className="text-lg font-bold">Campaign Rules</h2>
              </div>
              {!isHost && <span className="text-xs text-slate-400">Host controls rules</span>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
              <div>
                <label className="block text-xs text-slate-400 mb-1.5 font-medium">Theater Map</label>
                <select
                  disabled={!isHost}
                  value={settings.mapId}
                  onChange={(e) => onUpdateSettings({ mapId: e.target.value as MapId })}
                  className="w-full bg-[#0e0c18] border border-violet-500/25 rounded-xl px-3 py-2 text-sm text-white disabled:opacity-60"
                >
                  <option value="classic_world">Classic World Theater</option>
                  <option value="us_tour">US Continental Theater</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1.5 font-medium">Starting Cash</label>
                <select
                  disabled={!isHost}
                  value={settings.startingCash}
                  onChange={(e) => onUpdateSettings({ startingCash: Number(e.target.value) })}
                  className="w-full bg-[#0e0c18] border border-violet-500/25 rounded-xl px-3 py-2 text-sm text-white disabled:opacity-60"
                >
                  {[1500, 1800, 2200, 3000].map((v) => (
                    <option key={v} value={v}>${v.toLocaleString()}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1.5 font-medium">Starting Supplies</label>
                <select
                  disabled={!isHost}
                  value={settings.startingSupplies}
                  onChange={(e) => onUpdateSettings({ startingSupplies: Number(e.target.value) })}
                  className="w-full bg-[#0e0c18] border border-violet-500/25 rounded-xl px-3 py-2 text-sm text-white disabled:opacity-60"
                >
                  {[60, 100, 150, 200].map((v) => (
                    <option key={v} value={v}>{v} Supplies</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1.5 font-medium">Domination Victory</label>
                <select
                  disabled={!isHost}
                  value={settings.dominationThreshold}
                  onChange={(e) => onUpdateSettings({ dominationThreshold: Number(e.target.value) })}
                  className="w-full bg-[#0e0c18] border border-violet-500/25 rounded-xl px-3 py-2 text-sm text-white disabled:opacity-60"
                >
                  <option value={12}>12 Territories</option>
                  <option value={14}>14 Territories (Default)</option>
                  <option value={18}>18 Territories</option>
                  <option value={0}>Elimination Only</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1.5 font-medium">Attacks Per Turn</label>
                <select
                  disabled={!isHost}
                  value={settings.maxAttacksPerTurn}
                  onChange={(e) => onUpdateSettings({ maxAttacksPerTurn: Number(e.target.value) })}
                  className="w-full bg-[#0e0c18] border border-violet-500/25 rounded-xl px-3 py-2 text-sm text-white disabled:opacity-60"
                >
                  <option value={1}>1 Attack / Turn</option>
                  <option value={2}>2 Attacks / Turn</option>
                  <option value={3}>3 Attacks / Turn</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1.5 font-medium">Turn Timer</label>
                <select
                  disabled={!isHost}
                  value={settings.turnTimerSeconds}
                  onChange={(e) => onUpdateSettings({ turnTimerSeconds: Number(e.target.value) })}
                  className="w-full bg-[#0e0c18] border border-violet-500/25 rounded-xl px-3 py-2 text-sm text-white disabled:opacity-60"
                >
                  <option value={0}>Unlimited</option>
                  <option value={45}>45 Seconds</option>
                  <option value={75}>75 Seconds</option>
                  <option value={120}>120 Seconds</option>
                </select>
              </div>
            </div>

            <div className="space-y-2.5">
              <RuleToggle
                label="2x Rent on Full-Set Territories"
                desc="Doubles base rent when controlling all cities in a region."
                checked={settings.doubleRentOnFullSet}
                disabled={!isHost}
                onChange={(v) => onUpdateSettings({ doubleRentOnFullSet: v })}
              />
              <RuleToggle
                label="Neutral Zone Pot"
                desc="War taxes, tariffs & sanctions pool into the Neutral Zone tile."
                checked={settings.vacationCash}
                disabled={!isHost}
                onChange={(v) => onUpdateSettings({ vacationCash: v })}
              />
              <RuleToggle
                label="Auction Unclaimed Territories"
                desc="Declining to buy triggers a live bidding war."
                checked={settings.auctionEnabled}
                disabled={!isHost}
                onChange={(v) => onUpdateSettings({ auctionEnabled: v })}
              />
              <RuleToggle
                label="Double Cash on START"
                desc="Landing directly on START grants 2x pass cash ($500)."
                checked={settings.doubleStartCash}
                disabled={!isHost}
                onChange={(v) => onUpdateSettings({ doubleStartCash: v })}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

function RuleToggle({
  label,
  desc,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  desc: string;
  checked: boolean;
  disabled: boolean;
  onChange: (val: boolean) => void;
}) {
  return (
    <label
      className={`flex items-center justify-between gap-4 p-3 rounded-xl bg-[#0e0c18]/80 border border-violet-500/15 ${
        disabled ? 'opacity-75' : 'cursor-pointer hover:border-violet-500/35'
      }`}
    >
      <div>
        <div className="text-sm font-semibold text-white">{label}</div>
        <div className="text-xs text-slate-400">{desc}</div>
      </div>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`w-11 h-6 rounded-full transition relative shrink-0 ${
          checked ? 'bg-violet-600' : 'bg-slate-700'
        } ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}
      >
        <span
          className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${
            checked ? 'left-5.5' : 'left-0.5'
          }`}
        />
      </button>
    </label>
  );
}
