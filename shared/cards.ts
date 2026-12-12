import { TacticalCard } from './types';

export const WAR_AND_DIPLOMACY_DECK: TacticalCard[] = [
  {
    id: 'wd_ceasefire_2',
    deck: 'diplomatic_summit',
    title: 'Bilateral Ceasefire (2 Rounds)',
    description:
      'Play to halt all military attacks between you and a chosen rival for 2 full rounds.',
    category: 'ceasefire',
    requiresTargetPlayer: true,
    effect: { type: 'ceasefire', rounds: 2, global: false },
  },
  {
    id: 'wd_ceasefire_3',
    deck: 'diplomatic_summit',
    title: 'Extended Ceasefire (3 Rounds)',
    description:
      'Enforce a 3-round military truce with any opponent, protecting your territories from raids.',
    category: 'ceasefire',
    requiresTargetPlayer: true,
    effect: { type: 'ceasefire', rounds: 3, global: false },
  },
  {
    id: 'wd_ceasefire_global',
    deck: 'diplomatic_summit',
    title: 'Global Peace Summit (2 Rounds)',
    description:
      'Declares a board-wide Ceasefire! All players are barred from attacking for 2 full rounds.',
    category: 'ceasefire',
    effect: { type: 'ceasefire', rounds: 2, global: true },
  },
  {
    id: 'wd_supply_airlift',
    deck: 'war_chest',
    title: 'Strategic Supply Airlift',
    description: 'Receive +$120 War Bonds and +60 Munition Supplies.',
    category: 'economy',
    effect: { type: 'gain_resources', cash: 120, supplies: 60 },
  },
  {
    id: 'wd_conscription',
    deck: 'war_chest',
    title: 'Rapid Conscription',
    description: 'Deploy 3 Infantry units immediately to any territory you control.',
    category: 'military',
    requiresTargetTile: true,
    effect: { type: 'conscript', infantry: 3 },
  },
  {
    id: 'wd_spearhead',
    deck: 'war_chest',
    title: 'Armored Spearhead',
    description: 'Receive +1 Tank on a territory you own and +4 Attack power on your next battle.',
    category: 'military',
    requiresTargetTile: true,
    effect: { type: 'armored_reinforcement', tanks: 1, attackBoost: 4 },
  },
  {
    id: 'wd_fortify',
    deck: 'war_chest',
    title: 'Emergency Fortification',
    description: 'Construct +1 Fort level for free on one of your territories.',
    category: 'military',
    requiresTargetTile: true,
    effect: { type: 'free_fort' },
  },
  {
    id: 'wd_immunity',
    deck: 'diplomatic_summit',
    title: 'Diplomatic Immunity',
    description: 'Activate to waive 100% of your next enemy rent payment.',
    category: 'diplomacy',
    effect: { type: 'rent_immunity' },
  },
  {
    id: 'wd_sanctions',
    deck: 'diplomatic_summit',
    title: 'Economic Sanctions',
    description: 'Target rival loses 25 Supplies and pays $75 into the Neutral Zone pot.',
    category: 'diplomacy',
    requiresTargetPlayer: true,
    effect: { type: 'sanctions', supplyLoss: 25, cashPenalty: 75 },
  },
  {
    id: 'wd_pardon',
    deck: 'diplomatic_summit',
    title: 'Diplomatic Pardon',
    description: 'Release yourself from Detention immediately without paying bail.',
    category: 'diplomacy',
    effect: { type: 'prison_pardon' },
  },
  {
    id: 'wd_war_dividend',
    deck: 'war_chest',
    title: 'Defense Contractor Dividend',
    description: 'Collect $180 cash and +35 Supplies from military procurement.',
    category: 'economy',
    effect: { type: 'gain_resources', cash: 180, supplies: 35 },
  },
  {
    id: 'wd_ceasefire_quick',
    deck: 'war_chest',
    title: 'Tactical Truce (2 Rounds)',
    description: 'Freeze hostilities with a chosen rival for 2 rounds while you rebuild.',
    category: 'ceasefire',
    requiresTargetPlayer: true,
    effect: { type: 'ceasefire', rounds: 2, global: false },
  },
];

export const STARTER_CEASEFIRE_CARD: TacticalCard = {
  ...WAR_AND_DIPLOMACY_DECK[0],
  id: 'starter_ceasefire',
};

export const STARTER_SUPPLY_CARD: TacticalCard = {
  ...WAR_AND_DIPLOMACY_DECK[3],
  id: 'starter_supply',
};
