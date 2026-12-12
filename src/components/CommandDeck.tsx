import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  Building2,
  Castle,
  Check,
  Factory,
  FileSignature,
  Handshake,
  Home,
  Layers,
  Lock,
  Shield,
  Sparkles,
  Star,
  Swords,
  X,
} from 'lucide-react';
import { COLOR_GROUP_HEX, getBoardTiles } from '@shared/board';
import {
  BuildingType,
  EMPTY_UNITS,
  GameState,
  getUnitUnlockStatus,
  TacticalCard,
  TileData,
  UNIT_ORDER,
  UNIT_SPECS,
  UnitCounts,
  UnitType,
} from '@shared/types';
import { CountryFlag } from './Icons';

export type CommandTab = 'territories' | 'military' | 'diplomacy' | 'cards';

interface CommandDeckProps {
  state: GameState;
  myPlayerId: string;
  activeTab: CommandTab;
  setActiveTab: (t: CommandTab) => void;
  preselectedTargetTile: number | null;
  onSelectTile: (tile: TileData) => void;
  onBuildStructure: (tileIndex: number, building: BuildingType) => void;
  onRecruitUnits: (tileIndex: number, unitType: UnitType, count: number) => void;
  onRedeployUnits: (fromTile: number, toTile: number, units: UnitCounts) => void;
  onAttackTerritory: (originTile: number, targetTile: number, units: UnitCounts) => void;
  onProposeAlliance: (toId: string) => void;
  onRespondAlliance: (proposalId: string, accept: boolean) => void;
  onBreakAlliance: (partnerId: string) => void;
  onOpenContractModal: (partnerId: string | null) => void;
  onRespondContract: (contractId: string, action: 'accept' | 'reject' | 'cancel') => void;
  onPlayCard: (cardId: string, targetPlayerId?: string, targetTileIndex?: number) => void;
}

export const CommandDeck: React.FC<CommandDeckProps> = ({
  state,
  myPlayerId,
  activeTab,
  setActiveTab,
  preselectedTargetTile,
  onSelectTile,
  onBuildStructure,
  onRecruitUnits,
  onRedeployUnits,
  onAttackTerritory,
  onProposeAlliance,
  onRespondAlliance,
  onBreakAlliance,
  onOpenContractModal,
  onRespondContract,
  onPlayCard,
}) => {
  const me = state.players.find((p) => p.id === myPlayerId);
  const tiles = getBoardTiles(state.settings.mapId);
  const myTiles = tiles.filter((t) => state.properties[t.index]?.ownerId === myPlayerId);
  const myCityTiles = myTiles.filter((t) => t.type === 'property');
  const enemyTiles = tiles.filter((t) => {
    const ownerId = state.properties[t.index]?.ownerId;
    return Boolean(ownerId && ownerId !== myPlayerId);
  });

  const [recruitTile, setRecruitTile] = useState<number>(myCityTiles[0]?.index ?? myTiles[0]?.index ?? 1);
  const [originTile, setOriginTile] = useState<number>(myTiles[0]?.index ?? 1);
  const [targetTile, setTargetTile] = useState<number>(preselectedTargetTile ?? enemyTiles[0]?.index ?? 1);
  const [commitUnits, setCommitUnits] = useState<UnitCounts>({ ...EMPTY_UNITS });
  const [redeployTo, setRedeployTo] = useState<number>(myTiles[1]?.index ?? myTiles[0]?.index ?? 1);

  const [cardTargetPlayer, setCardTargetPlayer] = useState<Record<string, string>>({});
  const [cardTargetTile, setCardTargetTile] = useState<Record<string, number>>({});

  useEffect(() => {
    if (preselectedTargetTile !== null) setTargetTile(preselectedTargetTile);
  }, [preselectedTargetTile]);

  useEffect(() => {
    if (myTiles.length > 0 && !myTiles.some((t) => t.index === recruitTile)) {
      setRecruitTile(myCityTiles[0]?.index ?? myTiles[0].index);
    }
    if (myTiles.length > 0 && !myTiles.some((t) => t.index === originTile)) {
      setOriginTile(myTiles[0].index);
    }
    if (enemyTiles.length > 0 && !enemyTiles.some((t) => t.index === targetTile)) {
      setTargetTile(enemyTiles[0].index);
    }
  }, [myTiles.length, enemyTiles.length]);

  const incomingProposals = state.allianceProposals.filter(
    (p) => p.status === 'pending' && p.toPlayerId === myPlayerId
  );
  const pendingContracts = state.contracts.filter(
    (c) => c.status === 'pending' && (c.toPlayerId === myPlayerId || c.fromPlayerId === myPlayerId)
  );
  const activeContracts = state.contracts.filter((c) => c.status === 'active');

  const diplomaticBadge =
    incomingProposals.length + pendingContracts.filter((c) => c.toPlayerId === myPlayerId).length;
  const cardBadge = me?.hand.length ?? 0;

  const selectedRecruitTileData = tiles[recruitTile];
  const selectedRecruitProp = state.properties[recruitTile];

  return (
    <div className="bg-[#171326] border border-violet-500/20 rounded-2xl shadow-xl flex flex-col overflow-hidden">
      <div className="grid grid-cols-4 border-b border-violet-500/20 bg-[#120f20]">
        <TabBtn
          active={activeTab === 'territories'}
          onClick={() => setActiveTab('territories')}
          icon={<Building2 className="w-3.5 h-3.5" />}
          label="Cities"
          badge={myTiles.length}
        />
        <TabBtn
          active={activeTab === 'military'}
          onClick={() => setActiveTab('military')}
          icon={<Swords className="w-3.5 h-3.5" />}
          label="Military"
        />
        <TabBtn
          active={activeTab === 'diplomacy'}
          onClick={() => setActiveTab('diplomacy')}
          icon={<Handshake className="w-3.5 h-3.5" />}
          label="Diplomacy"
          badge={diplomaticBadge}
          badgeColor="bg-amber-500"
        />
        <TabBtn
          active={activeTab === 'cards'}
          onClick={() => setActiveTab('cards')}
          icon={<Layers className="w-3.5 h-3.5" />}
          label="Cards"
          badge={cardBadge}
          badgeColor="bg-emerald-500"
        />
      </div>

      <div className="p-3.5 max-h-[580px] overflow-y-auto space-y-3">
        {/* TAB 1: CITIES & UPGRADES */}
        {activeTab === 'territories' && (
          <>
            {myTiles.length === 0 ? (
              <div className="text-center py-8 px-3 rounded-xl bg-[#0e0c18]/70 border border-dashed border-violet-500/20 text-xs text-slate-400">
                No territories claimed yet. Roll the dice to claim properties, build Houses/Hotels, and unlock your army!
              </div>
            ) : (
              myTiles.map((tile) => {
                const prop = state.properties[tile.index];
                const groupColor = tile.colorGroup ? COLOR_GROUP_HEX[tile.colorGroup].bg : '#64748b';
                const totalTroops = UNIT_ORDER.reduce((s, k) => s + prop.units[k], 0);
                const devLabel =
                  prop.buildings.houses === 5
                    ? 'HOTEL'
                    : `${prop.buildings.houses}H`;
                return (
                  <div
                    key={tile.index}
                    className="p-2.5 rounded-xl bg-[#0e0c18]/90 border border-violet-500/15 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectTile(tile)}
                        className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
                      >
                        <span className="w-2.5 h-6 rounded-full shrink-0" style={{ backgroundColor: groupColor }} />
                        <CountryFlag code={tile.countryCode} className="w-4 h-3 rounded-[1px]" />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            {tile.name} {prop.mortgaged && <span className="text-rose-400">(M)</span>}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {tile.type === 'property' ? `${devLabel} • ` : ''}
                            ⚔️ {totalTroops} &bull; C:{prop.buildings.commercial} F:{prop.buildings.factory} Ft:{prop.buildings.fort}
                            {prop.buildings.militaryBase ? ' ★Base' : ''}
                          </div>
                        </div>
                      </button>

                      {tile.type === 'property' && !prop.mortgaged && (
                        <div className="flex gap-1">
                          <MiniBuildBtn
                            title={
                              prop.buildings.houses === 5
                                ? 'Hotel Built'
                                : `Build House/Hotel ($${tile.houseCost})`
                            }
                            disabled={prop.buildings.houses >= 5}
                            onClick={() => onBuildStructure(tile.index, 'house')}
                            icon={<Home className="w-3 h-3 text-lime-300" />}
                          />
                          <MiniBuildBtn
                            title={`Commercial ($${tile.commercialCost})`}
                            disabled={prop.buildings.commercial >= 3}
                            onClick={() => onBuildStructure(tile.index, 'commercial')}
                            icon={<Briefcase className="w-3 h-3 text-emerald-300" />}
                          />
                          <MiniBuildBtn
                            title="Factory ($120 + 20⚡)"
                            disabled={prop.buildings.factory >= 2}
                            onClick={() => onBuildStructure(tile.index, 'factory')}
                            icon={<Factory className="w-3 h-3 text-orange-300" />}
                          />
                          <MiniBuildBtn
                            title="Fort ($100 + 15⚡)"
                            disabled={prop.buildings.fort >= 2}
                            onClick={() => onBuildStructure(tile.index, 'fort')}
                            icon={<Castle className="w-3 h-3 text-sky-300" />}
                          />
                          <MiniBuildBtn
                            title="Military Base ($180 + 40⚡)"
                            disabled={prop.buildings.militaryBase}
                            onClick={() => onBuildStructure(tile.index, 'militaryBase')}
                            icon={<Star className="w-3 h-3 text-amber-300" />}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </>
        )}

        {/* TAB 2: MILITARY HQ */}
        {activeTab === 'military' && (
          <div className="space-y-3">
            {myTiles.length === 0 ? (
              <div className="text-center py-6 text-xs text-slate-400">
                Claim and develop a property (1+ House) before recruiting troops.
              </div>
            ) : (
              <>
                {/* Recruitment Box */}
                <div className="bg-[#0e0c18] border border-violet-500/20 rounded-xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-rose-300">Recruit Army</span>
                    <select
                      value={recruitTile}
                      onChange={(e) => setRecruitTile(Number(e.target.value))}
                      className="bg-[#171326] border border-violet-500/25 rounded-lg px-2 py-1 text-[11px] text-white max-w-[175px]"
                    >
                      {myTiles.map((t) => {
                        const p = state.properties[t.index];
                        const tag =
                          t.type !== 'property'
                            ? '(Non-City)'
                            : p.buildings.houses === 5
                            ? `(Hotel${p.buildings.militaryBase ? '+Base' : ''})`
                            : `(${p.buildings.houses}H${p.buildings.militaryBase ? '+Base' : ''})`;
                        return (
                          <option key={t.index} value={t.index}>
                            {t.name} {tag}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  {/* Property Development Status Strip */}
                  {selectedRecruitProp && (
                    <div className="flex items-center justify-between text-[10px] bg-[#171326] px-2.5 py-1.5 rounded-lg border border-violet-500/15">
                      <span className="text-slate-300">
                        Dev:{' '}
                        <strong className="text-white">
                          {selectedRecruitTileData?.type !== 'property'
                            ? 'Undevelopable'
                            : selectedRecruitProp.buildings.houses === 0
                            ? 'Undeveloped (0 Houses)'
                            : selectedRecruitProp.buildings.houses === 5
                            ? 'Hotel'
                            : `${selectedRecruitProp.buildings.houses}/4 Houses`}
                        </strong>
                      </span>
                      <span className={selectedRecruitProp.buildings.militaryBase ? 'text-amber-300 font-bold' : 'text-slate-500'}>
                        {selectedRecruitProp.buildings.militaryBase ? '★ Military Base' : 'No Military Base'}
                      </span>
                    </div>
                  )}

                  {/* Full 7-Unit List (Unlocked + Locked with requirements) */}
                  <div className="space-y-1.5">
                    {UNIT_ORDER.map((u) => {
                      const spec = UNIT_SPECS[u];
                      const status = getUnitUnlockStatus(selectedRecruitTileData, selectedRecruitProp, u);
                      const discount = Math.min(0.3, (selectedRecruitProp?.buildings.factory ?? 0) * 0.15);
                      const finalCash = Math.round(spec.cashCost * (1 - discount));

                      return (
                        <button
                          key={u}
                          type="button"
                          disabled={!status.unlocked}
                          onClick={() => onRecruitUnits(recruitTile, u, 1)}
                          className={`w-full p-2 rounded-lg border text-left transition flex items-center justify-between gap-2 ${
                            status.unlocked
                              ? 'bg-[#171326] hover:bg-[#231d3a] border-violet-500/25 cursor-pointer'
                              : 'bg-[#120f1e]/60 border-slate-800/80 opacity-65 cursor-not-allowed'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              {!status.unlocked && <Lock className="w-3 h-3 text-rose-400 shrink-0" />}
                              <span className="text-xs font-bold text-white">{spec.name}</span>
                              <span className="text-[10px] text-amber-300">
                                ATK {spec.attack} / DEF {spec.defense}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-400 mt-0.5">
                              {status.unlocked ? (
                                <span>
                                  <strong className="text-emerald-300">${finalCash}</strong> + {spec.supplyCost}⚡ &bull; Maint: ${spec.maintenanceCost}/t
                                </span>
                              ) : (
                                <span className="text-rose-300/90">
                                  {status.reason} &bull; (${spec.cashCost}+{spec.supplyCost}⚡, ${spec.maintenanceCost}/t)
                                </span>
                              )}
                            </div>
                          </div>

                          <span
                            className={`px-2 py-1 rounded text-[10px] font-bold shrink-0 ${
                              status.unlocked
                                ? 'bg-emerald-600/25 border border-emerald-500/40 text-emerald-200'
                                : 'bg-slate-800 border border-slate-700 text-slate-400'
                            }`}
                          >
                            {status.unlocked ? '+1' : 'Locked'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Attack & Redeploy Planner */}
                <div className="bg-[#0e0c18] border border-rose-500/25 rounded-xl p-3 space-y-2.5">
                  <div className="text-xs font-bold text-amber-300">Tactical Operations (Attack / Redeploy)</div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">From Territory</label>
                      <select
                        value={originTile}
                        onChange={(e) => {
                          setOriginTile(Number(e.target.value));
                          setCommitUnits({ ...EMPTY_UNITS });
                        }}
                        className="w-full bg-[#171326] border border-violet-500/25 rounded-lg px-2 py-1 text-[11px] text-white"
                      >
                        {myTiles.map((t) => (
                          <option key={t.index} value={t.index}>{t.name}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">Target Enemy</label>
                      <select
                        value={targetTile}
                        onChange={(e) => setTargetTile(Number(e.target.value))}
                        className="w-full bg-[#171326] border border-rose-500/30 rounded-lg px-2 py-1 text-[11px] text-white"
                      >
                        {enemyTiles.length === 0 ? (
                          <option value={-1}>No enemy targets</option>
                        ) : (
                          enemyTiles.map((t) => {
                            const owner = state.players.find((p) => p.id === state.properties[t.index]?.ownerId);
                            return (
                              <option key={t.index} value={t.index}>
                                {t.name} ({owner?.name})
                              </option>
                            );
                          })
                        )}
                      </select>
                    </div>
                  </div>

                  {state.properties[originTile] && (
                    <div className="grid grid-cols-4 gap-1.5">
                      {UNIT_ORDER.map((u) => {
                        const avail = state.properties[originTile].units[u];
                        return (
                          <div key={u} className="bg-[#171326] rounded-lg p-1.5 border border-violet-500/15 text-center">
                            <div className="text-[9px] text-slate-400 truncate">
                              {UNIT_SPECS[u].shortName} ({avail})
                            </div>
                            <input
                              type="number"
                              min={0}
                              max={avail}
                              value={commitUnits[u]}
                              onChange={(e) =>
                                setCommitUnits({
                                  ...commitUnits,
                                  [u]: Math.max(0, Math.min(avail, Number(e.target.value))),
                                })
                              }
                              className="w-full bg-[#0e0c18] rounded text-xs font-bold text-center text-white mt-1 py-0.5 border border-violet-500/20"
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={enemyTiles.length === 0 || targetTile < 0}
                    onClick={() => onAttackTerritory(originTile, targetTile, commitUnits)}
                    className="w-full py-2 rounded-lg bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 disabled:opacity-40 text-xs font-bold text-white cursor-pointer flex items-center justify-center gap-1"
                  >
                    <Swords className="w-3.5 h-3.5" /> Launch Assault
                  </button>

                  {myTiles.length >= 2 && (
                    <div className="flex items-center gap-1.5 pt-2 border-t border-violet-500/15">
                      <select
                        value={redeployTo}
                        onChange={(e) => setRedeployTo(Number(e.target.value))}
                        className="flex-1 bg-[#171326] border border-violet-500/25 rounded-lg px-2 py-1 text-[11px] text-white"
                      >
                        {myTiles
                          .filter((t) => t.index !== originTile)
                          .map((t) => (
                            <option key={t.index} value={t.index}>Move to {t.name}</option>
                          ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => onRedeployUnits(originTile, redeployTo, commitUnits)}
                        className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white cursor-pointer flex items-center gap-1"
                      >
                        Redeploy <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 3: DIPLOMACY CENTER */}
        {activeTab === 'diplomacy' && (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => onOpenContractModal(null)}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-xs font-bold text-white flex items-center justify-center gap-2 cursor-pointer shadow-lg"
            >
              <FileSignature className="w-4 h-4" />
              Open Customizable Contract Builder
            </button>

            <div className="bg-[#0e0c18] border border-emerald-500/25 rounded-xl p-3 space-y-1.5">
              <div className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5" />
                Active Ceasefires ({state.ceasefires.length})
              </div>
              {state.ceasefires.length === 0 ? (
                <div className="text-[11px] text-slate-500">No active ceasefires. Play a Ceasefire card from your Cards tab!</div>
              ) : (
                state.ceasefires.map((cf) => {
                  const pA = state.players.find((p) => p.id === cf.playerAId)?.name;
                  const pB = cf.playerBId ? state.players.find((p) => p.id === cf.playerBId)?.name : 'ALL PLAYERS';
                  return (
                    <div key={cf.id} className="flex justify-between items-center text-[11px] bg-[#171326] px-2.5 py-1.5 rounded-lg">
                      <span className="text-white font-semibold">{cf.playerBId ? `${pA} ↔ ${pB}` : 'Global Ceasefire'}</span>
                      <span className="text-emerald-300 font-bold">{cf.roundsRemaining}R left</span>
                    </div>
                  );
                })
              )}
            </div>

            {incomingProposals.map((pr) => {
              const from = state.players.find((p) => p.id === pr.fromPlayerId);
              return (
                <div key={pr.id} className="bg-sky-950/40 border border-sky-400/40 rounded-xl p-2.5 text-xs space-y-2">
                  <div className="font-bold text-sky-200">{from?.name} proposes an Alliance!</div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => onRespondAlliance(pr.id, true)}
                      className="flex-1 py-1 rounded bg-emerald-600 hover:bg-emerald-500 font-bold text-white cursor-pointer flex items-center justify-center gap-1"
                    >
                      <Check className="w-3 h-3" /> Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => onRespondAlliance(pr.id, false)}
                      className="flex-1 py-1 rounded bg-rose-600 hover:bg-rose-500 font-bold text-white cursor-pointer flex items-center justify-center gap-1"
                    >
                      <X className="w-3 h-3" /> Decline
                    </button>
                  </div>
                </div>
              );
            })}

            <div className="bg-[#0e0c18] border border-sky-500/20 rounded-xl p-3 space-y-2">
              <div className="text-xs font-bold text-sky-300">Alliances &amp; Rivals</div>
              {state.players
                .filter((p) => p.id !== myPlayerId && !p.bankrupt)
                .map((rival) => {
                  const allied = state.alliances.some(
                    (a) =>
                      (a.playerAId === myPlayerId && a.playerBId === rival.id) ||
                      (a.playerAId === rival.id && a.playerBId === myPlayerId)
                  );
                  return (
                    <div key={rival.id} className="flex items-center justify-between text-xs bg-[#171326] px-2.5 py-1.5 rounded-lg">
                      <span className="font-semibold text-white">{rival.name}</span>
                      <div className="flex gap-1.5">
                        {allied ? (
                          <button
                            type="button"
                            onClick={() => onBreakAlliance(rival.id)}
                            className="px-2 py-1 rounded bg-rose-600/25 hover:bg-rose-600/45 border border-rose-500/40 text-[10px] font-bold text-rose-200 cursor-pointer"
                          >
                            Break Ally
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onProposeAlliance(rival.id)}
                            className="px-2 py-1 rounded bg-sky-600/25 hover:bg-sky-600/45 border border-sky-500/40 text-[10px] font-bold text-sky-200 cursor-pointer"
                          >
                            Propose Ally
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>

            {(pendingContracts.length > 0 || activeContracts.length > 0) && (
              <div className="bg-[#0e0c18] border border-violet-500/20 rounded-xl p-3 space-y-2">
                <div className="text-xs font-bold text-violet-300">Contracts</div>
                {pendingContracts.map((c) => {
                  const from = state.players.find((p) => p.id === c.fromPlayerId);
                  const to = state.players.find((p) => p.id === c.toPlayerId);
                  const isRecipient = c.toPlayerId === myPlayerId;
                  return (
                    <div key={c.id} className="bg-[#171326] border border-amber-400/35 rounded-lg p-2 text-xs space-y-1.5">
                      <div className="font-bold text-amber-200">{c.title} ({c.durationRounds}R)</div>
                      <div className="text-[11px] text-slate-300">
                        {from?.name} &rarr; {to?.name}
                        {c.nonAggression ? ' • NAP' : ''}
                        {c.rentDiscountPercent > 0 ? ` • -${c.rentDiscountPercent}% Rent` : ''}
                      </div>
                      <div className="flex gap-1.5">
                        {isRecipient ? (
                          <>
                            <button
                              type="button"
                              onClick={() => onRespondContract(c.id, 'accept')}
                              className="flex-1 py-1 rounded bg-emerald-600 hover:bg-emerald-500 font-bold text-white cursor-pointer"
                            >
                              Sign
                            </button>
                            <button
                              type="button"
                              onClick={() => onRespondContract(c.id, 'reject')}
                              className="flex-1 py-1 rounded bg-rose-600 hover:bg-rose-500 font-bold text-white cursor-pointer"
                            >
                              Reject
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onRespondContract(c.id, 'cancel')}
                            className="w-full py-1 rounded bg-slate-700 hover:bg-slate-600 font-bold text-white cursor-pointer"
                          >
                            Withdraw
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
                {activeContracts.map((c) => {
                  const pA = state.players.find((p) => p.id === c.fromPlayerId)?.name;
                  const pB = state.players.find((p) => p.id === c.toPlayerId)?.name;
                  return (
                    <div key={c.id} className="bg-[#171326] border border-emerald-500/30 rounded-lg p-2 text-[11px] flex justify-between items-center">
                      <div>
                        <div className="font-bold text-white">{c.title}</div>
                        <div className="text-slate-400">
                          {pA} &harr; {pB} {c.nonAggression ? '• NAP' : ''} {c.rentDiscountPercent > 0 ? `• -${c.rentDiscountPercent}% Rent` : ''}
                        </div>
                      </div>
                      <span className="text-emerald-300 font-bold">{c.roundsRemaining}R</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: CARD COLLECTION */}
        {activeTab === 'cards' && (
          <div className="space-y-2.5">
            {!me || me.hand.length === 0 ? (
              <div className="text-center py-8 px-3 rounded-xl bg-[#0e0c18]/70 border border-dashed border-violet-500/20 text-xs text-slate-400">
                Your War &amp; Diplomacy card hand is empty. Land on <strong>War Chest</strong> or <strong>Summit</strong> tiles to draw cards!
              </div>
            ) : (
              me.hand.map((card: TacticalCard) => {
                const rivals = state.players.filter((p) => p.id !== myPlayerId && !p.bankrupt);
                const selectedRival = cardTargetPlayer[card.id] || rivals[0]?.id || '';
                const selectedTile = cardTargetTile[card.id] ?? myCityTiles[0]?.index ?? -1;

                return (
                  <div
                    key={card.id}
                    className={`p-3 rounded-xl border space-y-2 ${
                      card.category === 'ceasefire'
                        ? 'bg-emerald-950/35 border-emerald-400/40'
                        : card.category === 'military'
                        ? 'bg-rose-950/30 border-rose-400/35'
                        : 'bg-[#0e0c18] border-violet-500/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-white flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                        {card.title}
                      </span>
                      <span className="text-[9px] uppercase font-bold px-1.5 py-0.5 rounded bg-white/10 text-slate-200">
                        {card.category}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-snug">{card.description}</p>

                    {card.requiresTargetPlayer && rivals.length > 0 && (
                      <select
                        value={selectedRival}
                        onChange={(e) =>
                          setCardTargetPlayer({ ...cardTargetPlayer, [card.id]: e.target.value })
                        }
                        className="w-full bg-[#171326] border border-violet-500/25 rounded-lg px-2 py-1 text-xs text-white"
                      >
                        {rivals.map((r) => (
                          <option key={r.id} value={r.id}>Target: {r.name}</option>
                        ))}
                      </select>
                    )}

                    {card.requiresTargetTile && (
                      <select
                        value={selectedTile}
                        onChange={(e) =>
                          setCardTargetTile({ ...cardTargetTile, [card.id]: Number(e.target.value) })
                        }
                        className="w-full bg-[#171326] border border-violet-500/25 rounded-lg px-2 py-1 text-xs text-white"
                      >
                        {myCityTiles.length === 0 ? (
                          <option value={-1}>Own a developed property first</option>
                        ) : (
                          myCityTiles.map((t) => (
                            <option key={t.index} value={t.index}>
                              Deploy to: {t.name} ({state.properties[t.index]?.buildings.houses ?? 0}H)
                            </option>
                          ))
                        )}
                      </select>
                    )}

                    <button
                      type="button"
                      disabled={Boolean(card.requiresTargetTile && selectedTile < 0)}
                      onClick={() =>
                        onPlayCard(
                          card.id,
                          card.requiresTargetPlayer ? selectedRival : undefined,
                          card.requiresTargetTile ? selectedTile : undefined
                        )
                      }
                      className="w-full py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-xs font-bold text-white cursor-pointer transition"
                    >
                      Activate Card
                    </button>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
};

function TabBtn({
  active,
  onClick,
  icon,
  label,
  badge,
  badgeColor = 'bg-violet-500',
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  badge?: number;
  badgeColor?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`py-2.5 px-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold border-b-2 transition cursor-pointer relative ${
        active
          ? 'border-violet-400 text-white bg-violet-600/15'
          : 'border-transparent text-slate-400 hover:text-white'
      }`}
    >
      {icon}
      <span>{label}</span>
      {badge !== undefined && badge > 0 && (
        <span className={`absolute top-1 right-1.5 min-w-[15px] h-[15px] px-1 rounded-full text-[9px] text-white flex items-center justify-center ${badgeColor}`}>
          {badge}
        </span>
      )}
    </button>
  );
}

function MiniBuildBtn({
  title,
  disabled,
  onClick,
  icon,
}: {
  title: string;
  disabled: boolean;
  onClick: () => void;
  icon: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className="w-6 h-6 rounded-md bg-[#171326] hover:bg-violet-600/35 disabled:opacity-25 border border-violet-500/20 flex items-center justify-center cursor-pointer"
    >
      {icon}
    </button>
  );
}
