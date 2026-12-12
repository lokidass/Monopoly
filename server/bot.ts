import { getBoardTiles, getColorGroupTiles } from '../shared/board';
import { DiplomaticContract, EMPTY_UNITS, GameState, PlayerState, UnitCounts } from '../shared/types';
import {
  areAllied,
  attackTerritory,
  buildStructure,
  buyCurrentProperty,
  declareBankruptcy,
  endTurn,
  getActiveCeasefire,
  getActiveNonAggressionContract,
  getGarrisonCap,
  getUnitPower,
  ownsFullGroup,
  passAuction,
  passCurrentProperty,
  payPendingDebt,
  payPrisonBail,
  placeAuctionBid,
  playTacticalCard,
  recruitUnits,
  respondAlliance,
  respondContract,
  rollDice,
  sellStructure,
  ServerRoom,
  toggleMortgage,
  totalUnits,
} from './engine';

export function stepBotAI(room: ServerRoom): boolean {
  const { state } = room;
  if (state.phase === 'lobby' || state.phase === 'game_over') return false;

  // 1. Respond to pending Alliance proposals
  const pendingAlly = state.allianceProposals.find((p) => {
    if (p.status !== 'pending') return false;
    const target = state.players.find((pl) => pl.id === p.toPlayerId);
    return Boolean(target?.isBot && !target.bankrupt);
  });
  if (pendingAlly) {
    const botAllies = state.alliances.filter(
      (a) => a.playerAId === pendingAlly.toPlayerId || a.playerBId === pendingAlly.toPlayerId
    ).length;
    respondAlliance(state, pendingAlly.toPlayerId, pendingAlly.id, botAllies < 2);
    return true;
  }

  // 2. Respond to pending Contracts
  const pendingContract = state.contracts.find((c) => {
    if (c.status !== 'pending') return false;
    const target = state.players.find((pl) => pl.id === c.toPlayerId);
    return Boolean(target?.isBot && !target.bankrupt);
  });
  if (pendingContract) {
    const accept = evaluateContractForBot(state, pendingContract);
    respondContract(state, pendingContract.toPlayerId, pendingContract.id, accept ? 'accept' : 'reject');
    return true;
  }

  // 3. Active Auction
  if (state.phase === 'auction' && state.auction) {
    const auction = state.auction;
    const tiles = getBoardTiles(state.settings.mapId);
    const tile = tiles[auction.tileIndex];
    const basePrice = tile?.price ?? 200;

    for (const bot of state.players) {
      if (!bot.isBot || bot.bankrupt) continue;
      if (auction.highestBidderId === bot.id) continue;
      if (auction.passedPlayerIds.includes(bot.id)) continue;

      const minNext = auction.currentBid === 0 ? 10 : auction.currentBid + 10;
      let maxWilling = Math.floor(basePrice * 1.05);
      if (tile?.colorGroup) {
        const groupTiles = getColorGroupTiles(state.settings.mapId, tile.colorGroup);
        const ownedByBot = groupTiles.filter((t) => state.properties[t.index]?.ownerId === bot.id).length;
        if (ownedByBot === groupTiles.length - 1) maxWilling = Math.floor(basePrice * 1.45);
      }
      if (minNext <= maxWilling && bot.money - minNext >= 120) {
        placeAuctionBid(state, bot.id, minNext);
        return true;
      } else {
        passAuction(state, bot.id);
        return true;
      }
    }
    return false;
  }

  // 4. Debt resolution
  if (state.phase === 'paying_debt' && state.pendingDebt) {
    const debtor = state.players.find((p) => p.id === state.pendingDebt!.playerId);
    if (!debtor || !debtor.isBot) return false;

    if (debtor.money >= state.pendingDebt.amount) {
      payPendingDebt(state, debtor.id);
      return true;
    }

    // Try dismantling buildings or mortgaging
    for (const [idxStr, prop] of Object.entries(state.properties)) {
      if (prop.ownerId !== debtor.id) continue;
      const idx = Number(idxStr);
      if (prop.buildings.commercial > 0) {
        if (!sellStructure(state, debtor.id, idx, 'commercial')) return true;
      }
      if (prop.buildings.factory > 0) {
        if (!sellStructure(state, debtor.id, idx, 'factory')) return true;
      }
      if (prop.buildings.fort > 0) {
        if (!sellStructure(state, debtor.id, idx, 'fort')) return true;
      }
      if (prop.buildings.militaryBase) {
        if (!sellStructure(state, debtor.id, idx, 'militaryBase')) return true;
      }
      if (!prop.mortgaged) {
        if (!toggleMortgage(state, debtor.id, idx)) return true;
      }
    }

    declareBankruptcy(state, debtor.id);
    return true;
  }

  // 5. Current Bot Turn
  const current = state.players[state.currentTurnIndex];
  if (!current || !current.isBot || current.bankrupt) return false;

  if (state.phase === 'rolling') {
    if (current.inPrison) {
      const pardon = current.hand.find((c) => c.effect.type === 'prison_pardon');
      if (pardon) {
        playTacticalCard(state, current.id, pardon.id);
        return true;
      }
      if (current.money >= 280) {
        payPrisonBail(state, current.id);
        return true;
      }
    }

    // Play Supply or Conscription cards before rolling
    if (botPlayCard(state, current)) return true;

    rollDice(room, current.id);
    return true;
  }

  if (state.phase === 'awaiting_buy') {
    const tiles = getBoardTiles(state.settings.mapId);
    const tile = tiles[current.position];
    const price = tile?.price ?? 0;

    let reserve = 70;
    if (tile?.colorGroup) {
      const group = getColorGroupTiles(state.settings.mapId, tile.colorGroup);
      const owned = group.filter((t) => state.properties[t.index]?.ownerId === current.id).length;
      if (owned === group.length - 1) reserve = 0;
    }

    if (current.money - price >= reserve) {
      buyCurrentProperty(state, current.id);
    } else {
      passCurrentProperty(state, current.id);
    }
    return true;
  }

  if (state.phase === 'turn_end') {
    if (botManageEmpire(state, current)) return true;
    endTurn(state);
    return true;
  }

  return false;
}

function botPlayCard(state: GameState, bot: PlayerState): boolean {
  const myOwnedIndices = Object.entries(state.properties)
    .filter(([, p]) => p.ownerId === bot.id)
    .map(([k]) => Number(k));

  for (const card of bot.hand) {
    if (card.effect.type === 'gain_resources') {
      playTacticalCard(state, bot.id, card.id);
      return true;
    }
    if (
      (card.effect.type === 'conscript' ||
        card.effect.type === 'armored_reinforcement' ||
        card.effect.type === 'free_fort') &&
      myOwnedIndices.length > 0
    ) {
      const targetIdx = myOwnedIndices[0];
      if (!playTacticalCard(state, bot.id, card.id, undefined, targetIdx)) return true;
    }
    if (card.effect.type === 'rent_immunity' && bot.rentImmunityCharges === 0) {
      playTacticalCard(state, bot.id, card.id);
      return true;
    }
    if (card.effect.type === 'ceasefire' && bot.money < 350 && myOwnedIndices.length > 0) {
      // Defensive ceasefire when low on cash
      const rivals = state.players.filter((p) => p.id !== bot.id && !p.bankrupt);
      if (rivals.length > 0) {
        const target = rivals[0];
        if (!getActiveCeasefire(state, bot.id, target.id)) {
          if (!playTacticalCard(state, bot.id, card.id, target.id)) return true;
        }
      }
    }
  }
  return false;
}

function botManageEmpire(state: GameState, bot: PlayerState): boolean {
  const tiles = getBoardTiles(state.settings.mapId);

  // Build Commercial / Factory / Fort / Military Base
  if (bot.money > 300) {
    for (const tile of tiles) {
      if (tile.type !== 'property') continue;
      const prop = state.properties[tile.index];
      if (!prop || prop.ownerId !== bot.id || prop.mortgaged) continue;

      if (prop.buildings.factory === 0 && bot.money >= 220 && bot.supplies >= 25) {
        if (!buildStructure(state, bot.id, tile.index, 'factory')) return true;
      }
      if (
        prop.buildings.commercial < 2 &&
        bot.money - (tile.commercialCost ?? 100) >= 220 &&
        (ownsFullGroup(state, bot.id, tile.colorGroup!) || prop.buildings.commercial === 0)
      ) {
        if (!buildStructure(state, bot.id, tile.index, 'commercial')) return true;
      }
      if (!prop.buildings.militaryBase && bot.money >= 400 && bot.supplies >= 45) {
        if (!buildStructure(state, bot.id, tile.index, 'militaryBase')) return true;
      }
      if (prop.buildings.fort === 0 && bot.money >= 320 && bot.supplies >= 20) {
        if (!buildStructure(state, bot.id, tile.index, 'fort')) return true;
      }
    }
  }

  // Recruit units if bot has resources
  if (bot.money >= 260 && bot.supplies >= 20) {
    for (const [idxStr, prop] of Object.entries(state.properties)) {
      if (prop.ownerId !== bot.id || prop.mortgaged) continue;
      const idx = Number(idxStr);
      const cap = getGarrisonCap(state, idx);
      if (totalUnits(prop.units) >= Math.min(cap, 5)) continue;

      if ((prop.buildings.militaryBase || tiles[idx]?.type === 'airbase') && bot.money >= 240 && bot.supplies >= 25) {
        if (!recruitUnits(state, bot.id, idx, 'tank', 1)) return true;
      }
      if (bot.money >= 180 && bot.supplies >= 10) {
        if (!recruitUnits(state, bot.id, idx, 'infantry', 2)) return true;
      }
    }
  }

  // Consider launching a favorable attack
  if (bot.attacksUsedThisTurn < 1 && !bot.inPrison) {
    let bestOrigin: number | null = null;
    let bestOriginAtk = 0;
    for (const [idxStr, prop] of Object.entries(state.properties)) {
      if (prop.ownerId !== bot.id) continue;
      const atk = getUnitPower(prop.units, 'attack');
      if (atk > bestOriginAtk && totalUnits(prop.units) >= 3) {
        bestOrigin = Number(idxStr);
        bestOriginAtk = atk;
      }
    }

    if (bestOrigin !== null) {
      const originProp = state.properties[bestOrigin];
      const commit: UnitCounts = {
        infantry: Math.max(0, originProp.units.infantry - 1),
        tank: originProp.units.tank,
        artillery: originProp.units.artillery,
        drone: originProp.units.drone,
      };
      const commitAtk = getUnitPower(commit, 'attack') + (originProp.buildings.militaryBase ? 3 : 0);

      for (const [tIdxStr, tProp] of Object.entries(state.properties)) {
        if (!tProp.ownerId || tProp.ownerId === bot.id) continue;
        if (areAllied(state, bot.id, tProp.ownerId)) continue;
        if (getActiveCeasefire(state, bot.id, tProp.ownerId)) continue;
        if (getActiveNonAggressionContract(state, bot.id, tProp.ownerId)) continue;

        const defEst =
          getUnitPower(tProp.units, 'defense') +
          tProp.buildings.fort * 4 +
          (tProp.buildings.militaryBase ? 5 : 0) +
          2;

        if (commitAtk >= defEst + 4) {
          if (!attackTerritory(state, bot.id, bestOrigin, Number(tIdxStr), commit)) {
            return true;
          }
        }
      }
    }
  }

  return false;
}

function evaluateContractForBot(state: GameState, c: DiplomaticContract): boolean {
  const bot = state.players.find((p) => p.id === c.toPlayerId);
  if (!bot) return false;
  if (bot.money < c.upfrontRequestCash || bot.supplies < c.upfrontRequestSupplies) return false;

  const tiles = getBoardTiles(state.settings.mapId);
  let incoming =
    c.upfrontOfferCash +
    c.upfrontOfferSupplies * 1.5 +
    Math.max(0, c.cashPerRoundFromTo) * c.durationRounds * 0.7 +
    Math.max(0, c.suppliesPerRoundFromTo) * c.durationRounds;

  let outgoing =
    c.upfrontRequestCash +
    c.upfrontRequestSupplies * 1.5 +
    Math.max(0, -c.cashPerRoundFromTo) * c.durationRounds +
    Math.max(0, -c.suppliesPerRoundFromTo) * c.durationRounds * 1.5;

  for (const idx of c.upfrontOfferProperties) incoming += tiles[idx]?.price ?? 120;
  for (const idx of c.upfrontRequestProperties) outgoing += (tiles[idx]?.price ?? 120) * 1.25;

  if (c.nonAggression) incoming += 35;
  return incoming >= outgoing;
}
