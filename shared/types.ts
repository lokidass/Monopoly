export type TileType =
  | 'start'
  | 'property'
  | 'airbase'
  | 'utility'
  | 'war_chest'
  | 'diplomatic_summit'
  | 'tax'
  | 'prison'
  | 'vacation'
  | 'go_to_prison';

export type ColorGroup =
  | 'brown'
  | 'lightblue'
  | 'pink'
  | 'orange'
  | 'red'
  | 'yellow'
  | 'green'
  | 'darkblue';

export type MapId = 'classic_world' | 'us_tour';

export type UnitType =
  | 'infantry'
  | 'ranged'
  | 'defender'
  | 'heavyInfantry'
  | 'drone'
  | 'tank'
  | 'artillery';

export const UNIT_ORDER: UnitType[] = [
  'infantry',
  'ranged',
  'defender',
  'heavyInfantry',
  'drone',
  'tank',
  'artillery',
];

export interface UnitCounts {
  infantry: number;
  ranged: number;
  defender: number;
  heavyInfantry: number;
  drone: number;
  tank: number;
  artillery: number;
}

export const EMPTY_UNITS: UnitCounts = {
  infantry: 0,
  ranged: 0,
  defender: 0,
  heavyInfantry: 0,
  drone: 0,
  tank: 0,
  artillery: 0,
};

export interface UnitSpec {
  id: UnitType;
  name: string;
  shortName: string;
  categoryLabel: string;
  cashCost: number;
  supplyCost: number;
  maintenanceCost: number;
  attack: number;
  defense: number;
  requiredHouses: number; // 1..4 = houses, 5 = hotel
  requiresMilitaryBase: boolean;
  requirementText: string;
  description: string;
}

export const UNIT_SPECS: Record<UnitType, UnitSpec> = {
  infantry: {
    id: 'infantry',
    name: 'Basic Infantry',
    shortName: 'Inf',
    categoryLabel: 'Basic Infantry',
    cashCost: 35,
    supplyCost: 5,
    maintenanceCost: 4,
    attack: 2,
    defense: 3,
    requiredHouses: 1,
    requiresMilitaryBase: false,
    requirementText: 'Requires 1+ House',
    description: 'Standard frontline troops unlocked once a property has its first house.',
  },
  ranged: {
    id: 'ranged',
    name: 'Ranged Squad',
    shortName: 'Rng',
    categoryLabel: 'Ranged Unit',
    cashCost: 55,
    supplyCost: 10,
    maintenanceCost: 6,
    attack: 4,
    defense: 3,
    requiredHouses: 2,
    requiresMilitaryBase: false,
    requirementText: 'Requires 2+ Houses',
    description: 'Marksman & anti-armor fireteam with strong offensive firepower.',
  },
  defender: {
    id: 'defender',
    name: 'Shield Garrison',
    shortName: 'Def',
    categoryLabel: 'Specialized Defense',
    cashCost: 70,
    supplyCost: 12,
    maintenanceCost: 7,
    attack: 2,
    defense: 7,
    requiredHouses: 3,
    requiresMilitaryBase: false,
    requirementText: 'Requires 3+ Houses',
    description: 'Specialized defensive corps built to hold fortified cities against sieges.',
  },
  heavyInfantry: {
    id: 'heavyInfantry',
    name: 'Shock Troopers',
    shortName: 'Shk',
    categoryLabel: 'Advanced Infantry',
    cashCost: 90,
    supplyCost: 18,
    maintenanceCost: 10,
    attack: 6,
    defense: 5,
    requiredHouses: 4,
    requiresMilitaryBase: false,
    requirementText: 'Requires 4 Houses',
    description: 'Elite mechanized assault infantry with balanced offense and armor.',
  },
  drone: {
    id: 'drone',
    name: 'Strike Drone',
    shortName: 'Drn',
    categoryLabel: 'Advanced Military',
    cashCost: 115,
    supplyCost: 25,
    maintenanceCost: 14,
    attack: 7,
    defense: 5,
    requiredHouses: 5,
    requiresMilitaryBase: false,
    requirementText: 'Requires Hotel',
    description: 'Advanced autonomous air wing unlocked by upgrading a property to a Hotel.',
  },
  tank: {
    id: 'tank',
    name: 'Battle Tank',
    shortName: 'Tnk',
    categoryLabel: 'Heavy Armor',
    cashCost: 140,
    supplyCost: 30,
    maintenanceCost: 18,
    attack: 9,
    defense: 8,
    requiredHouses: 5,
    requiresMilitaryBase: true,
    requirementText: 'Requires Hotel + Military Base',
    description: 'Dominant armored spearhead. Demands both a Hotel and a Military Base.',
  },
  artillery: {
    id: 'artillery',
    name: 'Siege Artillery',
    shortName: 'Art',
    categoryLabel: 'Heavy Siege',
    cashCost: 160,
    supplyCost: 35,
    maintenanceCost: 20,
    attack: 12,
    defense: 4,
    requiredHouses: 5,
    requiresMilitaryBase: true,
    requirementText: 'Requires Hotel + Military Base',
    description: 'Long-range siege battery that ignores 50% of enemy Fort defense.',
  },
};

export type BuildingType = 'house' | 'commercial' | 'factory' | 'fort' | 'militaryBase';

export interface TerritoryBuildings {
  houses: number; // 0..4 houses, 5 = Hotel
  commercial: number; // 0..3
  factory: number; // 0..2
  fort: number; // 0..2
  militaryBase: boolean;
}

export interface TileData {
  index: number;
  name: string;
  type: TileType;
  colorGroup?: ColorGroup;
  countryCode?: string;
  countryName?: string;
  price?: number;
  houseCost?: number;
  commercialCost?: number;
  rents?: number[]; // [base, 1h, 2h, 3h, 4h, hotel]
  taxAmount?: number;
  subtitle?: string;
}

export type TacticalCardEffect =
  | { type: 'ceasefire'; rounds: number; global: boolean }
  | { type: 'gain_resources'; cash: number; supplies: number }
  | { type: 'conscript'; infantry: number }
  | { type: 'armored_reinforcement'; tanks: number; attackBoost: number }
  | { type: 'free_fort' }
  | { type: 'rent_immunity' }
  | { type: 'sanctions'; supplyLoss: number; cashPenalty: number }
  | { type: 'prison_pardon' };

export interface TacticalCard {
  id: string;
  deck: 'war_chest' | 'diplomatic_summit';
  title: string;
  description: string;
  category: 'ceasefire' | 'military' | 'diplomacy' | 'economy';
  requiresTargetPlayer?: boolean;
  requiresTargetTile?: boolean;
  effect: TacticalCardEffect;
}

export interface CeasefirePact {
  id: string;
  playerAId: string;
  playerBId: string | null;
  roundsRemaining: number;
  sourceCardTitle: string;
  createdAt: number;
}

export interface Alliance {
  id: string;
  playerAId: string;
  playerBId: string;
  createdAt: number;
}

export interface AllianceProposal {
  id: string;
  fromPlayerId: string;
  toPlayerId: string;
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled';
  createdAt: number;
}

export interface DiplomaticContract {
  id: string;
  fromPlayerId: string;
  toPlayerId: string;
  title: string;
  durationRounds: number;
  roundsRemaining: number;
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
  status: 'pending' | 'active' | 'rejected' | 'cancelled' | 'expired';
  createdAt: number;
}

export interface CombatReport {
  id: string;
  attackerId: string;
  defenderId: string;
  originTileIndex: number;
  targetTileIndex: number;
  attackScore: number;
  defenseScore: number;
  attackerRoll: number;
  defenderRoll: number;
  attackerWon: boolean;
  territoryCaptured: boolean;
  attackerLosses: UnitCounts;
  defenderLosses: UnitCounts;
  timestamp: number;
}

export interface RoomSettings {
  mapId: MapId;
  maxPlayers: number;
  startingCash: number;
  startingSupplies: number;
  passStartCash: number;
  passStartSupplies: number;
  doubleStartCash: boolean;
  vacationCash: boolean;
  auctionEnabled: boolean;
  doubleRentOnFullSet: boolean;
  mortgageEnabled: boolean;
  dominationThreshold: number;
  maxAttacksPerTurn: number;
  turnTimerSeconds: number;
}

export const DEFAULT_SETTINGS: RoomSettings = {
  mapId: 'classic_world',
  maxPlayers: 6,
  startingCash: 1800,
  startingSupplies: 120,
  passStartCash: 250,
  passStartSupplies: 50,
  doubleStartCash: true,
  vacationCash: true,
  auctionEnabled: true,
  doubleRentOnFullSet: true,
  mortgageEnabled: true,
  dominationThreshold: 14,
  maxAttacksPerTurn: 2,
  turnTimerSeconds: 75,
};

export type PlayerAvatarId =
  | 'crown'
  | 'rocket'
  | 'gem'
  | 'flame'
  | 'ghost'
  | 'star'
  | 'bolt'
  | 'cat';

export const PLAYER_COLORS = [
  '#ef4444',
  '#3b82f6',
  '#10b981',
  '#f59e0b',
  '#a855f7',
  '#ec4899',
  '#06b6d4',
  '#84cc16',
] as const;

export interface PlayerState {
  id: string;
  name: string;
  color: string;
  avatar: PlayerAvatarId;
  isBot: boolean;
  isHost: boolean;
  connected: boolean;
  money: number;
  supplies: number;
  position: number;
  inPrison: boolean;
  prisonTurns: number;
  bankrupt: boolean;
  doublesStreak: number;
  hand: TacticalCard[];
  rentImmunityCharges: number;
  nextAttackBonus: number;
  attacksUsedThisTurn: number;
  sessionId?: string;
}

export interface PropertyState {
  ownerId: string | null;
  mortgaged: boolean;
  buildings: TerritoryBuildings;
  units: UnitCounts;
}

export type TurnPhase =
  | 'lobby'
  | 'rolling'
  | 'awaiting_buy'
  | 'auction'
  | 'paying_debt'
  | 'turn_end'
  | 'game_over';

export interface AuctionState {
  tileIndex: number;
  currentBid: number;
  highestBidderId: string | null;
  passedPlayerIds: string[];
  endsAt: number;
}

export interface DebtState {
  playerId: string;
  amount: number;
  creditorId: string | null;
  reason: string;
}

export interface LogEntry {
  id: string;
  timestamp: number;
  text: string;
  playerId?: string;
  type:
    | 'info'
    | 'roll'
    | 'buy'
    | 'rent'
    | 'card'
    | 'prison'
    | 'diplomacy'
    | 'military'
    | 'ceasefire'
    | 'auction'
    | 'bankrupt'
    | 'system';
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderColor: string;
  text: string;
  timestamp: number;
}

export interface DrawnCardBanner {
  deck: 'war_chest' | 'diplomatic_summit';
  title: string;
  description: string;
  category: TacticalCard['category'];
  playerId: string;
  addedToHand: boolean;
  timestamp: number;
}

export interface GameState {
  roomCode: string;
  isPublic: boolean;
  phase: TurnPhase;
  settings: RoomSettings;
  players: PlayerState[];
  currentTurnIndex: number;
  roundNumber: number;
  lastDice: [number, number] | null;
  hasRolledThisTurn: boolean;
  canRollAgain: boolean;
  properties: Record<number, PropertyState>;
  vacationPot: number;
  auction: AuctionState | null;
  pendingDebt: DebtState | null;
  alliances: Alliance[];
  allianceProposals: AllianceProposal[];
  ceasefires: CeasefirePact[];
  contracts: DiplomaticContract[];
  lastCombat: CombatReport | null;
  logs: LogEntry[];
  chat: ChatMessage[];
  lastCard: DrawnCardBanner | null;
  winnerId: string | null;
  winReason: string | null;
  turnEndsAt: number | null;
  turnCount: number;
}

export interface PublicRoomSummary {
  roomCode: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  phase: TurnPhase;
  mapId: MapId;
}

export function getUnitUnlockStatus(
  tile: TileData | undefined,
  prop: PropertyState | undefined,
  unitType: UnitType
): { unlocked: boolean; reason: string | null } {
  const spec = UNIT_SPECS[unitType];
  if (!tile || !prop) {
    return { unlocked: false, reason: 'Select a property' };
  }
  if (tile.type !== 'property') {
    return { unlocked: false, reason: 'Only developed city properties can recruit armies' };
  }
  if (prop.mortgaged) {
    return { unlocked: false, reason: 'Property is mortgaged' };
  }
  if (prop.buildings.houses === 0) {
    return {
      unlocked: false,
      reason: `Undeveloped: build ${spec.requiredHouses === 5 ? 'a Hotel' : `${spec.requiredHouses} House(s)`}${
        spec.requiresMilitaryBase ? ' + Military Base' : ''
      }`,
    };
  }

  const missing: string[] = [];
  if (prop.buildings.houses < spec.requiredHouses) {
    if (spec.requiredHouses === 5) {
      missing.push(`Hotel (currently ${prop.buildings.houses}/4 Houses)`);
    } else {
      missing.push(`${spec.requiredHouses} Houses (currently ${prop.buildings.houses})`);
    }
  }
  if (spec.requiresMilitaryBase && !prop.buildings.militaryBase) {
    missing.push('Military Base');
  }

  if (missing.length > 0) {
    return { unlocked: false, reason: `Requires ${missing.join(' + ')}` };
  }
  return { unlocked: true, reason: null };
}
