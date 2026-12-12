import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BadgeDollarSign,
  Briefcase,
  Castle,
  Droplets,
  Factory,
  Gavel,
  Handshake,
  Lock,
  Palmtree,
  Plane,
  Shield,
  ShieldAlert,
  Star,
  Swords,
  Zap,
} from 'lucide-react';
import { COLOR_GROUP_HEX, getBoardTiles } from '@shared/board';
import { GameState, PlayerState, TileData, UNIT_ORDER } from '@shared/types';
import { AvatarIcon, CountryFlag } from './Icons';

interface BoardProps {
  state: GameState;
  myPlayerId: string;
  hoveredPlayerId: string | null;
  onSelectTile: (tile: TileData) => void;
  onRollDice: () => void;
  onPayBail: () => void;
  onBuyProperty: () => void;
  onPassProperty: () => void;
  onAuctionBid: (amount: number) => void;
  onAuctionPass: () => void;
  onPayDebt: () => void;
  onDeclareBankruptcy: () => void;
  onEndTurn: () => void;
}

function getGridPlacement(index: number): { col: number; row: number; side: 'corner' | 'bottom' | 'left' | 'top' | 'right' } {
  if (index === 0) return { col: 11, row: 11, side: 'corner' };
  if (index >= 1 && index <= 9) return { col: 11 - index, row: 11, side: 'bottom' };
  if (index === 10) return { col: 1, row: 11, side: 'corner' };
  if (index >= 11 && index <= 19) return { col: 1, row: 21 - index, side: 'left' };
  if (index === 20) return { col: 1, row: 1, side: 'corner' };
  if (index >= 21 && index <= 29) return { col: index - 19, row: 1, side: 'top' };
  if (index === 30) return { col: 11, row: 1, side: 'corner' };
  return { col: 11, row: index - 29, side: 'right' };
}

function DiceFace({ value, rolling }: { value: number; rolling: boolean }) {
  const pips: Record<number, number[]> = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };
  const active = pips[value] ?? [4];

  return (
    <div
      className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white text-[#110f1b] shadow-lg shadow-black/40 border border-slate-200 grid grid-cols-3 grid-rows-3 p-1.5 gap-0.5 ${
        rolling ? 'animate-dice-roll' : ''
      }`}
    >
      {Array.from({ length: 9 }).map((_, i) => (
        <div key={i} className="flex items-center justify-center">
          {active.includes(i) && <span className="w-2 h-2 rounded-full bg-[#1b1630]" />}
        </div>
      ))}
    </div>
  );
}

export const Board: React.FC<BoardProps> = ({
  state,
  myPlayerId,
  hoveredPlayerId,
  onSelectTile,
  onRollDice,
  onPayBail,
  onBuyProperty,
  onPassProperty,
  onAuctionBid,
  onAuctionPass,
  onPayDebt,
  onDeclareBankruptcy,
  onEndTurn,
}) => {
  const tiles = getBoardTiles(state.settings.mapId);
  const currentPlayer = state.players[state.currentTurnIndex];
  const isMyTurn = currentPlayer?.id === myPlayerId;
  const me = state.players.find((p) => p.id === myPlayerId);

  const [displayPos, setDisplayPos] = useState<Record<string, number>>({});
  const [hoppingIds, setHoppingIds] = useState<Record<string, boolean>>({});
  const [nowMs, setNowMs] = useState(Date.now());
  const [diceAnimKey, setDiceAnimKey] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (state.lastDice) setDiceAnimKey((k) => k + 1);
  }, [state.lastDice?.[0], state.lastDice?.[1], state.turnCount, state.hasRolledThisTurn]);

  useEffect(() => {
    const timer = setInterval(() => {
      setDisplayPos((prev) => {
        let changed = false;
        const next = { ...prev };
        const newlyHopping: Record<string, boolean> = {};

        for (const p of state.players) {
          const cur = prev[p.id];
          if (cur === undefined) {
            next[p.id] = p.position;
            changed = true;
          } else if (cur !== p.position) {
            const forwardDist = (p.position - cur + 40) % 40;
            if (p.inPrison && p.position === 10) {
              next[p.id] = 10;
            } else if (forwardDist <= 14) {
              next[p.id] = (cur + 1) % 40;
            } else {
              next[p.id] = p.position;
            }
            newlyHopping[p.id] = true;
            changed = true;
          }
        }
        if (Object.keys(newlyHopping).length > 0) {
          setHoppingIds(newlyHopping);
          setTimeout(() => setHoppingIds({}), 160);
        }
        return changed ? next : prev;
      });
    }, 90);
    return () => clearInterval(timer);
  }, [state.players]);

  const playersAtTile = (tileIdx: number): PlayerState[] =>
    state.players.filter((p) => !p.bankrupt && (displayPos[p.id] ?? p.position) === tileIdx);

  const currentTile = currentPlayer ? tiles[currentPlayer.position] : undefined;
  const turnSecondsLeft = state.turnEndsAt ? Math.max(0, Math.ceil((state.turnEndsAt - nowMs) / 1000)) : null;
  const auctionSecondsLeft = state.auction ? Math.max(0, Math.ceil((state.auction.endsAt - nowMs) / 1000)) : 0;

  return (
    <div className="w-full max-w-[780px] aspect-square mx-auto bg-[#141122] border border-violet-500/30 rounded-2xl p-1.5 sm:p-2 shadow-2xl shadow-black/60 select-none">
      <div
        className="w-full h-full grid gap-[2px] sm:gap-[3px]"
        style={{
          gridTemplateColumns: '1.48fr repeat(9, 1fr) 1.48fr',
          gridTemplateRows: '1.48fr repeat(9, 1fr) 1.48fr',
        }}
      >
        {tiles.map((tile) => {
          const { col, row, side } = getGridPlacement(tile.index);
          const prop = state.properties[tile.index];
          const owner = prop?.ownerId ? state.players.find((p) => p.id === prop.ownerId) : undefined;
          const isHoveredOwner = Boolean(hoveredPlayerId && owner?.id === hoveredPlayerId);
          const tokens = playersAtTile(tile.index);
          const groupColor = tile.colorGroup ? COLOR_GROUP_HEX[tile.colorGroup].bg : undefined;
          const unitTotal = prop
            ? UNIT_ORDER.reduce((sum, k) => sum + prop.units[k], 0)
            : 0;

          return (
            <button
              key={tile.index}
              type="button"
              onClick={() => onSelectTile(tile)}
              style={{
                gridColumn: col,
                gridRow: row,
                boxShadow: isHoveredOwner
                  ? `0 0 0 2px ${owner?.color}, 0 0 14px ${owner?.color}`
                  : undefined,
              }}
              className={`relative rounded-[6px] sm:rounded-lg overflow-hidden flex flex-col justify-between text-left transition cursor-pointer ${
                tile.type === 'start' || tile.type === 'vacation' || tile.type === 'prison' || tile.type === 'go_to_prison'
                  ? 'bg-[#201b36] hover:bg-[#2a2346]'
                  : 'bg-[#1a162b] hover:bg-[#241f3b]'
              } ${
                isHoveredOwner
                  ? 'z-20 scale-[1.03]'
                  : 'border border-violet-500/15 hover:border-violet-400/50'
              } ${prop?.mortgaged ? 'opacity-65' : ''}`}
            >
              {/* Color Strip + Strategic Building Icons */}
              {groupColor && (
                <div
                  className={`flex items-center justify-center gap-0.5 shrink-0 ${
                    side === 'bottom'
                      ? 'h-[19%] w-full'
                      : side === 'top'
                      ? 'h-[19%] w-full order-last'
                      : side === 'left'
                      ? 'w-[19%] h-full absolute right-0 top-0 bottom-0 flex-col'
                      : 'w-[19%] h-full absolute left-0 top-0 bottom-0 flex-col'
                  }`}
                  style={{ backgroundColor: groupColor }}
                >
                  {prop && prop.buildings.houses > 0 && prop.buildings.houses < 5 &&
                    Array.from({ length: prop.buildings.houses }).map((_, idx) => (
                      <span
                        key={idx}
                        className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-[2px] bg-emerald-300 border border-emerald-950 shadow-sm"
                        title="House"
                      />
                    ))}
                  {prop && prop.buildings.houses === 5 && (
                    <span
                      className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-[2px] bg-rose-500 border border-white shadow-sm"
                      title="Hotel"
                    />
                  )}
                  {prop?.buildings.militaryBase && (
                    <Star className="w-2.5 h-2.5 text-amber-200 fill-amber-300 drop-shadow" />
                  )}
                  {prop && prop.buildings.fort > 0 && (
                    <Castle className="w-2.5 h-2.5 text-sky-100 drop-shadow" />
                  )}
                  {prop && prop.buildings.factory > 0 && (
                    <Factory className="w-2.5 h-2.5 text-orange-100 drop-shadow" />
                  )}
                  {prop && prop.buildings.commercial > 0 && (
                    <Briefcase className="w-2.5 h-2.5 text-emerald-100 drop-shadow" />
                  )}
                </div>
              )}

              {/* Owner Strip Dot */}
              {owner && (
                <div
                  className="absolute bottom-0.5 right-0.5 w-2.5 h-2.5 rounded-full border border-white/80 shadow z-10"
                  style={{ backgroundColor: owner.color }}
                  title={`Controlled by ${owner.name}`}
                />
              )}

              {/* Garrison Unit Count Pill */}
              {unitTotal > 0 && (
                <div className="absolute top-0.5 left-0.5 z-10 px-1 rounded bg-black/75 border border-white/15 text-[7px] sm:text-[8px] font-extrabold text-amber-300 flex items-center gap-0.5">
                  <Swords className="w-2 h-2 text-rose-400" />
                  {unitTotal}
                </div>
              )}

              {prop?.mortgaged && (
                <div className="absolute inset-0 bg-slate-950/55 flex items-center justify-center z-10 pointer-events-none">
                  <span className="text-[7px] sm:text-[8px] font-black text-rose-300 bg-rose-950/90 px-1 rounded border border-rose-500/40 -rotate-12">
                    MORT
                  </span>
                </div>
              )}

              <TileInnerContent tile={tile} side={side} vacationPot={state.vacationPot} showPot={state.settings.vacationCash} />

              {tokens.length > 0 && (
                <div className="absolute inset-0 flex flex-wrap items-center justify-center gap-0.5 p-0.5 pointer-events-none z-20">
                  {tokens.map((p) => (
                    <div
                      key={p.id}
                      className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full flex items-center justify-center border-2 border-white shadow-md ${
                        hoppingIds[p.id] ? 'animate-token-hop' : ''
                      } ${p.id === currentPlayer?.id ? 'ring-2 ring-amber-300/80' : ''}`}
                      style={{ backgroundColor: p.color }}
                    >
                      <AvatarIcon avatar={p.avatar} className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-white" />
                    </div>
                  ))}
                </div>
              )}
            </button>
          );
        })}

        {/* CENTER COMMAND ARENA */}
        <div
          style={{ gridColumn: '2 / 11', gridRow: '2 / 11' }}
          className="rounded-xl bg-[#110e1e]/95 border border-violet-500/20 p-2.5 sm:p-4 flex flex-col justify-between relative overflow-hidden"
        >
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.035]">
            <span className="text-5xl sm:text-6xl font-black tracking-widest -rotate-12">DOMINION</span>
          </div>

          {/* Top Turn & Ceasefire Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 relative z-10">
            <div className="flex items-center gap-2 min-w-0">
              {currentPlayer && (
                <>
                  <div
                    className="w-7 h-7 rounded-lg flex items-center justify-center border border-white/25 shrink-0"
                    style={{ backgroundColor: currentPlayer.color }}
                  >
                    <AvatarIcon avatar={currentPlayer.avatar} className="w-3.5 h-3.5 text-white" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-white truncate">
                      {isMyTurn ? 'Your Turn!' : `${currentPlayer.name}'s Turn`}
                    </div>
                    <div className="text-[10px] sm:text-xs text-slate-400">
                      Round {state.roundNumber} &bull; Attacks {currentPlayer.attacksUsedThisTurn}/{state.settings.maxAttacksPerTurn}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {state.ceasefires.length > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-[10px] font-bold text-emerald-300">
                  <Shield className="w-3 h-3" />
                  {state.ceasefires.length} Ceasefire{state.ceasefires.length > 1 ? 's' : ''}
                </span>
              )}
              {turnSecondsLeft !== null && (
                <div
                  className={`px-2.5 py-1 rounded-full text-xs font-bold border ${
                    turnSecondsLeft <= 10
                      ? 'bg-rose-500/20 text-rose-300 border-rose-500/40 animate-pulse'
                      : 'bg-violet-500/15 text-violet-200 border-violet-500/30'
                  }`}
                >
                  {turnSecondsLeft}s
                </div>
              )}
            </div>
          </div>

          {/* Center Interactive Zone */}
          <div className="flex-1 flex flex-col items-center justify-center gap-2 my-1.5 relative z-10">
            {/* Latest Combat Flash */}
            {state.lastCombat && state.phase !== 'auction' && (
              <div
                className={`w-full max-w-sm rounded-xl px-3 py-1.5 border text-center text-[11px] ${
                  state.lastCombat.territoryCaptured
                    ? 'bg-rose-500/15 border-rose-400/40 text-rose-100'
                    : 'bg-slate-800/70 border-slate-600/40 text-slate-200'
                }`}
              >
                <span className="font-bold">
                  {state.players.find((p) => p.id === state.lastCombat!.attackerId)?.name} ({state.lastCombat.attackScore})
                </span>{' '}
                vs{' '}
                <span className="font-bold">
                  {state.players.find((p) => p.id === state.lastCombat!.defenderId)?.name} ({state.lastCombat.defenseScore})
                </span>{' '}
                at <strong>{tiles[state.lastCombat.targetTileIndex]?.name}</strong> &rarr;{' '}
                <span className={state.lastCombat.territoryCaptured ? 'text-amber-300 font-bold' : 'text-sky-300 font-semibold'}>
                  {state.lastCombat.territoryCaptured ? 'CAPTURED!' : state.lastCombat.attackerWon ? 'Garrison Weakened' : 'Repelled'}
                </span>
              </div>
            )}

            {/* Last Card Banner */}
            {state.lastCard && state.phase !== 'auction' && (
              <div
                className={`w-full max-w-sm rounded-xl px-3 py-1.5 border text-center ${
                  state.lastCard.category === 'ceasefire'
                    ? 'bg-emerald-500/10 border-emerald-400/35 text-emerald-100'
                    : state.lastCard.deck === 'war_chest'
                    ? 'bg-amber-500/10 border-amber-400/30 text-amber-100'
                    : 'bg-sky-500/10 border-sky-400/30 text-sky-100'
                }`}
              >
                <div className="text-[10px] uppercase tracking-wider font-bold opacity-85">
                  {state.lastCard.addedToHand ? 'Added to Hand' : 'Converted'} &bull; {state.lastCard.title}
                </div>
                <div className="text-[11px] opacity-90 line-clamp-1">{state.lastCard.description}</div>
              </div>
            )}

            {/* Auction OR Turn Controls */}
            {state.phase === 'auction' && state.auction ? (
              <AuctionBox
                state={state}
                myPlayerId={myPlayerId}
                secondsLeft={auctionSecondsLeft}
                onBid={onAuctionBid}
                onPass={onAuctionPass}
              />
            ) : (
              <>
                {state.lastDice && (
                  <div key={diceAnimKey} className="flex items-center gap-3 my-0.5">
                    <DiceFace value={state.lastDice[0]} rolling={true} />
                    <DiceFace value={state.lastDice[1]} rolling={true} />
                  </div>
                )}

                {state.phase === 'rolling' && isMyTurn && me && (
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={onRollDice}
                      className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 font-bold text-sm text-white shadow-lg shadow-violet-600/30 cursor-pointer transition transform active:scale-95"
                    >
                      {me.inPrison ? `Roll Doubles (${me.prisonTurns}/3)` : 'Roll Dice'}
                    </button>
                    {me.inPrison && (
                      <button
                        type="button"
                        disabled={me.money < 50}
                        onClick={onPayBail}
                        className="px-3.5 py-2.5 rounded-xl bg-amber-600/20 hover:bg-amber-600/35 disabled:opacity-40 border border-amber-500/40 text-xs font-bold text-amber-200 cursor-pointer transition"
                      >
                        Pay $50 Bail
                      </button>
                    )}
                  </div>
                )}

                {state.phase === 'awaiting_buy' && currentTile && (
                  <div className="w-full max-w-xs bg-[#1c1733] border border-violet-500/35 rounded-xl p-3 text-center shadow-xl">
                    <div className="flex items-center justify-center gap-2 mb-1">
                      <CountryFlag code={currentTile.countryCode} />
                      <span className="font-bold text-sm text-white">{currentTile.name}</span>
                    </div>
                    <div className="text-xs text-slate-300 mb-3">
                      Cost: <span className="text-emerald-400 font-bold">${currentTile.price}</span>{' '}
                      <span className="text-[10px] text-slate-400">(Build Houses to recruit troops)</span>
                    </div>
                    {isMyTurn ? (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={!me || me.money < (currentTile.price ?? 0)}
                          onClick={onBuyProperty}
                          className="flex-1 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 font-bold text-xs text-white cursor-pointer transition"
                        >
                          Claim ${currentTile.price}
                        </button>
                        <button
                          type="button"
                          onClick={onPassProperty}
                          className="flex-1 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 font-bold text-xs text-white cursor-pointer transition"
                        >
                          {state.settings.auctionEnabled ? 'Auction' : 'Pass'}
                        </button>
                      </div>
                    ) : (
                      <div className="text-xs text-slate-400">
                        {currentPlayer?.name} is deciding whether to claim {currentTile.name}...
                      </div>
                    )}
                  </div>
                )}

                {state.phase === 'paying_debt' && state.pendingDebt && (
                  <div className="w-full max-w-xs bg-rose-950/60 border border-rose-500/40 rounded-xl p-3 text-center">
                    <div className="flex items-center justify-center gap-1.5 text-rose-300 font-bold text-xs mb-1">
                      <AlertTriangle className="w-4 h-4" />
                      Debt Due: ${state.pendingDebt.amount}
                    </div>
                    <div className="text-[11px] text-rose-200/80 mb-2.5">{state.pendingDebt.reason}</div>
                    {state.pendingDebt.playerId === myPlayerId && me ? (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={me.money < state.pendingDebt.amount}
                          onClick={onPayDebt}
                          className="flex-1 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 font-bold text-xs text-white cursor-pointer"
                        >
                          Pay ${state.pendingDebt.amount}
                        </button>
                        <button
                          type="button"
                          onClick={onDeclareBankruptcy}
                          className="px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 font-bold text-xs text-white cursor-pointer"
                        >
                          Surrender
                        </button>
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-300">Waiting for debtor to settle funds...</div>
                    )}
                  </div>
                )}

                {state.phase === 'turn_end' && isMyTurn && (
                  <div className="text-center space-y-1.5">
                    <button
                      type="button"
                      onClick={onEndTurn}
                      className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 font-bold text-sm text-white shadow-lg cursor-pointer transition"
                    >
                      End Turn
                    </button>
                    <div className="text-[10px] text-slate-400">
                      Build upgrades, recruit troops, attack, or sign treaties before ending turn
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Activity Log */}
          <div className="h-24 sm:h-28 bg-[#0c0a16]/90 border border-violet-500/15 rounded-xl p-2 overflow-y-auto space-y-1 relative z-10">
            {[...state.logs].reverse().slice(0, 30).map((log) => (
              <div key={log.id} className="text-[11px] leading-tight text-slate-300 flex items-start gap-1.5">
                <span
                  className={`w-1.5 h-1.5 rounded-full mt-1 shrink-0 ${
                    log.type === 'buy'
                      ? 'bg-emerald-400'
                      : log.type === 'rent'
                      ? 'bg-rose-400'
                      : log.type === 'military'
                      ? 'bg-red-500'
                      : log.type === 'ceasefire'
                      ? 'bg-teal-400'
                      : log.type === 'diplomacy'
                      ? 'bg-sky-400'
                      : log.type === 'card'
                      ? 'bg-amber-400'
                      : 'bg-violet-400'
                  }`}
                />
                <span>{log.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

function TileInnerContent({
  tile,
  side,
  vacationPot,
  showPot,
}: {
  tile: TileData;
  side: 'corner' | 'bottom' | 'left' | 'top' | 'right';
  vacationPot: number;
  showPot: boolean;
}) {
  if (tile.type === 'start') {
    return (
      <div className="h-full w-full flex flex-col items-center justify-center p-1 text-center">
        <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-400 -rotate-180 mb-0.5" />
        <span className="text-[9px] sm:text-xs font-black text-emerald-300">START</span>
        <span className="text-[7px] sm:text-[8.5px] text-slate-400">+$250 / +40⚡</span>
      </div>
    );
  }
  if (tile.type === 'prison') {
    return (
      <div className="h-full w-full flex flex-col items-center justify-center p-1 text-center">
        <Lock className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400 mb-0.5" />
        <span className="text-[8px] sm:text-[10px] font-extrabold text-amber-200 leading-tight">DETENTION</span>
        <span className="text-[7px] sm:text-[8px] text-slate-400">Visiting</span>
      </div>
    );
  }
  if (tile.type === 'vacation') {
    return (
      <div className="h-full w-full flex flex-col items-center justify-center p-1 text-center">
        <Palmtree className="w-4 h-4 sm:w-5 sm:h-5 text-sky-400 mb-0.5" />
        <span className="text-[8px] sm:text-[9.5px] font-extrabold text-sky-200 leading-tight">NEUTRAL</span>
        {showPot && vacationPot > 0 && (
          <span className="text-[8px] sm:text-[10px] font-bold text-emerald-400 mt-0.5">${vacationPot}</span>
        )}
      </div>
    );
  }
  if (tile.type === 'go_to_prison') {
    return (
      <div className="h-full w-full flex flex-col items-center justify-center p-1 text-center">
        <ShieldAlert className="w-4 h-4 sm:w-5 sm:h-5 text-rose-400 mb-0.5" />
        <span className="text-[8px] sm:text-[9.5px] font-extrabold text-rose-200 leading-tight">CAPTURE</span>
      </div>
    );
  }

  const paddingClass =
    side === 'left'
      ? 'pr-[22%] pl-1 py-0.5'
      : side === 'right'
      ? 'pl-[22%] pr-1 py-0.5'
      : 'px-0.5 py-0.5';

  if (tile.type === 'war_chest') {
    return (
      <div className={`h-full w-full flex flex-col items-center justify-center text-center ${paddingClass}`}>
        <Swords className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 mb-0.5" />
        <span className="text-[6.5px] sm:text-[8.5px] font-bold text-amber-200 leading-tight">War Chest</span>
      </div>
    );
  }
  if (tile.type === 'diplomatic_summit') {
    return (
      <div className={`h-full w-full flex flex-col items-center justify-center text-center ${paddingClass}`}>
        <Handshake className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-400 mb-0.5" />
        <span className="text-[6.5px] sm:text-[8.5px] font-bold text-sky-200 leading-tight">Summit</span>
      </div>
    );
  }
  if (tile.type === 'tax') {
    return (
      <div className={`h-full w-full flex flex-col items-center justify-center text-center ${paddingClass}`}>
        <BadgeDollarSign className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-400 mb-0.5" />
        <span className="text-[6.5px] sm:text-[8px] font-bold text-slate-200 leading-tight truncate max-w-full">
          {tile.name}
        </span>
        <span className="text-[7px] sm:text-[9px] font-bold text-rose-300">${tile.taxAmount}</span>
      </div>
    );
  }
  if (tile.type === 'airbase') {
    return (
      <div className={`h-full w-full flex flex-col items-center justify-center text-center ${paddingClass}`}>
        <Plane className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-300 mb-0.5" />
        <span className="text-[6.5px] sm:text-[8.5px] font-bold text-white leading-tight truncate max-w-full">
          {tile.name}
        </span>
        <span className="text-[7px] sm:text-[9px] font-semibold text-emerald-300">${tile.price}</span>
      </div>
    );
  }
  if (tile.type === 'utility') {
    return (
      <div className={`h-full w-full flex flex-col items-center justify-center text-center ${paddingClass}`}>
        {tile.name.includes('Power') ? (
          <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-yellow-300 mb-0.5" />
        ) : (
          <Droplets className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-cyan-300 mb-0.5" />
        )}
        <span className="text-[6.5px] sm:text-[8px] font-bold text-white leading-tight truncate max-w-full">
          {tile.name}
        </span>
        <span className="text-[7px] sm:text-[9px] font-semibold text-emerald-300">${tile.price}</span>
      </div>
    );
  }

  return (
    <div className={`flex-1 w-full flex flex-col items-center justify-between text-center ${paddingClass}`}>
      <div className="flex flex-col items-center w-full mt-0.5">
        <CountryFlag code={tile.countryCode} className="w-3.5 h-2.5 sm:w-4 sm:h-2.5 rounded-[1px] mb-0.5 opacity-90" />
        <span className="text-[6.5px] sm:text-[8px] font-bold text-white leading-[1.05] line-clamp-2 w-full">
          {tile.name}
        </span>
      </div>
      <span className="text-[7px] sm:text-[8.5px] font-semibold text-slate-300 mb-0.5">${tile.price}</span>
    </div>
  );
}

function AuctionBox({
  state,
  myPlayerId,
  secondsLeft,
  onBid,
  onPass,
}: {
  state: GameState;
  myPlayerId: string;
  secondsLeft: number;
  onBid: (amount: number) => void;
  onPass: () => void;
}) {
  const auction = state.auction!;
  const tiles = getBoardTiles(state.settings.mapId);
  const tile = tiles[auction.tileIndex];
  const me = state.players.find((p) => p.id === myPlayerId);
  const highestBidder = auction.highestBidderId
    ? state.players.find((p) => p.id === auction.highestBidderId)
    : null;
  const hasPassed = auction.passedPlayerIds.includes(myPlayerId);
  const isHighest = auction.highestBidderId === myPlayerId;
  const minBid = auction.currentBid === 0 ? 10 : auction.currentBid + 10;

  return (
    <div className="w-full max-w-sm bg-[#1b1630] border border-sky-400/40 rounded-xl p-3 shadow-2xl">
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex items-center gap-1.5 text-sky-300 text-xs font-bold">
          <Gavel className="w-4 h-4" />
          TERRITORY AUCTION
        </div>
        <span className="text-xs font-bold text-amber-300">{secondsLeft}s</span>
      </div>

      <div className="flex items-center justify-between bg-[#0e0c18] rounded-lg px-3 py-2 mb-2.5">
        <div className="flex items-center gap-2">
          <CountryFlag code={tile?.countryCode} />
          <div>
            <div className="text-xs sm:text-sm font-bold text-white">{tile?.name}</div>
            <div className="text-[10px] text-slate-400">List price: ${tile?.price}</div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-sm font-extrabold text-emerald-400">
            ${auction.currentBid > 0 ? auction.currentBid : '0'}
          </div>
          <div className="text-[10px] text-slate-400">{highestBidder ? highestBidder.name : 'No bids'}</div>
        </div>
      </div>

      {me && !me.bankrupt && !hasPassed && !isHighest ? (
        <div className="flex items-center gap-1.5">
          {[minBid, minBid + 40, minBid + 90].map((amt) => (
            <button
              key={amt}
              type="button"
              disabled={me.money < amt}
              onClick={() => onBid(amt)}
              className="flex-1 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-xs font-bold text-white cursor-pointer transition"
            >
              ${amt}
            </button>
          ))}
          <button
            type="button"
            onClick={onPass}
            className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs font-bold text-white cursor-pointer transition"
          >
            Pass
          </button>
        </div>
      ) : (
        <div className="text-center text-xs text-slate-400">
          {isHighest ? 'You hold the highest bid!' : hasPassed ? 'Passed.' : 'Spectating'}
        </div>
      )}
    </div>
  );
}
