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

export type UnitType = 'infantry' | 'tank' | 'artillery' | 'drone';

export interface UnitCounts {
  infantry: number;
  tank: number;
  artillery: number;
  drone: number;
}

export const EMPTY_UNITS: UnitCounts = {
  infantry: 0,
  tank: 0,
  artillery: 0,
  drone: 0,
};

export interface UnitSpec {
  id: UnitType;
  name: string;
  cashCost: number;
  supplyCost: number;
  attack: number;
  defense: number;
  requiresBase: boolean;
  description: string;
}

export const UNIT_SPECS: Record<UnitType, UnitSpec> = {
  infantry: {
    id: 'infantry',
    name: 'Infantry',
    cashCost: 40,
    supplyCost: 5,
    attack: 2,
    defense: 3,
    requiresBase: false,
    description: 'Versatile frontline troops for garrisoning and capturing territories.',
  },
  tank: {
    id: 'tank',
    name: 'Battle Tank',
    cashCost: 95,
    supplyCost: 20,
    attack: 6,
    defense: 5,
    requiresBase: true,
    description: 'Heavy armored spearhead. Requires a Military Base to deploy.',
  },
  artillery: {
    id: 'artillery',
    name: 'Artillery',
    cashCost: 130,
    supplyCost: 30,
    attack: 8,
    defense: 3,
    requiresBase: true,
    description: 'High-impact siege battery. Ignores 50% of enemy Fort defense.',
  },
  drone: {
    id: 'drone',
    name: 'Strike Drone',
    cashCost: 110,
    supplyCost: 25,
    attack: 5,
    defense: 4,
    requiresBase: false,
    description: 'Fast tactical unit that boosts attack and air defense.',
  },
};

export type BuildingType = 'commercial' | 'factory' | 'fort' | 'militaryBase';

export interface TerritoryBuildings {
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
  commercialCost?: number;
  rents?: number[]; // [base, 1 comm, 2 comm, 3 comm]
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
  playerBId: string | null; // null = global ceasefire across all players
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
  rentDiscountPercent: 0 | 50 | 100; // 100 = full rent immunity between parties
  cashPerRoundFromTo: number; // positive = from->to, negative = to->from
  suppliesPerRoundFromTo: number; // positive = from->to, negative = to->from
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
  dominationThreshold: number; // territories needed for domination victory (0 = disabled)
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
  '#ef4444', // Crimson
  '#3b82f6', // Cobalt
  '#10b981', // Emerald
  '#f59e0b', // Amber
  '#a855f7', // Violet
  '#ec4899', // Rose
  '#06b6d4', // Cyan
  '#84cc16', // Lime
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
