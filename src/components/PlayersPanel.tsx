import React from 'react';
import {
  Bot,
  Crown,
  FileSignature,
  Handshake,
  Lock,
  Shield,
  Skull,
  Swords,
  Zap,
} from 'lucide-react';
import { GameState, UNIT_ORDER, UNIT_SPECS } from '@shared/types';
import { AvatarIcon } from './Icons';

interface PlayersPanelProps {
  state: GameState;
  myPlayerId: string;
  onHoverPlayer: (id: string | null) => void;
  onProposeAlliance: (id: string) => void;
  onOpenContractWith: (id: string) => void;
}

export const PlayersPanel: React.FC<PlayersPanelProps> = ({
  state,
  myPlayerId,
  onHoverPlayer,
  onProposeAlliance,
  onOpenContractWith,
}) => {
  const currentPlayer = state.players[state.currentTurnIndex];

  const getMilitaryPower = (playerId: string): number => {
    let power = 0;
    for (const prop of Object.values(state.properties)) {
      if (prop.ownerId !== playerId) continue;
      for (const k of UNIT_ORDER) {
        power += prop.units[k] * UNIT_SPECS[k].attack;
      }
      power += prop.buildings.fort * 4 + (prop.buildings.militaryBase ? 8 : 0);
    }
    return power;
  };

  const getMaintenance = (playerId: string): number => {
    let maint = 0;
    for (const prop of Object.values(state.properties)) {
      if (prop.ownerId !== playerId) continue;
      for (const k of UNIT_ORDER) {
        maint += prop.units[k] * UNIT_SPECS[k].maintenanceCost;
      }
    }
    return maint;
  };

  const isAllied = (a: string, b: string) =>
    state.alliances.some(
      (al) => (al.playerAId === a && al.playerBId === b) || (al.playerAId === b && al.playerBId === a)
    );

  const getCeasefireRounds = (a: string, b: string): number | null => {
    const cf = state.ceasefires.find(
      (c) =>
        c.roundsRemaining > 0 &&
        (c.playerBId === null ||
          (c.playerAId === a && c.playerBId === b) ||
          (c.playerAId === b && c.playerBId === a))
    );
    return cf ? cf.roundsRemaining : null;
  };

  return (
    <div className="bg-[#171326] border border-violet-500/20 rounded-2xl p-3.5 shadow-xl">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Commanders ({state.players.filter((p) => !p.bankrupt).length}/{state.players.length})
        </h3>
        <span className="text-[11px] text-slate-500">Hover to locate</span>
      </div>

      <div className="space-y-2">
        {state.players.map((p) => {
          const isTurn = !p.bankrupt && currentPlayer?.id === p.id && state.phase !== 'game_over';
          const propCount = Object.values(state.properties).filter((pr) => pr.ownerId === p.id).length;
          const milPower = p.bankrupt ? 0 : getMilitaryPower(p.id);
          const maint = p.bankrupt ? 0 : getMaintenance(p.id);
          const alliedWithMe = p.id !== myPlayerId && isAllied(myPlayerId, p.id);
          const ceasefireRounds = p.id !== myPlayerId ? getCeasefireRounds(myPlayerId, p.id) : null;

          return (
            <div
              key={p.id}
              onMouseEnter={() => onHoverPlayer(p.id)}
              onMouseLeave={() => onHoverPlayer(null)}
              className={`p-2.5 rounded-xl border transition ${
                p.bankrupt
                  ? 'bg-[#0e0c18]/50 border-slate-800 opacity-50'
                  : isTurn
                  ? 'bg-[#231d3b] border-violet-400/60 shadow-md shadow-violet-600/10'
                  : 'bg-[#0e0c18]/90 border-violet-500/15 hover:border-violet-400/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center border border-white/25 shrink-0 relative"
                    style={{ backgroundColor: p.color }}
                  >
                    <AvatarIcon avatar={p.avatar} className="w-4 h-4 text-white" />
                    {isTurn && (
                      <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-[#171326] animate-pulse" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1 flex-wrap">
                      <span className="text-sm font-bold text-white truncate">{p.name}</span>
                      {p.id === myPlayerId && (
                        <span className="text-[9px] px-1 rounded bg-violet-500/25 text-violet-200 font-bold">
                          YOU
                        </span>
                      )}
                      {p.isHost && <Crown className="w-3 h-3 text-amber-400 shrink-0" />}
                      {p.isBot && <Bot className="w-3 h-3 text-indigo-400 shrink-0" />}
                      {p.inPrison && !p.bankrupt && (
                        <span title="In Detention">
                          <Lock className="w-3 h-3 text-amber-400 shrink-0" />
                        </span>
                      )}
                      {p.bankrupt && <Skull className="w-3 h-3 text-rose-400 shrink-0" />}
                      {alliedWithMe && (
                        <span className="text-[9px] px-1.5 py-0.2 rounded bg-sky-500/20 text-sky-300 font-bold">
                          ALLY
                        </span>
                      )}
                      {ceasefireRounds !== null && (
                        <span className="inline-flex items-center gap-0.5 text-[9px] px-1.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                          <Shield className="w-2.5 h-2.5" /> {ceasefireRounds}R
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5 text-[11px] text-slate-400 mt-0.5">
                      <span>{propCount} ter</span>
                      <span className="inline-flex items-center gap-0.5 text-amber-300">
                        <Zap className="w-3 h-3" /> {p.supplies}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-rose-300">
                        <Swords className="w-3 h-3" /> {milPower}
                      </span>
                      {maint > 0 && (
                        <span className="text-slate-400" title="Military upkeep per turn">
                          -${maint}/t
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <div className="text-right">
                    <div className={`text-sm font-extrabold ${p.bankrupt ? 'text-rose-400' : 'text-emerald-400'}`}>
                      {p.bankrupt ? 'OUT' : `$${p.money.toLocaleString()}`}
                    </div>
                  </div>

                  {!p.bankrupt && p.id !== myPlayerId && state.phase !== 'game_over' && (
                    <div className="flex flex-col gap-1">
                      {!alliedWithMe && (
                        <button
                          type="button"
                          onClick={() => onProposeAlliance(p.id)}
                          title={`Propose Alliance with ${p.name}`}
                          className="p-1 rounded-md bg-sky-600/20 hover:bg-sky-600/40 text-sky-200 border border-sky-500/30 cursor-pointer"
                        >
                          <Handshake className="w-3 h-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenContractWith(p.id)}
                        title={`Draft Contract with ${p.name}`}
                        className="p-1 rounded-md bg-violet-600/20 hover:bg-violet-600/40 text-violet-200 border border-violet-500/30 cursor-pointer"
                      >
                        <FileSignature className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
