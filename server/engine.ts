import { getBoardTiles, getColorGroupTiles, isOwnableTile } from '../shared/board';
import {
  STARTER_CEASEFIRE_CARD,
  STARTER_SUPPLY_CARD,
  WAR_AND_DIPLOMACY_DECK,
} from '../shared/cards';
import {
  BuildingType,
  ColorGroup,
  DEFAULT_SETTINGS,
  EMPTY_UNITS,
  GameState,
  getUnitUnlockStatus,
  LogEntry,
  PLAYER_COLORS,
  PlayerAvatarId,
  PlayerState,
  TacticalCard,
  TileData,
  UNIT_ORDER,
  UNIT_SPECS,
  UnitCounts,
  UnitType,
} from '../shared/types';

const AVATARS: PlayerAvatarId[] = ['crown', 'rocket', 'gem', 'flame', 'ghost', 'star', 'bolt', 'cat'];

export interface ServerRoom {
  state: GameState;
  deck: TacticalCard[];
}

function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function addLog(
  state: GameState,
  text: string,
  type: LogEntry['type'] = 'info',
  playerId?: string
): void {
  state.logs.push({
    id: uid('log'),
    timestamp: Date.now(),
    text,
    type,
    playerId,
  });
  if (state.logs.length > 180) {
    state.logs = state.logs.slice(-180);
  }
}

export function createRoom(
  roomCode: string,
  hostId: string,
  hostName: string,
  isPublic: boolean,
  avatar?: PlayerAvatarId,
  color?: string
): ServerRoom {
  const host: PlayerState = {
    id: hostId,
    name: hostName.trim().slice(0, 18) || 'Commander 1',
    color: color || PLAYER_COLORS[0],
    avatar: avatar || AVATARS[0],
    isBot: false,
    isHost: true,
    connected: true,
    money: DEFAULT_SETTINGS.startingCash,
    supplies: DEFAULT_SETTINGS.startingSupplies,
    position: 0,
    inPrison: false,
    prisonTurns: 0,
    bankrupt: false,
    doublesStreak: 0,
    hand: [],
    rentImmunityCharges: 0,
    nextAttackBonus: 0,
    attacksUsedThisTurn: 0,
  };

  const state: GameState = {
    roomCode,
    isPublic,
    phase: 'lobby',
    settings: { ...DEFAULT_SETTINGS },
    players: [host],
    currentTurnIndex: 0,
    roundNumber: 1,
    lastDice: null,
    hasRolledThisTurn: false,
    canRollAgain: false,
    properties: {},
    vacationPot: 0,
    auction: null,
    pendingDebt: null,
    alliances: [],
    allianceProposals: [],
    ceasefires: [],
    contracts: [],
    lastCombat: null,
    logs: [],
    chat: [],
    lastCard: null,
    winnerId: null,
    winReason: null,
    turnEndsAt: null,
    turnCount: 0,
  };

  addLog(state, `${host.name} established Command Room ${roomCode}.`, 'system', host.id);

  return {
    state,
    deck: shuffle(WAR_AND_DIPLOMACY_DECK),
  };
}

export function getPlayer(state: GameState, playerId: string): PlayerState | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getCurrentPlayer(state: GameState): PlayerState | undefined {
  return state.players[state.currentTurnIndex];
}

export function getActivePlayers(state: GameState): PlayerState[] {
  return state.players.filter((p) => !p.bankrupt);
}

export function totalUnits(u: UnitCounts): number {
  return UNIT_ORDER.reduce((sum, k) => sum + u[k], 0);
}

export function getUnitPower(u: UnitCounts, mode: 'attack' | 'defense'): number {
  return UNIT_ORDER.reduce((sum, k) => sum + u[k] * UNIT_SPECS[k][mode], 0);
}

export function getUnitMaintenance(u: UnitCounts): number {
  return UNIT_ORDER.reduce((sum, k) => sum + u[k] * UNIT_SPECS[k].maintenanceCost, 0);
}

export function getPlayerMaintenance(state: GameState, playerId: string): number {
  let total = 0;
  for (const prop of Object.values(state.properties)) {
    if (prop.ownerId === playerId) {
      total += getUnitMaintenance(prop.units);
    }
  }
  return total;
}

export function getGarrisonCap(state: GameState, tileIndex: number): number {
  const prop = state.properties[tileIndex];
  if (!prop) return 6;
  return 6 + prop.buildings.houses * 2 + prop.buildings.fort * 4 + (prop.buildings.militaryBase ? 6 : 0);
}

export function getPlayerOwnedCount(state: GameState, playerId: string): number {
  return Object.values(state.properties).filter((p) => p.ownerId === playerId).length;
}

export function getPlayerTotalMilitaryPower(state: GameState, playerId: string): number {
  let power = 0;
  for (const prop of Object.values(state.properties)) {
    if (prop.ownerId !== playerId) continue;
    power += getUnitPower(prop.units, 'attack') + getUnitPower(prop.units, 'defense');
    power += prop.buildings.fort * 4 + (prop.buildings.militaryBase ? 8 : 0);
  }
  return power;
}

export function getPlayerNetWorth(state: GameState, playerId: string): number {
  const player = getPlayer(state, playerId);
  if (!player || player.bankrupt) return 0;
  const tiles = getBoardTiles(state.settings.mapId);
  let total = player.money + Math.floor(player.supplies * 1.5);
  for (const [tileIdxStr, prop] of Object.entries(state.properties)) {
    if (prop.ownerId !== playerId) continue;
    const tile = tiles[Number(tileIdxStr)];
    if (!tile || !tile.price) continue;
    total += prop.mortgaged ? Math.floor(tile.price / 2) : tile.price;
    total += prop.buildings.houses * (tile.houseCost ?? 50);
    total += prop.buildings.commercial * (tile.commercialCost ?? 60);
    total += prop.buildings.factory * 120;
    total += prop.buildings.fort * 100;
    if (prop.buildings.militaryBase) total += 180;
    for (const k of UNIT_ORDER) {
      total += prop.units[k] * UNIT_SPECS[k].cashCost;
    }
  }
  return total;
}

export function areAllied(state: GameState, aId: string, bId: string): boolean {
  return state.alliances.some(
    (al) => (al.playerAId === aId && al.playerBId === bId) || (al.playerAId === bId && al.playerBId === aId)
  );
}

export function getActiveCeasefire(state: GameState, aId: string, bId: string) {
  return state.ceasefires.find(
    (cf) =>
      cf.roundsRemaining > 0 &&
      (cf.playerBId === null ||
        (cf.playerAId === aId && cf.playerBId === bId) ||
        (cf.playerAId === bId && cf.playerBId === aId))
  );
}

export function getActiveNonAggressionContract(state: GameState, aId: string, bId: string) {
  return state.contracts.find(
    (c) =>
      c.status === 'active' &&
      c.nonAggression &&
      c.roundsRemaining > 0 &&
      ((c.fromPlayerId === aId && c.toPlayerId === bId) ||
        (c.fromPlayerId === bId && c.toPlayerId === aId))
  );
}

export function startGame(room: ServerRoom): string | null {
  const { state } = room;
  if (state.phase !== 'lobby') return 'Game already started.';
  if (state.players.length < 2) return 'Need at least 2 players to start.';

  const tiles = getBoardTiles(state.settings.mapId);
  state.properties = {};
  for (const tile of tiles) {
    if (isOwnableTile(tile)) {
      state.properties[tile.index] = {
        ownerId: null,
        mortgaged: false,
        buildings: { houses: 0, commercial: 0, factory: 0, fort: 0, militaryBase: false },
        units: { ...EMPTY_UNITS },
      };
    }
  }

  for (const p of state.players) {
    p.money = state.settings.startingCash;
    p.supplies = state.settings.startingSupplies;
    p.position = 0;
    p.inPrison = false;
    p.prisonTurns = 0;
    p.bankrupt = false;
    p.doublesStreak = 0;
    p.rentImmunityCharges = 0;
    p.nextAttackBonus = 0;
    p.attacksUsedThisTurn = 0;
    p.hand = [
      { ...STARTER_CEASEFIRE_CARD, id: uid('card') },
      { ...STARTER_SUPPLY_CARD, id: uid('card') },
    ];
  }

  room.deck = shuffle(WAR_AND_DIPLOMACY_DECK);
  state.currentTurnIndex = 0;
  state.roundNumber = 1;
  state.phase = 'rolling';
  state.lastDice = null;
  state.hasRolledThisTurn = false;
  state.canRollAgain = false;
  state.vacationPot = 0;
  state.auction = null;
  state.pendingDebt = null;
  state.alliances = [];
  state.allianceProposals = [];
  state.ceasefires = [];
  state.contracts = [];
  state.lastCombat = null;
  state.lastCard = null;
  state.winnerId = null;
  state.winReason = null;
  state.turnCount = 1;
  refreshTurnTimer(state);

  const first = getCurrentPlayer(state);
  addLog(
    state,
    `Campaign begun! Build Houses/Hotels to unlock military units. ${first?.name}'s turn.`,
    'system',
    first?.id
  );
  return null;
}

export function refreshTurnTimer(state: GameState): void {
  if (state.settings.turnTimerSeconds > 0 && state.phase !== 'lobby' && state.phase !== 'game_over') {
    state.turnEndsAt = Date.now() + state.settings.turnTimerSeconds * 1000;
  } else {
    state.turnEndsAt = null;
  }
}

export function ownsFullGroup(state: GameState, playerId: string, group: ColorGroup): boolean {
  const groupTiles = getColorGroupTiles(state.settings.mapId, group);
  return groupTiles.every((t) => state.properties[t.index]?.ownerId === playerId);
}

export function calculateRent(state: GameState, tile: TileData, diceTotal: number, payerId: string): number {
  const prop = state.properties[tile.index];
  if (!prop || !prop.ownerId || prop.mortgaged) return 0;

  const owner = getPlayer(state, prop.ownerId);
  if (!owner || owner.bankrupt) return 0;

  let rent = 0;
  if (tile.type === 'property' && tile.rents) {
    const h = prop.buildings.houses;
    if (h > 0) {
      rent = tile.rents[Math.min(h, 5)] ?? tile.rents[0];
    } else {
      const base = tile.rents[0];
      rent =
        tile.colorGroup && state.settings.doubleRentOnFullSet && ownsFullGroup(state, owner.id, tile.colorGroup)
          ? base * 2
          : base;
    }
    if (prop.buildings.commercial > 0) {
      rent = Math.round(rent * (1 + prop.buildings.commercial * 0.25));
    }
  } else if (tile.type === 'airbase') {
    const tiles = getBoardTiles(state.settings.mapId);
    const ownedCount = tiles.filter(
      (t) => t.type === 'airbase' && state.properties[t.index]?.ownerId === owner.id
    ).length;
    rent = 25 * Math.pow(2, Math.max(0, ownedCount - 1));
  } else if (tile.type === 'utility') {
    const tiles = getBoardTiles(state.settings.mapId);
    const ownedCount = tiles.filter(
      (t) => t.type === 'utility' && state.properties[t.index]?.ownerId === owner.id
    ).length;
    rent = (ownedCount >= 2 ? 10 : 4) * Math.max(2, diceTotal);
  }

  let bestDiscount = areAllied(state, owner.id, payerId) ? 50 : 0;
  for (const c of state.contracts) {
    if (
      c.status === 'active' &&
      c.roundsRemaining > 0 &&
      ((c.fromPlayerId === owner.id && c.toPlayerId === payerId) ||
        (c.fromPlayerId === payerId && c.toPlayerId === owner.id))
    ) {
      bestDiscount = Math.max(bestDiscount, c.rentDiscountPercent);
    }
  }

  if (bestDiscount >= 100) return 0;
  if (bestDiscount > 0) {
    rent = Math.floor((rent * (100 - bestDiscount)) / 100);
  }
  return rent;
}

function checkWinConditions(state: GameState): boolean {
  const remaining = getActivePlayers(state);
  if (remaining.length <= 1) {
    state.winnerId = remaining[0]?.id ?? null;
    state.winReason = 'Last Commander Standing';
    state.phase = 'game_over';
    state.turnEndsAt = null;
    if (remaining[0]) {
      addLog(state, `${remaining[0].name} achieved Total Victory!`, 'system', remaining[0].id);
    }
    return true;
  }

  if (state.settings.dominationThreshold > 0) {
    for (const p of remaining) {
      const owned = getPlayerOwnedCount(state, p.id);
      if (owned >= state.settings.dominationThreshold) {
        state.winnerId = p.id;
        state.winReason = `Territorial Domination (${owned} Territories Controlled)`;
        state.phase = 'game_over';
        state.turnEndsAt = null;
        addLog(
          state,
          `${p.name} won by Territorial Domination (${owned} territories)!`,
          'system',
          p.id
        );
        return true;
      }
    }
  }

  return false;
}

function advanceTurnPhase(state: GameState): void {
  if (checkWinConditions(state)) return;
  const current = getCurrentPlayer(state);
  if (!current || current.bankrupt) {
    endTurn(state, true);
    return;
  }
  if (state.canRollAgain && !current.inPrison) {
    state.phase = 'rolling';
    state.hasRolledThisTurn = false;
  } else {
    state.phase = 'turn_end';
  }
  refreshTurnTimer(state);
}

function chargePlayer(
  state: GameState,
  player: PlayerState,
  amount: number,
  creditorId: string | null,
  reason: string
): void {
  if (amount <= 0) {
    advanceTurnPhase(state);
    return;
  }

  if (player.money >= amount) {
    player.money -= amount;
    if (creditorId) {
      const creditor = getPlayer(state, creditorId);
      if (creditor && !creditor.bankrupt) {
        creditor.money += amount;
        addLog(state, `${player.name} paid $${amount} to ${creditor.name} (${reason}).`, 'rent', player.id);
      }
    } else if (state.settings.vacationCash) {
      state.vacationPot += amount;
      addLog(state, `${player.name} paid $${amount} to Neutral Zone pot (${reason}).`, 'info', player.id);
    } else {
      addLog(state, `${player.name} paid $${amount} to Treasury (${reason}).`, 'info', player.id);
    }
    advanceTurnPhase(state);
  } else {
    state.pendingDebt = {
      playerId: player.id,
      amount,
      creditorId,
      reason,
    };
    state.phase = 'paying_debt';
    addLog(state, `${player.name} owes $${amount} (${reason}) and must raise funds!`, 'rent', player.id);
    refreshTurnTimer(state);
  }
}

export function payPendingDebt(state: GameState, playerId: string): string | null {
  if (state.phase !== 'paying_debt' || !state.pendingDebt) return 'No pending debt.';
  if (state.pendingDebt.playerId !== playerId) return 'Not your debt.';
  const player = getPlayer(state, playerId);
  if (!player) return 'Player not found.';
  if (player.money < state.pendingDebt.amount) {
    return `Need $${state.pendingDebt.amount - player.money} more to settle debt.`;
  }

  const { amount, creditorId, reason } = state.pendingDebt;
  state.pendingDebt = null;
  chargePlayer(state, player, amount, creditorId, reason);
  return null;
}

function sendToPrison(state: GameState, player: PlayerState, reason: string): void {
  player.position = 10;
  player.inPrison = true;
  player.prisonTurns = 0;
  player.doublesStreak = 0;
  state.canRollAgain = false;
  addLog(state, `${player.name} was sent to Detention (${reason})!`, 'prison', player.id);
  state.phase = 'turn_end';
  refreshTurnTimer(state);
}

function movePlayerTo(
  room: ServerRoom,
  player: PlayerState,
  targetIndex: number,
  collectStart: boolean,
  diceTotal: number
): void {
  const { state } = room;
  const oldPos = player.position;
  const passedStart = collectStart && (targetIndex < oldPos || targetIndex === 0);

  if (passedStart) {
    const landedExactStart = targetIndex === 0 && state.settings.doubleStartCash;
    const cashBonus = landedExactStart ? state.settings.passStartCash * 2 : state.settings.passStartCash;
    const supplyBonus = state.settings.passStartSupplies;
    player.money += cashBonus;
    player.supplies += supplyBonus;
    addLog(
      state,
      `${player.name} ${landedExactStart ? 'landed on START (2x!)' : 'passed START'}: +$${cashBonus}, +${supplyBonus} Supplies.`,
      'info',
      player.id
    );
  }

  player.position = targetIndex;
  resolveLanding(room, player, diceTotal);
}

function drawTacticalCard(room: ServerRoom, preferredDeck: 'war_chest' | 'diplomatic_summit'): TacticalCard {
  if (room.deck.length === 0) {
    room.deck = shuffle(WAR_AND_DIPLOMACY_DECK);
  }
  const idx = room.deck.findIndex((c) => c.deck === preferredDeck);
  const card = idx >= 0 ? room.deck.splice(idx, 1)[0] : room.deck.shift()!;
  return { ...card, id: uid('card') };
}

export function resolveLanding(room: ServerRoom, player: PlayerState, diceTotal: number): void {
  const { state } = room;
  const tiles = getBoardTiles(state.settings.mapId);
  const tile = tiles[player.position];

  switch (tile.type) {
    case 'start':
      advanceTurnPhase(state);
      break;

    case 'prison':
      addLog(state, `${player.name} is inspecting Detention.`, 'info', player.id);
      advanceTurnPhase(state);
      break;

    case 'vacation':
      if (state.settings.vacationCash && state.vacationPot > 0) {
        const pot = state.vacationPot;
        state.vacationPot = 0;
        player.money += pot;
        addLog(state, `${player.name} secured $${pot} from the Neutral Zone pot!`, 'buy', player.id);
      } else {
        addLog(state, `${player.name} is stationed in the Neutral Zone.`, 'info', player.id);
      }
      advanceTurnPhase(state);
      break;

    case 'go_to_prison':
      sendToPrison(state, player, 'captured at border');
      break;

    case 'tax': {
      const amount = tile.taxAmount ?? 100;
      chargePlayer(state, player, amount, null, tile.name);
      break;
    }

    case 'war_chest':
    case 'diplomatic_summit': {
      const card = drawTacticalCard(room, tile.type);
      const canHold = player.hand.length < 6;
      if (canHold) {
        player.hand.push(card);
        addLog(
          state,
          `${player.name} drew "${card.title}" and added it to their Card Collection.`,
          'card',
          player.id
        );
      } else {
        player.supplies += 30;
        addLog(
          state,
          `${player.name}'s hand is full — converted "${card.title}" into +30 Supplies.`,
          'card',
          player.id
        );
      }
      state.lastCard = {
        deck: tile.type,
        title: card.title,
        description: card.description,
        category: card.category,
        playerId: player.id,
        addedToHand: canHold,
        timestamp: Date.now(),
      };
      advanceTurnPhase(state);
      break;
    }

    case 'property':
    case 'airbase':
    case 'utility': {
      const prop = state.properties[tile.index];
      if (!prop || !prop.ownerId) {
        state.phase = 'awaiting_buy';
        refreshTurnTimer(state);
      } else if (prop.ownerId === player.id) {
        advanceTurnPhase(state);
      } else if (prop.mortgaged) {
        addLog(state, `${tile.name} is mortgaged — no rent due.`, 'info', player.id);
        advanceTurnPhase(state);
      } else {
        if (player.rentImmunityCharges > 0) {
          player.rentImmunityCharges -= 1;
          addLog(
            state,
            `${player.name} invoked Diplomatic Immunity — waived rent at ${tile.name}!`,
            'diplomacy',
            player.id
          );
          advanceTurnPhase(state);
          break;
        }
        const rent = calculateRent(state, tile, diceTotal, player.id);
        if (rent === 0) {
          addLog(state, `${player.name} passed through ${tile.name} rent-free under treaty!`, 'diplomacy', player.id);
          advanceTurnPhase(state);
        } else {
          chargePlayer(state, player, rent, prop.ownerId, `rent at ${tile.name}`);
        }
      }
      break;
    }
  }
}

export function rollDice(room: ServerRoom, playerId: string): string | null {
  const { state } = room;
  if (state.phase !== 'rolling') return 'Cannot roll right now.';
  const current = getCurrentPlayer(state);
  if (!current || current.id !== playerId) return 'Not your turn.';

  const d1 = Math.floor(Math.random() * 6) + 1;
  const d2 = Math.floor(Math.random() * 6) + 1;
  const total = d1 + d2;
  const isDoubles = d1 === d2;

  state.lastDice = [d1, d2];
  state.hasRolledThisTurn = true;
  addLog(
    state,
    `${current.name} rolled ${d1} + ${d2} = ${total}${isDoubles ? ' (DOUBLES!)' : ''}`,
    'roll',
    current.id
  );

  if (current.inPrison) {
    if (isDoubles) {
      current.inPrison = false;
      current.prisonTurns = 0;
      current.doublesStreak = 0;
      state.canRollAgain = false;
      addLog(state, `${current.name} rolled doubles and escaped Detention!`, 'prison', current.id);
      movePlayerTo(room, current, (current.position + total) % 40, true, total);
      return null;
    }

    current.prisonTurns += 1;
    if (current.prisonTurns >= 3) {
      current.inPrison = false;
      current.prisonTurns = 0;
      state.canRollAgain = false;
      addLog(state, `${current.name} served 3 turns and paid $50 Detention bail.`, 'prison', current.id);
      if (current.money >= 50) {
        current.money -= 50;
        if (state.settings.vacationCash) state.vacationPot += 50;
        movePlayerTo(room, current, (current.position + total) % 40, true, total);
      } else {
        current.position = (current.position + total) % 40;
        chargePlayer(state, current, 50, null, 'Detention Bail');
      }
      return null;
    }

    addLog(state, `${current.name} remains in Detention (${current.prisonTurns}/3).`, 'prison', current.id);
    state.canRollAgain = false;
    state.phase = 'turn_end';
    refreshTurnTimer(state);
    return null;
  }

  if (isDoubles) {
    current.doublesStreak += 1;
    if (current.doublesStreak >= 3) {
      sendToPrison(state, current, '3 consecutive doubles');
      return null;
    }
    state.canRollAgain = true;
  } else {
    current.doublesStreak = 0;
    state.canRollAgain = false;
  }

  movePlayerTo(room, current, (current.position + total) % 40, true, total);
  return null;
}

export function payPrisonBail(state: GameState, playerId: string): string | null {
  if (state.phase !== 'rolling') return 'Can only pay bail at turn start.';
  const current = getCurrentPlayer(state);
  if (!current || current.id !== playerId) return 'Not your turn.';
  if (!current.inPrison) return 'Not in Detention.';
  if (current.money < 50) return 'Need $50 for bail.';

  current.money -= 50;
  if (state.settings.vacationCash) state.vacationPot += 50;
  current.inPrison = false;
  current.prisonTurns = 0;
  addLog(state, `${current.name} paid $50 bail and exited Detention.`, 'prison', current.id);
  refreshTurnTimer(state);
  return null;
}

export function buyCurrentProperty(state: GameState, playerId: string): string | null {
  if (state.phase !== 'awaiting_buy') return 'Nothing available to acquire.';
  const current = getCurrentPlayer(state);
  if (!current || current.id !== playerId) return 'Not your turn.';

  const tiles = getBoardTiles(state.settings.mapId);
  const tile = tiles[current.position];
  if (!tile || !isOwnableTile(tile) || !tile.price) return 'Tile cannot be bought.';

  const prop = state.properties[tile.index];
  if (!prop || prop.ownerId) return 'Territory already claimed.';
  if (current.money < tile.price) return 'Insufficient funds.';

  current.money -= tile.price;
  prop.ownerId = current.id;
  // Undeveloped properties start with 0 units — must build at least 1 House to recruit!
  addLog(
    state,
    `${current.name} acquired ${tile.name} for $${tile.price} (undeveloped — build Houses to recruit).`,
    'buy',
    current.id
  );
  advanceTurnPhase(state);
  return null;
}

export function passCurrentProperty(state: GameState, playerId: string): string | null {
  if (state.phase !== 'awaiting_buy') return 'Nothing to pass.';
  const current = getCurrentPlayer(state);
  if (!current || current.id !== playerId) return 'Not your turn.';

  const tiles = getBoardTiles(state.settings.mapId);
  const tile = tiles[current.position];

  if (state.settings.auctionEnabled && getActivePlayers(state).length >= 2) {
    state.auction = {
      tileIndex: tile.index,
      currentBid: 0,
      highestBidderId: null,
      passedPlayerIds: [],
      endsAt: Date.now() + 12000,
    };
    state.phase = 'auction';
    state.turnEndsAt = null;
    addLog(state, `${current.name} declined ${tile.name} — Auction opened!`, 'auction', current.id);
  } else {
    addLog(state, `${current.name} passed on ${tile.name}.`, 'info', current.id);
    advanceTurnPhase(state);
  }
  return null;
}

export function placeAuctionBid(state: GameState, playerId: string, amount: number): string | null {
  if (state.phase !== 'auction' || !state.auction) return 'No active auction.';
  const player = getPlayer(state, playerId);
  if (!player || player.bankrupt) return 'Cannot bid.';
  if (state.auction.passedPlayerIds.includes(playerId)) return 'Already passed.';

  const minBid = state.auction.currentBid === 0 ? 10 : state.auction.currentBid + 10;
  if (amount < minBid) return `Minimum bid is $${minBid}.`;
  if (amount > player.money) return 'Not enough cash.';

  state.auction.currentBid = amount;
  state.auction.highestBidderId = playerId;
  state.auction.endsAt = Date.now() + 8000;
  addLog(state, `${player.name} bid $${amount}`, 'auction', player.id);
  return null;
}

export function passAuction(state: GameState, playerId: string): string | null {
  if (state.phase !== 'auction' || !state.auction) return 'No active auction.';
  const player = getPlayer(state, playerId);
  if (!player || player.bankrupt) return 'Invalid player.';
  if (state.auction.highestBidderId === playerId) return 'You hold the highest bid!';

  if (!state.auction.passedPlayerIds.includes(playerId)) {
    state.auction.passedPlayerIds.push(playerId);
  }

  const remainingBidders = getActivePlayers(state).filter(
    (p) => !state.auction!.passedPlayerIds.includes(p.id)
  );
  if (
    remainingBidders.length === 0 ||
    (remainingBidders.length === 1 && remainingBidders[0].id === state.auction.highestBidderId)
  ) {
    resolveAuction(state);
  }
  return null;
}

export function resolveAuction(state: GameState): void {
  if (state.phase !== 'auction' || !state.auction) return;
  const auction = state.auction;
  const tiles = getBoardTiles(state.settings.mapId);
  const tile = tiles[auction.tileIndex];

  if (auction.highestBidderId && auction.currentBid > 0) {
    const winner = getPlayer(state, auction.highestBidderId);
    if (winner && !winner.bankrupt && winner.money >= auction.currentBid) {
      winner.money -= auction.currentBid;
      state.properties[tile.index].ownerId = winner.id;
      addLog(
        state,
        `${winner.name} won ${tile.name} at auction for $${auction.currentBid}!`,
        'auction',
        winner.id
      );
    }
  } else {
    addLog(state, `No bids for ${tile.name} — remains neutral.`, 'auction');
  }

  state.auction = null;
  advanceTurnPhase(state);
}

// ==================== PROPERTY UPGRADES (HOUSES/HOTEL + STRATEGIC BUILDINGS) ====================

export function buildStructure(
  state: GameState,
  playerId: string,
  tileIndex: number,
  building: BuildingType
): string | null {
  if (state.phase === 'lobby' || state.phase === 'game_over' || state.phase === 'auction') {
    return 'Cannot build during this phase.';
  }
  const player = getPlayer(state, playerId);
  if (!player || player.bankrupt) return 'Invalid player.';

  const tiles = getBoardTiles(state.settings.mapId);
  const tile = tiles[tileIndex];
  const prop = state.properties[tileIndex];
  if (!tile || !prop || prop.ownerId !== playerId) return 'You do not own this territory.';
  if (tile.type !== 'property') return 'Upgrades can only be built on city properties.';
  if (prop.mortgaged) return 'Unmortgage this property before constructing buildings.';

  if (building === 'house') {
    if (prop.buildings.houses >= 5) return 'Hotel already constructed (max development).';
    const cost = tile.houseCost ?? 100;
    if (player.money < cost) return `Need $${cost} to build.`;
    player.money -= cost;
    prop.buildings.houses += 1;
    const label = prop.buildings.houses === 5 ? 'a Hotel' : `House #${prop.buildings.houses}`;
    addLog(
      state,
      `${player.name} built ${label} in ${tile.name} ($${cost}).`,
      'buy',
      player.id
    );
    return null;
  }

  if (building === 'commercial') {
    if (prop.buildings.commercial >= 3) return 'Max Commercial level (3) reached.';
    const cost = tile.commercialCost ?? 100;
    if (player.money < cost) return `Need $${cost} to build Commercial Building.`;
    player.money -= cost;
    prop.buildings.commercial += 1;
    addLog(
      state,
      `${player.name} constructed Commercial Lv.${prop.buildings.commercial} in ${tile.name} ($${cost}).`,
      'buy',
      player.id
    );
    return null;
  }

  if (building === 'factory') {
    if (prop.buildings.factory >= 2) return 'Max Factory level (2) reached.';
    const cashCost = 120;
    const supCost = 20;
    if (player.money < cashCost || player.supplies < supCost) {
      return `Need $${cashCost} & ${supCost} Supplies to build a Factory.`;
    }
    player.money -= cashCost;
    player.supplies -= supCost;
    prop.buildings.factory += 1;
    addLog(
      state,
      `${player.name} built Factory Lv.${prop.buildings.factory} in ${tile.name} (+25 Sup/turn).`,
      'buy',
      player.id
    );
    return null;
  }

  if (building === 'fort') {
    if (prop.buildings.fort >= 2) return 'Max Fort level (2) reached.';
    const cashCost = 100;
    const supCost = 15;
    if (player.money < cashCost || player.supplies < supCost) {
      return `Need $${cashCost} & ${supCost} Supplies to build a Fort.`;
    }
    player.money -= cashCost;
    player.supplies -= supCost;
    prop.buildings.fort += 1;
    addLog(
      state,
      `${player.name} fortified ${tile.name} (Fort Lv.${prop.buildings.fort}, +4 DEF).`,
      'military',
      player.id
    );
    return null;
  }

  if (building === 'militaryBase') {
    if (prop.buildings.militaryBase) return 'Military Base already constructed here.';
    const cashCost = 180;
    const supCost = 40;
    if (player.money < cashCost || player.supplies < supCost) {
      return `Need $${cashCost} & ${supCost} Supplies to establish a Military Base.`;
    }
    player.money -= cashCost;
    player.supplies -= supCost;
    prop.buildings.militaryBase = true;
    addLog(
      state,
      `${player.name} built a Military Base in ${tile.name} (Tanks & Artillery unlocked with Hotel!).`,
      'military',
      player.id
    );
    return null;
  }

  return 'Unknown building type.';
}

export function sellStructure(
  state: GameState,
  playerId: string,
  tileIndex: number,
  building: BuildingType
): string | null {
  if (state.phase === 'lobby' || state.phase === 'game_over' || state.phase === 'auction') {
    return 'Cannot dismantle right now.';
  }
  const player = getPlayer(state, playerId);
  if (!player || player.bankrupt) return 'Invalid player.';
  const tiles = getBoardTiles(state.settings.mapId);
  const tile = tiles[tileIndex];
  const prop = state.properties[tileIndex];
  if (!tile || !prop || prop.ownerId !== playerId) return 'Not your territory.';

  if (building === 'house' && prop.buildings.houses > 0) {
    const refund = Math.floor((tile.houseCost ?? 100) / 2);
    prop.buildings.houses -= 1;
    player.money += refund;
    addLog(state, `${player.name} sold a House/Hotel in ${tile.name} (+$${refund}).`, 'info', player.id);
    return null;
  }
  if (building === 'commercial' && prop.buildings.commercial > 0) {
    const refund = Math.floor((tile.commercialCost ?? 100) / 2);
    prop.buildings.commercial -= 1;
    player.money += refund;
    addLog(state, `${player.name} sold Commercial Building in ${tile.name} (+$${refund}).`, 'info', player.id);
    return null;
  }
  if (building === 'factory' && prop.buildings.factory > 0) {
    prop.buildings.factory -= 1;
    player.money += 60;
    addLog(state, `${player.name} dismantled a Factory in ${tile.name} (+$60).`, 'info', player.id);
    return null;
  }
  if (building === 'fort' && prop.buildings.fort > 0) {
    prop.buildings.fort -= 1;
    player.money += 50;
    addLog(state, `${player.name} dismantled a Fort in ${tile.name} (+$50).`, 'info', player.id);
    return null;
  }
  if (building === 'militaryBase' && prop.buildings.militaryBase) {
    prop.buildings.militaryBase = false;
    player.money += 90;
    addLog(state, `${player.name} decommissioned Military Base in ${tile.name} (+$90).`, 'info', player.id);
    return null;
  }
  return 'Nothing to dismantle.';
}

export function toggleMortgage(state: GameState, playerId: string, tileIndex: number): string | null {
  if (!state.settings.mortgageEnabled) return 'Mortgaging disabled.';
  if (state.phase === 'lobby' || state.phase === 'game_over' || state.phase === 'auction') {
    return 'Cannot mortgage right now.';
  }
  const player = getPlayer(state, playerId);
  if (!player || player.bankrupt) return 'Invalid player.';
  const tiles = getBoardTiles(state.settings.mapId);
  const tile = tiles[tileIndex];
  const prop = state.properties[tileIndex];
  if (!tile || !isOwnableTile(tile) || !tile.price || !prop || prop.ownerId !== playerId) {
    return 'Not your territory.';
  }

  const mortgageVal = Math.floor(tile.price / 2);
  if (!prop.mortgaged) {
    const b = prop.buildings;
    if (b.houses > 0 || b.commercial > 0 || b.factory > 0 || b.fort > 0 || b.militaryBase) {
      return 'Sell all houses and buildings on this territory before mortgaging.';
    }
    prop.mortgaged = true;
    player.money += mortgageVal;
    addLog(state, `${player.name} mortgaged ${tile.name} (+$${mortgageVal}).`, 'info', player.id);
  } else {
    const cost = Math.ceil(mortgageVal * 1.1);
    if (player.money < cost) return `Need $${cost} to unmortgage.`;
    player.money -= cost;
    prop.mortgaged = false;
    addLog(state, `${player.name} unmortgaged ${tile.name} (-$${cost}).`, 'info', player.id);
  }
  return null;
}

// ==================== STRICT DEVELOPMENT-GATED MILITARY SYSTEM ====================

export function recruitUnits(
  state: GameState,
  playerId: string,
  tileIndex: number,
  unitType: UnitType,
  count: number
): string | null {
  if (state.phase === 'lobby' || state.phase === 'game_over' || state.phase === 'auction') {
    return 'Cannot recruit right now.';
  }
  if (count < 1 || count > 10) return 'Recruit 1 to 10 units at a time.';
  const player = getPlayer(state, playerId);
  if (!player || player.bankrupt) return 'Invalid player.';

  const tiles = getBoardTiles(state.settings.mapId);
  const tile = tiles[tileIndex];
  const prop = state.properties[tileIndex];
  if (!tile || !prop || prop.ownerId !== playerId) return 'You do not own this territory.';

  // Strict House/Hotel/Military Base requirement check
  const unlock = getUnitUnlockStatus(tile, prop, unitType);
  if (!unlock.unlocked) {
    return unlock.reason || 'Development requirements not met.';
  }

  const spec = UNIT_SPECS[unitType];
  const cap = getGarrisonCap(state, tileIndex);
  if (totalUnits(prop.units) + count > cap) {
    return `Garrison capacity reached (${totalUnits(prop.units)}/${cap}). Build Houses, Forts, or a Military Base to expand!`;
  }

  const discount = Math.min(0.3, prop.buildings.factory * 0.15);
  const cashCost = Math.round(spec.cashCost * (1 - discount)) * count;
  const supCost = spec.supplyCost * count;

  if (player.money < cashCost) return `Need $${cashCost} cash.`;
  if (player.supplies < supCost) return `Need ${supCost} Supplies.`;

  player.money -= cashCost;
  player.supplies -= supCost;
  prop.units[unitType] += count;

  addLog(
    state,
    `${player.name} recruited ${count}x ${spec.name} in ${tile.name} (-$${cashCost}, -${supCost}⚡, +$${spec.maintenanceCost * count}/turn upkeep).`,
    'military',
    player.id
  );
  return null;
}

export function redeployUnits(
  state: GameState,
  playerId: string,
  fromTile: number,
  toTile: number,
  units: UnitCounts
): string | null {
  if (state.phase === 'lobby' || state.phase === 'game_over' || state.phase === 'auction') {
    return 'Cannot redeploy right now.';
  }
  if (fromTile === toTile) return 'Select two different territories.';
  const src = state.properties[fromTile];
  const dst = state.properties[toTile];
  if (!src || !dst || src.ownerId !== playerId || dst.ownerId !== playerId) {
    return 'Both territories must belong to you.';
  }

  const totalMoving = totalUnits(units);
  if (totalMoving <= 0) return 'Select at least 1 unit to redeploy.';
  for (const k of UNIT_ORDER) {
    if (units[k] < 0 || units[k] > src.units[k]) {
      return `Not enough ${UNIT_SPECS[k].name} in origin territory.`;
    }
  }

  const cap = getGarrisonCap(state, toTile);
  if (totalUnits(dst.units) + totalMoving > cap) {
    return `Destination garrison full (${totalUnits(dst.units)}/${cap}).`;
  }

  for (const k of UNIT_ORDER) {
    src.units[k] -= units[k];
    dst.units[k] += units[k];
  }

  const tiles = getBoardTiles(state.settings.mapId);
  addLog(
    state,
    `${getPlayer(state, playerId)?.name} redeployed ${totalMoving} units from ${tiles[fromTile]?.name} to ${tiles[toTile]?.name}.`,
    'military',
    playerId
  );
  return null;
}

export function attackTerritory(
  state: GameState,
  playerId: string,
  originTile: number,
  targetTile: number,
  commitUnits: UnitCounts
): string | null {
  if (state.phase !== 'rolling' && state.phase !== 'turn_end') {
    return 'You can only launch attacks during your main turn.';
  }
  const current = getCurrentPlayer(state);
  if (!current || current.id !== playerId) return 'Wait for your turn to attack.';
  if (current.inPrison) return 'Cannot command attacks while in Detention.';
  if (current.attacksUsedThisTurn >= state.settings.maxAttacksPerTurn) {
    return `Attack limit reached (${state.settings.maxAttacksPerTurn} per turn).`;
  }

  const src = state.properties[originTile];
  const dst = state.properties[targetTile];
  const tiles = getBoardTiles(state.settings.mapId);
  const srcTile = tiles[originTile];
  const dstTile = tiles[targetTile];

  if (!src || src.ownerId !== playerId) return 'Origin must be your territory.';
  if (!dst || !dst.ownerId || dst.ownerId === playerId) return 'Target must be an enemy-controlled territory.';

  const defender = getPlayer(state, dst.ownerId);
  if (!defender || defender.bankrupt) return 'Invalid defender.';

  if (areAllied(state, playerId, defender.id)) {
    return `You have an active Alliance with ${defender.name}! Break the alliance first if you wish to attack.`;
  }
  const ceasefire = getActiveCeasefire(state, playerId, defender.id);
  if (ceasefire) {
    return `Ceasefire active (${ceasefire.roundsRemaining} rounds left): attacks against ${defender.name} are blocked!`;
  }
  const nap = getActiveNonAggressionContract(state, playerId, defender.id);
  if (nap) {
    return `Non-Aggression Contract "${nap.title}" blocks attacks for ${nap.roundsRemaining} more rounds!`;
  }

  const committedTotal = totalUnits(commitUnits);
  if (committedTotal <= 0) return 'Commit at least 1 unit to attack.';
  for (const k of UNIT_ORDER) {
    if (commitUnits[k] < 0 || commitUnits[k] > src.units[k]) {
      return `Not enough ${UNIT_SPECS[k].name} stationed in ${srcTile?.name}.`;
    }
  }

  const attackerRoll = Math.floor(Math.random() * 6) + 1;
  const defenderRoll = Math.floor(Math.random() * 6) + 1;

  const baseAtk = getUnitPower(commitUnits, 'attack');
  const baseBonus = src.buildings.militaryBase ? 3 : 0;
  const cardBonus = current.nextAttackBonus;
  current.nextAttackBonus = 0;

  const attackScore = baseAtk + baseBonus + cardBonus + attackerRoll * 2;

  const baseDef = getUnitPower(dst.units, 'defense');
  const rawFortBonus = dst.buildings.fort * 4;
  const effectiveFortBonus =
    commitUnits.artillery > 0 ? Math.ceil(rawFortBonus * 0.5) : rawFortBonus;
  const defBaseBonus = dst.buildings.militaryBase ? 5 : 0;
  const fullSetBonus =
    dstTile?.colorGroup && ownsFullGroup(state, defender.id, dstTile.colorGroup) ? 3 : 0;
  const homeTurf = 2;

  const defenseScore =
    baseDef + effectiveFortBonus + defBaseBonus + fullSetBonus + homeTurf + defenderRoll * 2;

  const attackerWon = attackScore > defenseScore;

  const applyCasualties = (pool: UnitCounts, lossFraction: number): UnitCounts => {
    const losses: UnitCounts = { ...EMPTY_UNITS };
    for (const k of UNIT_ORDER) {
      const count = pool[k];
      if (count <= 0) continue;
      let lost = Math.round(count * lossFraction);
      if (lossFraction >= 0.4 && lost === 0 && count > 0) lost = 1;
      losses[k] = Math.min(count, lost);
    }
    return losses;
  };

  const atkRatio = attackerWon
    ? Math.min(0.45, Math.max(0.1, defenseScore / Math.max(1, attackScore * 2)))
    : Math.min(0.75, Math.max(0.35, defenseScore / Math.max(1, attackScore + defenseScore)));

  const defRatio = attackerWon
    ? Math.min(1, Math.max(0.65, attackScore / Math.max(1, defenseScore + 2)))
    : Math.min(0.4, Math.max(0.1, attackScore / Math.max(1, defenseScore * 2)));

  const attackerLosses = applyCasualties(commitUnits, atkRatio);
  const defenderLosses = applyCasualties(dst.units, defRatio);

  const survivingCommit: UnitCounts = { ...EMPTY_UNITS };
  for (const k of UNIT_ORDER) {
    src.units[k] -= attackerLosses[k];
    dst.units[k] -= defenderLosses[k];
    survivingCommit[k] = commitUnits[k] - attackerLosses[k];
  }

  let territoryCaptured = false;
  if (attackerWon && totalUnits(dst.units) === 0 && totalUnits(survivingCommit) > 0) {
    territoryCaptured = true;
    for (const k of UNIT_ORDER) {
      src.units[k] -= survivingCommit[k];
      dst.units[k] += survivingCommit[k];
    }
    dst.ownerId = playerId;
    dst.mortgaged = false;
    if (dst.buildings.fort > 0) dst.buildings.fort -= 1;
  }

  current.attacksUsedThisTurn += 1;

  state.lastCombat = {
    id: uid('combat'),
    attackerId: playerId,
    defenderId: defender.id,
    originTileIndex: originTile,
    targetTileIndex: targetTile,
    attackScore,
    defenseScore,
    attackerRoll,
    defenderRoll,
    attackerWon,
    territoryCaptured,
    attackerLosses,
    defenderLosses,
    timestamp: Date.now(),
  };

  addLog(
    state,
    territoryCaptured
      ? `VICTORY! ${current.name} (${attackScore}) captured ${dstTile?.name} from ${defender.name} (${defenseScore})!`
      : attackerWon
      ? `${current.name} (${attackScore}) weakened ${defender.name} (${defenseScore}) at ${dstTile?.name}, but garrison held.`
      : `${defender.name} (${defenseScore}) repelled ${current.name}'s assault (${attackScore}) on ${dstTile?.name}!`,
    'military',
    playerId
  );

  checkWinConditions(state);
  return null;
}

// ==================== DIPLOMACY, CONTRACTS & CEASEFIRE CARDS ====================

export function proposeAlliance(state: GameState, fromId: string, toId: string): string | null {
  if (fromId === toId) return 'Cannot ally with yourself.';
  const from = getPlayer(state, fromId);
  const to = getPlayer(state, toId);
  if (!from || !to || from.bankrupt || to.bankrupt) return 'Invalid player.';
  if (areAllied(state, fromId, toId)) return 'Already allied!';
  if (
    state.allianceProposals.some(
      (p) => p.status === 'pending' && p.fromPlayerId === fromId && p.toPlayerId === toId
    )
  ) {
    return 'Alliance proposal already pending.';
  }

  state.allianceProposals.push({
    id: uid('ally'),
    fromPlayerId: fromId,
    toPlayerId: toId,
    status: 'pending',
    createdAt: Date.now(),
  });
  addLog(state, `${from.name} proposed an Alliance to ${to.name}.`, 'diplomacy', fromId);
  return null;
}

export function respondAlliance(
  state: GameState,
  playerId: string,
  proposalId: string,
  accept: boolean
): string | null {
  const prop = state.allianceProposals.find((p) => p.id === proposalId);
  if (!prop || prop.status !== 'pending') return 'Proposal no longer active.';
  if (prop.toPlayerId !== playerId) return 'Not your proposal.';

  const from = getPlayer(state, prop.fromPlayerId);
  const to = getPlayer(state, prop.toPlayerId);
  if (!from || !to || from.bankrupt || to.bankrupt) {
    prop.status = 'cancelled';
    return 'Player no longer active.';
  }

  if (accept) {
    prop.status = 'accepted';
    if (!areAllied(state, from.id, to.id)) {
      state.alliances.push({
        id: uid('al'),
        playerAId: from.id,
        playerBId: to.id,
        createdAt: Date.now(),
      });
    }
    addLog(state, `${from.name} and ${to.name} formed a Military & Trade Alliance!`, 'diplomacy', to.id);
  } else {
    prop.status = 'rejected';
    addLog(state, `${to.name} declined ${from.name}'s alliance proposal.`, 'diplomacy', to.id);
  }
  return null;
}

export function breakAlliance(state: GameState, playerId: string, partnerId: string): string | null {
  const idx = state.alliances.findIndex(
    (a) =>
      (a.playerAId === playerId && a.playerBId === partnerId) ||
      (a.playerAId === partnerId && a.playerBId === playerId)
  );
  if (idx < 0) return 'No active alliance found.';
  state.alliances.splice(idx, 1);
  const p = getPlayer(state, playerId);
  const partner = getPlayer(state, partnerId);
  addLog(state, `${p?.name} dissolved the alliance with ${partner?.name}!`, 'diplomacy', playerId);
  return null;
}

export function createContract(
  state: GameState,
  fromPlayerId: string,
  payload: {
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
  }
): string | null {
  if (state.phase === 'lobby' || state.phase === 'game_over') return 'Game not active.';
  const from = getPlayer(state, fromPlayerId);
  const to = getPlayer(state, payload.toPlayerId);
  if (!from || !to || from.bankrupt || to.bankrupt || from.id === to.id) return 'Invalid partner.';

  if (payload.upfrontOfferCash < 0 || payload.upfrontRequestCash < 0) return 'Invalid cash amount.';
  if (payload.upfrontOfferSupplies < 0 || payload.upfrontRequestSupplies < 0) return 'Invalid supplies amount.';
  if (payload.upfrontOfferCash > from.money || payload.upfrontOfferSupplies > from.supplies) {
    return 'Insufficient upfront cash or supplies.';
  }
  for (const idx of payload.upfrontOfferProperties) {
    if (state.properties[idx]?.ownerId !== from.id) return 'You do not own all offered properties.';
  }
  for (const idx of payload.upfrontRequestProperties) {
    if (state.properties[idx]?.ownerId !== to.id) return `${to.name} does not own all requested properties.`;
  }

  const duration = Math.max(1, Math.min(12, Math.floor(payload.durationRounds || 3)));
  state.contracts.push({
    id: uid('contract'),
    fromPlayerId,
    toPlayerId: to.id,
    title: (payload.title || 'Bilateral Treaty').trim().slice(0, 32),
    durationRounds: duration,
    roundsRemaining: duration,
    nonAggression: Boolean(payload.nonAggression),
    rentDiscountPercent: payload.rentDiscountPercent ?? 0,
    cashPerRoundFromTo: Math.round(payload.cashPerRoundFromTo || 0),
    suppliesPerRoundFromTo: Math.round(payload.suppliesPerRoundFromTo || 0),
    upfrontOfferCash: Math.round(payload.upfrontOfferCash || 0),
    upfrontOfferSupplies: Math.round(payload.upfrontOfferSupplies || 0),
    upfrontOfferProperties: [...new Set(payload.upfrontOfferProperties)],
    upfrontRequestCash: Math.round(payload.upfrontRequestCash || 0),
    upfrontRequestSupplies: Math.round(payload.upfrontRequestSupplies || 0),
    upfrontRequestProperties: [...new Set(payload.upfrontRequestProperties)],
    status: 'pending',
    createdAt: Date.now(),
  });

  addLog(state, `${from.name} drafted contract "${payload.title || 'Bilateral Treaty'}" for ${to.name}.`, 'diplomacy', from.id);
  return null;
}

export function respondContract(
  state: GameState,
  playerId: string,
  contractId: string,
  action: 'accept' | 'reject' | 'cancel'
): string | null {
  const c = state.contracts.find((x) => x.id === contractId);
  if (!c || c.status !== 'pending') return 'Contract no longer pending.';

  if (action === 'cancel') {
    if (c.fromPlayerId !== playerId) return 'Only proposer can cancel.';
    c.status = 'cancelled';
    return null;
  }

  if (c.toPlayerId !== playerId) return 'Only recipient can respond.';
  const from = getPlayer(state, c.fromPlayerId);
  const to = getPlayer(state, c.toPlayerId);
  if (!from || !to || from.bankrupt || to.bankrupt) {
    c.status = 'cancelled';
    return 'Party no longer active.';
  }

  if (action === 'reject') {
    c.status = 'rejected';
    addLog(state, `${to.name} rejected contract "${c.title}".`, 'diplomacy', to.id);
    return null;
  }

  if (from.money < c.upfrontOfferCash || from.supplies < c.upfrontOfferSupplies) {
    return `${from.name} no longer has enough upfront funds/supplies.`;
  }
  if (to.money < c.upfrontRequestCash || to.supplies < c.upfrontRequestSupplies) {
    return 'You do not have enough upfront funds/supplies.';
  }
  for (const idx of c.upfrontOfferProperties) {
    if (state.properties[idx]?.ownerId !== from.id) return 'Offered property ownership changed.';
  }
  for (const idx of c.upfrontRequestProperties) {
    if (state.properties[idx]?.ownerId !== to.id) return 'Requested property ownership changed.';
  }

  from.money = from.money - c.upfrontOfferCash + c.upfrontRequestCash;
  to.money = to.money - c.upfrontRequestCash + c.upfrontOfferCash;
  from.supplies = from.supplies - c.upfrontOfferSupplies + c.upfrontRequestSupplies;
  to.supplies = to.supplies - c.upfrontRequestSupplies + c.upfrontOfferSupplies;

  for (const idx of c.upfrontOfferProperties) state.properties[idx].ownerId = to.id;
  for (const idx of c.upfrontRequestProperties) state.properties[idx].ownerId = from.id;

  c.status = 'active';
  addLog(
    state,
    `${from.name} & ${to.name} signed "${c.title}" (${c.durationRounds} rounds)!`,
    'diplomacy',
    to.id
  );
  checkWinConditions(state);
  return null;
}

export function playTacticalCard(
  state: GameState,
  playerId: string,
  cardId: string,
  targetPlayerId?: string,
  targetTileIndex?: number
): string | null {
  if (state.phase === 'lobby' || state.phase === 'game_over') return 'Game not active.';
  const player = getPlayer(state, playerId);
  if (!player || player.bankrupt) return 'Invalid player.';

  const cardIdx = player.hand.findIndex((c) => c.id === cardId);
  if (cardIdx < 0) return 'Card not in your collection.';
  const card = player.hand[cardIdx];
  const eff = card.effect;

  switch (eff.type) {
    case 'ceasefire': {
      if (eff.global) {
        state.ceasefires.push({
          id: uid('cf'),
          playerAId: player.id,
          playerBId: null,
          roundsRemaining: eff.rounds,
          sourceCardTitle: card.title,
          createdAt: Date.now(),
        });
        addLog(
          state,
          `CEASEFIRE! ${player.name} enacted "${card.title}" — ALL attacks halted for ${eff.rounds} rounds!`,
          'ceasefire',
          player.id
        );
      } else {
        const target = targetPlayerId ? getPlayer(state, targetPlayerId) : undefined;
        if (!target || target.bankrupt || target.id === player.id) {
          return 'Select a valid rival player for this Ceasefire.';
        }
        state.ceasefires.push({
          id: uid('cf'),
          playerAId: player.id,
          playerBId: target.id,
          roundsRemaining: eff.rounds,
          sourceCardTitle: card.title,
          createdAt: Date.now(),
        });
        addLog(
          state,
          `CEASEFIRE! ${player.name} enacted a ${eff.rounds}-round truce with ${target.name}!`,
          'ceasefire',
          player.id
        );
      }
      break;
    }

    case 'gain_resources': {
      player.money += eff.cash;
      player.supplies += eff.supplies;
      addLog(
        state,
        `${player.name} played "${card.title}": +$${eff.cash}, +${eff.supplies} Supplies.`,
        'card',
        player.id
      );
      break;
    }

    case 'conscript': {
      if (targetTileIndex === undefined) return 'Select a developed property to deploy Infantry.';
      const prop = state.properties[targetTileIndex];
      const tile = getBoardTiles(state.settings.mapId)[targetTileIndex];
      if (!prop || prop.ownerId !== player.id) return 'Selected territory does not belong to you.';
      const check = getUnitUnlockStatus(tile, prop, 'infantry');
      if (!check.unlocked) return check.reason || 'Property must have at least 1 House.';
      prop.units.infantry += eff.infantry;
      addLog(
        state,
        `${player.name} played "${card.title}": +${eff.infantry} Infantry deployed to ${tile?.name}!`,
        'military',
        player.id
      );
      break;
    }

    case 'armored_reinforcement': {
      if (targetTileIndex === undefined) return 'Select a property with Hotel + Military Base to deploy a Tank.';
      const prop = state.properties[targetTileIndex];
      const tile = getBoardTiles(state.settings.mapId)[targetTileIndex];
      if (!prop || prop.ownerId !== player.id) return 'Selected territory does not belong to you.';
      const check = getUnitUnlockStatus(tile, prop, 'tank');
      if (!check.unlocked) return check.reason || 'Requires Hotel + Military Base to deploy Tanks.';
      prop.units.tank += eff.tanks;
      player.nextAttackBonus += eff.attackBoost;
      addLog(
        state,
        `${player.name} played "${card.title}": +${eff.tanks} Tank at ${tile?.name} & +${eff.attackBoost} next attack!`,
        'military',
        player.id
      );
      break;
    }

    case 'free_fort': {
      if (targetTileIndex === undefined) return 'Select a city territory to fortify.';
      const prop = state.properties[targetTileIndex];
      const tile = getBoardTiles(state.settings.mapId)[targetTileIndex];
      if (!prop || prop.ownerId !== player.id || tile?.type !== 'property') {
        return 'Select a city territory you own.';
      }
      if (prop.buildings.fort >= 2) return 'That territory already has max Fort level.';
      prop.buildings.fort += 1;
      addLog(state, `${player.name} built a free Fort in ${tile.name}!`, 'military', player.id);
      break;
    }

    case 'rent_immunity': {
      player.rentImmunityCharges += 1;
      addLog(state, `${player.name} activated Diplomatic Immunity (next rent waived)!`, 'diplomacy', player.id);
      break;
    }

    case 'sanctions': {
      const target = targetPlayerId ? getPlayer(state, targetPlayerId) : undefined;
      if (!target || target.bankrupt || target.id === player.id) {
        return 'Select a rival player to sanction.';
      }
      const lostSup = Math.min(target.supplies, eff.supplyLoss);
      const lostCash = Math.min(target.money, eff.cashPenalty);
      target.supplies -= lostSup;
      target.money -= lostCash;
      if (state.settings.vacationCash) state.vacationPot += lostCash;
      addLog(
        state,
        `${player.name} imposed Sanctions on ${target.name}: -${lostSup} Supplies, -$${lostCash}!`,
        'diplomacy',
        player.id
      );
      break;
    }

    case 'prison_pardon': {
      if (!player.inPrison) return 'You are not currently in Detention.';
      player.inPrison = false;
      player.prisonTurns = 0;
      addLog(state, `${player.name} used a Diplomatic Pardon to exit Detention!`, 'prison', player.id);
      break;
    }
  }

  player.hand.splice(cardIdx, 1);
  return null;
}

// ==================== BANKRUPTCY & TURN PROGRESSION ====================

export function declareBankruptcy(state: GameState, playerId: string): string | null {
  const player = getPlayer(state, playerId);
  if (!player || player.bankrupt) return 'Already bankrupt.';

  const creditorId = state.pendingDebt?.playerId === playerId ? state.pendingDebt.creditorId : null;
  const creditor = creditorId ? getPlayer(state, creditorId) : null;
  const tiles = getBoardTiles(state.settings.mapId);

  for (const [idxStr, prop] of Object.entries(state.properties)) {
    if (prop.ownerId !== playerId) continue;
    const tile = tiles[Number(idxStr)];
    if (prop.buildings.houses > 0) {
      player.money += prop.buildings.houses * Math.floor((tile?.houseCost ?? 100) / 2);
      prop.buildings.houses = 0;
    }
    if (prop.buildings.commercial > 0) {
      player.money += prop.buildings.commercial * Math.floor((tile?.commercialCost ?? 100) / 2);
      prop.buildings.commercial = 0;
    }
    if (prop.buildings.factory > 0) {
      player.money += prop.buildings.factory * 60;
      prop.buildings.factory = 0;
    }
    if (prop.buildings.fort > 0) {
      player.money += prop.buildings.fort * 50;
      prop.buildings.fort = 0;
    }
    if (prop.buildings.militaryBase) {
      player.money += 90;
      prop.buildings.militaryBase = false;
    }
  }

  if (creditor && !creditor.bankrupt) {
    creditor.money += Math.max(0, player.money);
    creditor.supplies += player.supplies;
    for (const prop of Object.values(state.properties)) {
      if (prop.ownerId === playerId) {
        prop.ownerId = creditor.id;
      }
    }
    addLog(state, `${player.name} fell bankrupt! Empire absorbed by ${creditor.name}.`, 'bankrupt', player.id);
  } else {
    for (const prop of Object.values(state.properties)) {
      if (prop.ownerId === playerId) {
        prop.ownerId = null;
        prop.mortgaged = false;
        prop.units = { ...EMPTY_UNITS };
      }
    }
    addLog(state, `${player.name} declared bankruptcy! Territories returned to neutral.`, 'bankrupt', player.id);
  }

  player.money = 0;
  player.supplies = 0;
  player.hand = [];
  player.bankrupt = true;

  state.alliances = state.alliances.filter((a) => a.playerAId !== playerId && a.playerBId !== playerId);
  for (const c of state.contracts) {
    if ((c.status === 'pending' || c.status === 'active') && (c.fromPlayerId === playerId || c.toPlayerId === playerId)) {
      c.status = 'cancelled';
    }
  }

  if (state.pendingDebt?.playerId === playerId) {
    state.pendingDebt = null;
  }

  if (checkWinConditions(state)) return null;

  if (getCurrentPlayer(state)?.id === playerId) {
    endTurn(state, true);
  }
  return null;
}

function processTurnStartIncomeAndTreaties(state: GameState, player: PlayerState): void {
  const tiles = getBoardTiles(state.settings.mapId);
  let passiveCash = 0;
  let passiveSupplies = 0;
  let maintenance = 0;

  for (const [idxStr, prop] of Object.entries(state.properties)) {
    if (prop.ownerId !== player.id) continue;
    maintenance += getUnitMaintenance(prop.units);
    if (prop.mortgaged) continue;
    const tile = tiles[Number(idxStr)];
    if (prop.buildings.commercial > 0) passiveCash += prop.buildings.commercial * 15;
    if (prop.buildings.factory > 0) passiveSupplies += prop.buildings.factory * 25;
    if (tile?.type === 'utility') passiveSupplies += 10;
  }

  player.money += passiveCash;
  player.supplies += passiveSupplies;

  let disbanded = 0;
  if (maintenance > 0) {
    if (player.money >= maintenance) {
      player.money -= maintenance;
    } else {
      // Pay what's possible, then disband units until upkeep is covered
      let deficit = maintenance - player.money;
      player.money = 0;
      for (const prop of Object.values(state.properties)) {
        if (prop.ownerId !== player.id || deficit <= 0) continue;
        for (const k of [...UNIT_ORDER].reverse()) {
          while (prop.units[k] > 0 && deficit > 0) {
            prop.units[k] -= 1;
            deficit -= UNIT_SPECS[k].maintenanceCost;
            disbanded += 1;
          }
        }
      }
    }
  }

  if (passiveCash > 0 || passiveSupplies > 0 || maintenance > 0) {
    addLog(
      state,
      `${player.name} upkeep & income: +$${passiveCash}, +${passiveSupplies}⚡, -$${maintenance} unit upkeep${
        disbanded > 0 ? ` (${disbanded} units disbanded due to unpaid upkeep!)` : ''
      }.`,
      disbanded > 0 ? 'military' : 'info',
      player.id
    );
  }

  for (const c of state.contracts) {
    if (c.status !== 'active' || c.roundsRemaining <= 0) continue;
    if (c.fromPlayerId !== player.id) continue;
    const partner = getPlayer(state, c.toPlayerId);
    if (!partner || partner.bankrupt) continue;

    if (c.cashPerRoundFromTo > 0) {
      const paid = Math.min(player.money, c.cashPerRoundFromTo);
      player.money -= paid;
      partner.money += paid;
    } else if (c.cashPerRoundFromTo < 0) {
      const amt = Math.abs(c.cashPerRoundFromTo);
      const paid = Math.min(partner.money, amt);
      partner.money -= paid;
      player.money += paid;
    }

    if (c.suppliesPerRoundFromTo > 0) {
      const sent = Math.min(player.supplies, c.suppliesPerRoundFromTo);
      player.supplies -= sent;
      partner.supplies += sent;
    } else if (c.suppliesPerRoundFromTo < 0) {
      const amt = Math.abs(c.suppliesPerRoundFromTo);
      const sent = Math.min(partner.supplies, amt);
      partner.supplies -= sent;
      player.supplies += sent;
    }
  }
}

export function endTurn(state: GameState, force = false): string | null {
  if (!force && state.phase !== 'turn_end') {
    return 'Cannot end turn yet.';
  }
  if (state.phase === 'game_over') return null;
  if (checkWinConditions(state)) return null;

  const prevIdx = state.currentTurnIndex;
  let nextIdx = (prevIdx + 1) % state.players.length;
  let guard = 0;
  while (state.players[nextIdx].bankrupt && guard < state.players.length) {
    nextIdx = (nextIdx + 1) % state.players.length;
    guard++;
  }

  if (nextIdx <= prevIdx) {
    state.roundNumber += 1;

    for (const cf of state.ceasefires) {
      cf.roundsRemaining -= 1;
    }
    const expiredCf = state.ceasefires.filter((c) => c.roundsRemaining <= 0);
    for (const ex of expiredCf) {
      addLog(state, `Ceasefire "${ex.sourceCardTitle}" has expired!`, 'ceasefire');
    }
    state.ceasefires = state.ceasefires.filter((c) => c.roundsRemaining > 0);

    for (const c of state.contracts) {
      if (c.status === 'active') {
        c.roundsRemaining -= 1;
        if (c.roundsRemaining <= 0) {
          c.status = 'expired';
          addLog(state, `Contract "${c.title}" expired after ${c.durationRounds} rounds.`, 'diplomacy');
        }
      }
    }
  }

  state.currentTurnIndex = nextIdx;
  state.hasRolledThisTurn = false;
  state.canRollAgain = false;
  state.lastDice = null;
  state.phase = 'rolling';
  state.turnCount += 1;

  const nextPlayer = getCurrentPlayer(state);
  if (nextPlayer) {
    nextPlayer.attacksUsedThisTurn = 0;
    processTurnStartIncomeAndTreaties(state, nextPlayer);
    addLog(state, `Round ${state.roundNumber} — ${nextPlayer.name}'s turn.`, 'info', nextPlayer.id);
  }

  refreshTurnTimer(state);
  return null;
}
