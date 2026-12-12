import React, { useState } from 'react';
import { Check, FileSignature, X } from 'lucide-react';
import { COLOR_GROUP_HEX, getBoardTiles } from '@shared/board';
import { GameState } from '@shared/types';
import { AvatarIcon, CountryFlag } from './Icons';

interface ContractModalProps {
  open: boolean;
  initialPartnerId: string | null;
  state: GameState;
  myPlayerId: string;
  onClose: () => void;
  onCreateContract: (payload: {
    toPlayerId: string;
    title: string;
    durationRounds: number;
    nonAggression: boolean;
    rentDiscountPercent: 0 | 50 | 100;
    cashPerRoundFromTo: number;
    suppliesPerRoundFromTo: number;
    upfrontOfferCash: number;
    upfrontOfferSupplies: number;
    upfrontOfferProperties: number[];
    upfrontRequestCash: number;
    upfrontRequestSupplies: number;
    upfrontRequestProperties: number[];
  }) => void;
}

export const ContractModal: React.FC<ContractModalProps> = ({
  open,
  initialPartnerId,
  state,
  myPlayerId,
  onClose,
  onCreateContract,
}) => {
  const opponents = state.players.filter((p) => p.id !== myPlayerId && !p.bankrupt);
  const [partnerId, setPartnerId] = useState(initialPartnerId || opponents[0]?.id || '');
  const [title, setTitle] = useState('Mutual Trade & Peace Accord');
  const [durationRounds, setDurationRounds] = useState(3);
  const [nonAggression, setNonAggression] = useState(true);
  const [rentDiscountPercent, setRentDiscountPercent] = useState<0 | 50 | 100>(50);
  const [cashPerRound, setCashPerRound] = useState(0); // + = you pay, - = they pay
  const [suppliesPerRound, setSuppliesPerRound] = useState(0);

  const [offerCash, setOfferCash] = useState(0);
  const [offerSupplies, setOfferSupplies] = useState(0);
  const [offerProps, setOfferProps] = useState<number[]>([]);
  const [requestCash, setRequestCash] = useState(0);
  const [requestSupplies, setRequestSupplies] = useState(0);
  const [requestProps, setRequestProps] = useState<number[]>([]);

  if (!open) return null;

  const activePartnerId = opponents.some((o) => o.id === partnerId) ? partnerId : opponents[0]?.id || '';
  const me = state.players.find((p) => p.id === myPlayerId);
  const partner = state.players.find((p) => p.id === activePartnerId);
  const tiles = getBoardTiles(state.settings.mapId);

  const myProps = tiles.filter((t) => state.properties[t.index]?.ownerId === myPlayerId);
  const partnerProps = tiles.filter((t) => state.properties[t.index]?.ownerId === activePartnerId);

  const toggle = (list: number[], setList: (v: number[]) => void, id: number) => {
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const handleSubmit = () => {
    if (!activePartnerId) return;
    onCreateContract({
      toPlayerId: activePartnerId,
      title,
      durationRounds,
      nonAggression,
      rentDiscountPercent,
      cashPerRoundFromTo: cashPerRound,
      suppliesPerRoundFromTo: suppliesPerRound,
      upfrontOfferCash: offerCash,
      upfrontOfferSupplies: offerSupplies,
      upfrontOfferProperties: offerProps,
      upfrontRequestCash: requestCash,
      upfrontRequestSupplies: requestSupplies,
      upfrontRequestProperties: requestProps,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-[#171326] border border-violet-500/35 rounded-2xl p-5 shadow-2xl max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <FileSignature className="w-5 h-5 text-violet-400" />
            <h3 className="text-lg font-bold text-white">Customizable Contract Builder</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Partner & Title */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1.5 font-semibold">Signatory Partner</label>
            <div className="flex flex-wrap gap-1.5">
              {opponents.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => {
                    setPartnerId(o.id);
                    setRequestProps([]);
                  }}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                    activePartnerId === o.id
                      ? 'bg-violet-600/30 border-violet-400 text-white'
                      : 'bg-[#0e0c18] border-violet-500/20 text-slate-300'
                  }`}
                >
                  <span className="w-4 h-4 rounded flex items-center justify-center" style={{ backgroundColor: o.color }}>
                    <AvatarIcon avatar={o.avatar} className="w-2.5 h-2.5 text-white" />
                  </span>
                  {o.name}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1.5 font-semibold">Contract Title</label>
            <input
              type="text"
              maxLength={32}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-[#0e0c18] border border-violet-500/25 rounded-xl px-3 py-2 text-sm text-white"
            />
          </div>
        </div>

        {/* Diplomatic Clauses */}
        <div className="bg-[#0e0c18] border border-violet-500/20 rounded-xl p-4 mb-4 space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-violet-300">Binding Terms &amp; Clauses</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Duration (Rounds)</label>
              <select
                value={durationRounds}
                onChange={(e) => setDurationRounds(Number(e.target.value))}
                className="w-full bg-[#171326] border border-violet-500/25 rounded-lg px-2.5 py-1.5 text-xs text-white"
              >
                {[1, 2, 3, 4, 5, 6, 8, 10].map((r) => (
                  <option key={r} value={r}>{r} {r === 1 ? 'Round' : 'Rounds'}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Mutual Rent Waiver</label>
              <select
                value={rentDiscountPercent}
                onChange={(e) => setRentDiscountPercent(Number(e.target.value) as 0 | 50 | 100)}
                className="w-full bg-[#171326] border border-violet-500/25 rounded-lg px-2.5 py-1.5 text-xs text-white"
              >
                <option value={0}>No Rent Discount (0%)</option>
                <option value={50}>50% Rent Discount</option>
                <option value={100}>100% Free Passage</option>
              </select>
            </div>

            <label className="flex items-center gap-2 bg-[#171326] border border-violet-500/25 rounded-lg px-3 py-1.5 cursor-pointer self-end h-[34px]">
              <input
                type="checkbox"
                checked={nonAggression}
                onChange={(e) => setNonAggression(e.target.checked)}
                className="accent-violet-500"
              />
              <span className="text-xs font-semibold text-white">Non-Aggression Pact</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Recurring Cash Tribute (+ you pay / - they pay per round)
              </label>
              <input
                type="number"
                min={-300}
                max={300}
                step={10}
                value={cashPerRound}
                onChange={(e) => setCashPerRound(Number(e.target.value))}
                className="w-full bg-[#171326] border border-violet-500/25 rounded-lg px-2.5 py-1.5 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Recurring Supplies (+ you send / - they send per round)
              </label>
              <input
                type="number"
                min={-100}
                max={100}
                step={5}
                value={suppliesPerRound}
                onChange={(e) => setSuppliesPerRound(Number(e.target.value))}
                className="w-full bg-[#171326] border border-violet-500/25 rounded-lg px-2.5 py-1.5 text-xs text-white"
              />
            </div>
          </div>
        </div>

        {/* Upfront Asset Exchange */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
          <div className="bg-[#0e0c18] border border-violet-500/20 rounded-xl p-3.5 space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              Upfront You Give ({me?.name})
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Cash (max ${me?.money ?? 0})</label>
                <input
                  type="number"
                  min={0}
                  max={me?.money ?? 0}
                  value={offerCash}
                  onChange={(e) => setOfferCash(Math.max(0, Number(e.target.value)))}
                  className="w-full bg-[#171326] border border-violet-500/25 rounded-lg px-2 py-1 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Supplies (max {me?.supplies ?? 0})</label>
                <input
                  type="number"
                  min={0}
                  max={me?.supplies ?? 0}
                  value={offerSupplies}
                  onChange={(e) => setOfferSupplies(Math.max(0, Number(e.target.value)))}
                  className="w-full bg-[#171326] border border-violet-500/25 rounded-lg px-2 py-1 text-xs"
                />
              </div>
            </div>
            <div className="max-h-28 overflow-y-auto space-y-1">
              {myProps.map((t) => {
                const sel = offerProps.includes(t.index);
                return (
                  <button
                    key={t.index}
                    type="button"
                    onClick={() => toggle(offerProps, setOfferProps, t.index)}
                    className={`w-full flex items-center justify-between px-2 py-1 rounded text-xs border cursor-pointer ${
                      sel ? 'bg-emerald-600/25 border-emerald-400 text-white' : 'bg-[#171326] border-violet-500/15 text-slate-300'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <span className="w-2 h-3 rounded-sm" style={{ backgroundColor: t.colorGroup ? COLOR_GROUP_HEX[t.colorGroup].bg : '#64748b' }} />
                      <CountryFlag code={t.countryCode} className="w-3.5 h-2.5" />
                      {t.name}
                    </span>
                    {sel && <Check className="w-3 h-3 text-emerald-400" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-[#0e0c18] border border-violet-500/20 rounded-xl p-3.5 space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-sky-400">
              Upfront You Receive ({partner?.name})
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Cash (max ${partner?.money ?? 0})</label>
                <input
                  type="number"
                  min={0}
                  max={partner?.money ?? 0}
                  value={requestCash}
                  onChange={(e) => setRequestCash(Math.max(0, Number(e.target.value)))}
                  className="w-full bg-[#171326] border border-violet-500/25 rounded-lg px-2 py-1 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Supplies (max {partner?.supplies ?? 0})</label>
                <input
                  type="number"
                  min={0}
                  max={partner?.supplies ?? 0}
                  value={requestSupplies}
                  onChange={(e) => setRequestSupplies(Math.max(0, Number(e.target.value)))}
                  className="w-full bg-[#171326] border border-violet-500/25 rounded-lg px-2 py-1 text-xs"
                />
              </div>
            </div>
            <div className="max-h-28 overflow-y-auto space-y-1">
              {partnerProps.map((t) => {
                const sel = requestProps.includes(t.index);
                return (
                  <button
                    key={t.index}
                    type="button"
                    onClick={() => toggle(requestProps, setRequestProps, t.index)}
                    className={`w-full flex items-center justify-between px-2 py-1 rounded text-xs border cursor-pointer ${
                      sel ? 'bg-sky-600/25 border-sky-400 text-white' : 'bg-[#171326] border-violet-500/15 text-slate-300'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <span className="w-2 h-3 rounded-sm" style={{ backgroundColor: t.colorGroup ? COLOR_GROUP_HEX[t.colorGroup].bg : '#64748b' }} />
                      <CountryFlag code={t.countryCode} className="w-3.5 h-2.5" />
                      {t.name}
                    </span>
                    {sel && <Check className="w-3 h-3 text-sky-400" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="px-5 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-xs font-bold text-white cursor-pointer"
          >
            Propose Contract
          </button>
        </div>
      </div>
    </div>
  );
};
