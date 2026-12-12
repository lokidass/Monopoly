import React from 'react';
import {
  Briefcase,
  Building2,
  Castle,
  Factory,
  Home,
  Landmark,
  Lock,
  Minus,
  Plus,
  Shield,
  Star,
  Swords,
  X,
} from 'lucide-react';
import { COLOR_GROUP_HEX, getColorGroupTiles } from '@shared/board';
import {
  BuildingType,
  GameState,
  getUnitUnlockStatus,
  TileData,
  UNIT_ORDER,
  UNIT_SPECS,
  UnitType,
} from '@shared/types';
import { CountryFlag } from './Icons';

interface TileModalProps {
  tile: TileData | null;
  state: GameState;
  myPlayerId: string;
  onClose: () => void;
  onBuildStructure: (tileIndex: number, building: BuildingType) => void;
  onSellStructure: (tileIndex: number, building: BuildingType) => void;
  onToggleMortgage: (tileIndex: number) => void;
  onRecruitUnit: (tileIndex: number, unitType: UnitType, count: number) => void;
  onSelectAttackTarget: (tileIndex: number) => void;
}

export const TileModal: React.FC<TileModalProps> = ({
  tile,
  state,
  myPlayerId,
  onClose,
  onBuildStructure,
  onSellStructure,
  onToggleMortgage,
  onRecruitUnit,
  onSelectAttackTarget,
}) => {
  if (!tile) return null;

  const prop = state.properties[tile.index];
  const owner = prop?.ownerId ? state.players.find((p) => p.id === prop.ownerId) : null;
  const isMine = owner?.id === myPlayerId;
  const isEnemy = Boolean(owner && owner.id !== myPlayerId);
  const groupColor = tile.colorGroup ? COLOR_GROUP_HEX[tile.colorGroup].bg : '#6366f1';

  const ownsFullSet =
    tile.colorGroup &&
    owner &&
    getColorGroupTiles(state.settings.mapId, tile.colorGroup).every(
      (t) => state.properties[t.index]?.ownerId === owner.id
    );

  const mortgageValue = tile.price ? Math.floor(tile.price / 2) : 0;
  const unmortgageCost = Math.ceil(mortgageValue * 1.1);

  const cap = prop
    ? 6 + prop.buildings.houses * 2 + prop.buildings.fort * 4 + (prop.buildings.militaryBase ? 6 : 0)
    : 6;
  const totalGarrison = prop ? UNIT_ORDER.reduce((s, k) => s + prop.units[k], 0) : 0;
  const defensePower = prop
    ? UNIT_ORDER.reduce((s, k) => s + prop.units[k] * UNIT_SPECS[k].defense, 0) +
      prop.buildings.fort * 4 +
      (prop.buildings.militaryBase ? 5 : 0) +
      2
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[#171326] border border-violet-500/35 rounded-2xl overflow-hidden shadow-2xl max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 flex items-center justify-between shrink-0" style={{ backgroundColor: groupColor }}>
          <div className="flex items-center gap-2.5">
            <CountryFlag code={tile.countryCode} className="w-6 h-4 rounded shadow" />
            <div>
              <h3 className="text-lg font-extrabold text-white">{tile.name}</h3>
              {tile.countryName && <p className="text-xs text-white/85 font-medium">{tile.countryName}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-black/25 hover:bg-black/40 flex items-center justify-center text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-3 overflow-y-auto">
          <div className="grid grid-cols-2 gap-2 text-xs">
            {tile.price && (
              <div className="bg-[#0e0c18] rounded-xl px-3 py-2 border border-violet-500/15 flex justify-between">
                <span className="text-slate-400">Price</span>
                <span className="font-bold text-emerald-400">${tile.price}</span>
              </div>
            )}
            <div className="bg-[#0e0c18] rounded-xl px-3 py-2 border border-violet-500/15 flex justify-between">
              <span className="text-slate-400">Controller</span>
              <span className="font-bold text-white flex items-center gap-1.5">
                {owner ? (
                  <>
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: owner.color }} />
                    {owner.name}
                  </>
                ) : (
                  'Neutral'
                )}
              </span>
            </div>
          </div>

          {/* Rent Tiers */}
          {tile.type === 'property' && tile.rents && (
            <div className="bg-[#0e0c18] rounded-xl p-3 border border-violet-500/15 text-xs space-y-1">
              <div className="font-bold text-slate-300 mb-1">Property Rent Tiers</div>
              <div className="flex justify-between">
                <span className="text-slate-400">Base Rent {ownsFullSet ? '(2x Set)' : ''}</span>
                <span className="font-bold text-white">
                  ${ownsFullSet && state.settings.doubleRentOnFullSet ? tile.rents[0] * 2 : tile.rents[0]}
                </span>
              </div>
              {[1, 2, 3, 4].map((h) => (
                <div key={h} className="flex justify-between">
                  <span className="text-slate-400">With {h} {h === 1 ? 'House' : 'Houses'}</span>
                  <span className="font-bold text-white">${tile.rents![h]}</span>
                </div>
              ))}
              <div className="flex justify-between">
                <span className="text-slate-400">With Hotel</span>
                <span className="font-bold text-amber-300">${tile.rents[5]}</span>
              </div>
              <div className="text-[10px] text-emerald-300 pt-1 border-t border-violet-500/10">
                Commercial Buildings add +25% rent per level &amp; +$15/turn income.
              </div>
            </div>
          )}

          {/* Garrison Status */}
          {prop && owner && (
            <div className="bg-[#0e0c18] rounded-xl p-3 border border-violet-500/15 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-300 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-sky-400" />
                  Garrison ({totalGarrison}/{cap})
                </span>
                <span className="font-bold text-amber-300">Est. DEF: {defensePower}</span>
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-7 gap-1 text-center">
                {UNIT_ORDER.map((u) => (
                  <div key={u} className="bg-[#171326] rounded-lg py-1 px-0.5 border border-violet-500/15">
                    <div className="text-[9px] text-slate-400">{UNIT_SPECS[u].shortName}</div>
                    <div className="text-xs font-extrabold text-white">{prop.units[u]}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Owner Upgrades */}
          {isMine && prop && tile.type === 'property' && !prop.mortgaged && (
            <div className="bg-[#0e0c18] rounded-xl p-3 border border-violet-500/20 space-y-2">
              <div className="text-xs font-bold text-violet-300">Development &amp; Strategic Upgrades</div>

              <UpgradeRow
                icon={prop.buildings.houses === 5 ? <Building2 className="w-3.5 h-3.5 text-rose-400" /> : <Home className="w-3.5 h-3.5 text-emerald-400" />}
                label={
                  prop.buildings.houses === 5
                    ? 'Hotel Constructed (Max)'
                    : `Houses (${prop.buildings.houses}/4) → Hotel`
                }
                sub={`Unlocks military tiers & boosts rent • $${tile.houseCost}`}
                canBuild={prop.buildings.houses < 5}
                canSell={prop.buildings.houses > 0}
                onBuild={() => onBuildStructure(tile.index, 'house')}
                onSell={() => onSellStructure(tile.index, 'house')}
              />
              <UpgradeRow
                icon={<Briefcase className="w-3.5 h-3.5 text-emerald-400" />}
                label={`Commercial (${prop.buildings.commercial}/3)`}
                sub={`+25% rent & +$15/turn • $${tile.commercialCost}`}
                canBuild={prop.buildings.commercial < 3}
                canSell={prop.buildings.commercial > 0}
                onBuild={() => onBuildStructure(tile.index, 'commercial')}
                onSell={() => onSellStructure(tile.index, 'commercial')}
              />
              <UpgradeRow
                icon={<Factory className="w-3.5 h-3.5 text-orange-400" />}
                label={`Factory (${prop.buildings.factory}/2)`}
                sub="+25 Supplies/turn & -15% unit cost • $120 + 20⚡"
                canBuild={prop.buildings.factory < 2}
                canSell={prop.buildings.factory > 0}
                onBuild={() => onBuildStructure(tile.index, 'factory')}
                onSell={() => onSellStructure(tile.index, 'factory')}
              />
              <UpgradeRow
                icon={<Castle className="w-3.5 h-3.5 text-sky-400" />}
                label={`Fort (${prop.buildings.fort}/2)`}
                sub="+4 Defense & +4 garrison cap • $100 + 15⚡"
                canBuild={prop.buildings.fort < 2}
                canSell={prop.buildings.fort > 0}
                onBuild={() => onBuildStructure(tile.index, 'fort')}
                onSell={() => onSellStructure(tile.index, 'fort')}
              />
              <UpgradeRow
                icon={<Star className="w-3.5 h-3.5 text-amber-400" />}
                label={`Military Base (${prop.buildings.militaryBase ? 'Built' : 'None'})`}
                sub="Required for Tanks & Artillery (with Hotel) • $180 + 40⚡"
                canBuild={!prop.buildings.militaryBase}
                canSell={prop.buildings.militaryBase}
                onBuild={() => onBuildStructure(tile.index, 'militaryBase')}
                onSell={() => onSellStructure(tile.index, 'militaryBase')}
              />
            </div>
          )}

          {/* Military Recruitment Ladder (shows locked + unlocked with requirements) */}
          {isMine && prop && (
            <div className="bg-[#0e0c18] rounded-xl p-3 border border-violet-500/20 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-rose-300">Army Recruitment</span>
                <span className="text-[10px] text-slate-400">
                  {tile.type !== 'property'
                    ? 'Cannot recruit here'
                    : prop.buildings.houses === 0
                    ? 'Undeveloped (0 Houses)'
                    : prop.buildings.houses === 5
                    ? `Hotel${prop.buildings.militaryBase ? ' + Base' : ''}`
                    : `${prop.buildings.houses} House(s)${prop.buildings.militaryBase ? ' + Base' : ''}`}
                </span>
              </div>

              <div className="space-y-1.5">
                {UNIT_ORDER.map((u) => {
                  const spec = UNIT_SPECS[u];
                  const status = getUnitUnlockStatus(tile, prop, u);
                  return (
                    <button
                      key={u}
                      type="button"
                      disabled={!status.unlocked}
                      onClick={() => onRecruitUnit(tile.index, u, 1)}
                      className={`w-full p-2 rounded-lg border text-left transition flex items-center justify-between gap-2 ${
                        status.unlocked
                          ? 'bg-[#171326] hover:bg-[#241e3b] border-violet-500/25 cursor-pointer'
                          : 'bg-[#120f1e]/60 border-slate-800/80 opacity-65 cursor-not-allowed'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          {!status.unlocked && <Lock className="w-3 h-3 text-rose-400 shrink-0" />}
                          <span className="text-xs font-bold text-white">{spec.name}</span>
                          <span className="text-[10px] text-amber-300">
                            A:{spec.attack} D:{spec.defense}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          {status.unlocked ? (
                            <span>
                              Cost: <strong className="text-emerald-300">${spec.cashCost}</strong> + {spec.supplyCost}⚡ &bull; Upkeep: ${spec.maintenanceCost}/turn
                            </span>
                          ) : (
                            <span className="text-rose-300/90">{status.reason}</span>
                          )}
                        </div>
                      </div>
                      {status.unlocked && (
                        <span className="px-2 py-1 rounded bg-emerald-600/25 border border-emerald-500/40 text-[10px] font-bold text-emerald-200 shrink-0">
                          Recruit
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {isMine && prop && state.settings.mortgageEnabled && (
            <button
              type="button"
              onClick={() => onToggleMortgage(tile.index)}
              className="w-full py-2 rounded-xl bg-amber-600/20 hover:bg-amber-600/35 border border-amber-500/40 text-xs font-bold text-amber-200 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Landmark className="w-3.5 h-3.5" />
              {prop.mortgaged ? `Unmortgage ($${unmortgageCost})` : `Mortgage (+$${mortgageValue})`}
            </button>
          )}

          {isEnemy && (
            <button
              type="button"
              onClick={() => {
                onSelectAttackTarget(tile.index);
                onClose();
              }}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-xs font-bold text-white flex items-center justify-center gap-2 cursor-pointer shadow-lg"
            >
              <Swords className="w-4 h-4" />
              Plan Military Assault on {tile.name}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

function UpgradeRow({
  icon,
  label,
  sub,
  canBuild,
  canSell,
  onBuild,
  onSell,
}: {
  icon: React.ReactNode;
  label: string;
  sub: string;
  canBuild: boolean;
  canSell: boolean;
  onBuild: () => void;
  onSell: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 bg-[#171326] rounded-lg px-2.5 py-2 border border-violet-500/15">
      <div className="flex items-center gap-2 min-w-0">
        {icon}
        <div className="min-w-0">
          <div className="text-xs font-bold text-white truncate">{label}</div>
          <div className="text-[10px] text-slate-400 truncate">{sub}</div>
        </div>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          disabled={!canSell}
          onClick={onSell}
          className="w-6 h-6 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-30 flex items-center justify-center cursor-pointer"
        >
          <Minus className="w-3 h-3" />
        </button>
        <button
          type="button"
          disabled={!canBuild}
          onClick={onBuild}
          className="w-6 h-6 rounded bg-emerald-600/30 hover:bg-emerald-600/50 border border-emerald-500/40 disabled:opacity-30 flex items-center justify-center text-emerald-200 cursor-pointer"
        >
          <Plus className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}
