import React from 'react';
import {
  Briefcase,
  Castle,
  Factory,
  Landmark,
  Minus,
  Plus,
  Shield,
  Star,
  Swords,
  X,
} from 'lucide-react';
import { COLOR_GROUP_HEX, getColorGroupTiles } from '@shared/board';
import { BuildingType, GameState, TileData, UNIT_SPECS, UnitType } from '@shared/types';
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

  const cap = prop ? 8 + prop.buildings.fort * 4 + (prop.buildings.militaryBase ? 4 : 0) : 8;
  const totalGarrison = prop
    ? prop.units.infantry + prop.units.tank + prop.units.artillery + prop.units.drone
    : 0;
  const defensePower = prop
    ? prop.units.infantry * UNIT_SPECS.infantry.defense +
      prop.units.tank * UNIT_SPECS.tank.defense +
      prop.units.artillery * UNIT_SPECS.artillery.defense +
      prop.units.drone * UNIT_SPECS.drone.defense +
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
        className="w-full max-w-md bg-[#171326] border border-violet-500/35 rounded-2xl overflow-hidden shadow-2xl max-h-[90vh] flex flex-col"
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
              <div className="font-bold text-slate-300 mb-1">Commercial Rent Tiers</div>
              <div className="flex justify-between">
                <span className="text-slate-400">Base Rent {ownsFullSet ? '(2x Set Active)' : ''}</span>
                <span className="font-bold text-white">
                  ${ownsFullSet && state.settings.doubleRentOnFullSet ? tile.rents[0] * 2 : tile.rents[0]}
                </span>
              </div>
              {[1, 2, 3].map((lvl) => (
                <div key={lvl} className="flex justify-between">
                  <span className="text-slate-400">Commercial Lv.{lvl} (+${lvl * 15}/turn)</span>
                  <span className="font-bold text-emerald-300">${tile.rents![lvl]}</span>
                </div>
              ))}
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
              <div className="grid grid-cols-4 gap-1.5 text-center">
                {(['infantry', 'tank', 'artillery', 'drone'] as UnitType[]).map((u) => (
                  <div key={u} className="bg-[#171326] rounded-lg py-1.5 px-1 border border-violet-500/15">
                    <div className="text-[10px] text-slate-400 truncate">{UNIT_SPECS[u].name.split(' ').pop()}</div>
                    <div className="text-sm font-extrabold text-white">{prop.units[u]}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Owner Upgrades & Recruitment */}
          {isMine && prop && tile.type === 'property' && !prop.mortgaged && (
            <div className="bg-[#0e0c18] rounded-xl p-3 border border-violet-500/20 space-y-2">
              <div className="text-xs font-bold text-violet-300">Strategic Upgrades</div>

              <UpgradeRow
                icon={<Briefcase className="w-3.5 h-3.5 text-emerald-400" />}
                label={`Commercial (${prop.buildings.commercial}/3)`}
                sub={`Rent boost & +$15/turn • $${tile.commercialCost}`}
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
                sub="Unlocks Tanks & Artillery, +5 DEF • $180 + 40⚡"
                canBuild={!prop.buildings.militaryBase}
                canSell={prop.buildings.militaryBase}
                onBuild={() => onBuildStructure(tile.index, 'militaryBase')}
                onSell={() => onSellStructure(tile.index, 'militaryBase')}
              />
            </div>
          )}

          {/* Quick Recruit */}
          {isMine && prop && !prop.mortgaged && (
            <div className="bg-[#0e0c18] rounded-xl p-3 border border-violet-500/20 space-y-2">
              <div className="text-xs font-bold text-rose-300">Quick Recruit Here</div>
              <div className="grid grid-cols-2 gap-1.5">
                {(['infantry', 'tank', 'artillery', 'drone'] as UnitType[]).map((u) => {
                  const spec = UNIT_SPECS[u];
                  const locked = spec.requiresBase && !prop.buildings.militaryBase && tile.type !== 'airbase';
                  return (
                    <button
                      key={u}
                      type="button"
                      disabled={locked}
                      onClick={() => onRecruitUnit(tile.index, u, 1)}
                      className="p-2 rounded-lg bg-[#171326] hover:bg-[#241e3b] disabled:opacity-40 border border-violet-500/20 text-left cursor-pointer transition"
                    >
                      <div className="text-xs font-bold text-white">{spec.name}</div>
                      <div className="text-[10px] text-slate-400">
                        {locked ? 'Needs Military Base' : `$${spec.cashCost} + ${spec.supplyCost}⚡`}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Mortgage / Attack Shortcuts */}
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
