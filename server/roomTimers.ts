import { Server } from 'socket.io';
import { RoomBusyError, RoomStore } from './store';
import {
  declareBankruptcy,
  endTurn,
  getCurrentPlayer,
  passCurrentProperty,
  payPendingDebt,
  resolveAuction,
  rollDice,
  ServerRoom,
} from './engine';
import { stepBotAI } from './bot';

const BOT_STEP_MS = 750;
const BUSY_RETRY_MS = 450;
const ERROR_RETRY_MS = 2_000;

const timers = new Map<string, NodeJS.Timeout>();

export function clearRoomTimer(code: string): void {
  const timer = timers.get(code);
  if (timer) clearTimeout(timer);
  timers.delete(code);
}

export function scheduleRoom(io: Server, store: RoomStore, code: string, room?: ServerRoom): void {
  clearRoomTimer(code);

  if (!room) {
    void (async () => {
      try {
        const loaded = await store.get(code);
        if (loaded) scheduleFromRoom(io, store, code, loaded);
      } catch (err) {
        console.error('[timer] failed to load room', code, err);
      }
    })();
    return;
  }

  scheduleFromRoom(io, store, code, room);
}

function scheduleFromRoom(io: Server, store: RoomStore, code: string, room: ServerRoom): void {
  const delay = getNextDelay(room);
  if (delay === null) return;

  const timer = setTimeout(() => {
    timers.delete(code);
    void runTick(io, store, code);
  }, Math.max(30, delay));

  timer.unref?.();
  timers.set(code, timer);
}

function getNextDelay(room: ServerRoom): number | null {
  const { state } = room;
  if (state.phase === 'lobby' || state.phase === 'game_over') return null;

  const now = Date.now();
  let next: number | null = null;
  const consider = (delay: number) => {
    const safe = Math.max(30, delay);
    next = next === null ? safe : Math.min(next, safe);
  };

  if (state.auction) {
    consider(state.auction.endsAt - now + 20);
    if (hasActiveBots(room)) consider(BOT_STEP_MS);
  }

  if (state.turnEndsAt && state.phase !== 'auction') {
    consider(state.turnEndsAt - now + 20);
  }

  if (botWantsStep(room)) consider(BOT_STEP_MS);

  return next;
}

function hasActiveBots(room: ServerRoom): boolean {
  return room.state.players.some((player) => player.isBot && !player.bankrupt);
}

function botWantsStep(room: ServerRoom): boolean {
  const { state } = room;
  if (state.phase === 'lobby' || state.phase === 'game_over') return false;

  if (state.phase === 'auction') return hasActiveBots(room);

  if (state.phase === 'paying_debt' && state.pendingDebt) {
    const debtor = state.players.find((player) => player.id === state.pendingDebt?.playerId);
    return Boolean(debtor?.isBot && !debtor.bankrupt);
  }

  const pendingAlliance = state.allianceProposals.some(
    (proposal) =>
      proposal.status === 'pending' &&
      state.players.some((player) => player.id === proposal.toPlayerId && player.isBot && !player.bankrupt)
  );
  if (pendingAlliance) return true;

  const pendingContract = state.contracts.some(
    (contract) =>
      contract.status === 'pending' &&
      state.players.some((player) => player.id === contract.toPlayerId && player.isBot && !player.bankrupt)
  );
  if (pendingContract) return true;

  const current = getCurrentPlayer(state);
  if (!current?.isBot || current.bankrupt) return false;
  return state.phase === 'rolling' || state.phase === 'awaiting_buy' || state.phase === 'turn_end';
}

async function runTick(io: Server, store: RoomStore, code: string): Promise<void> {
  try {
    const room = await store.withLock(code, async () => {
      const loaded = await store.get(code);
      if (!loaded) {
        clearRoomTimer(code);
        return null;
      }

      const { state } = loaded;
      const now = Date.now();
      let changed = false;

      if (state.phase === 'auction' && state.auction && now >= state.auction.endsAt) {
        resolveAuction(state);
        changed = true;
      }

      if (
        !changed &&
        state.turnEndsAt &&
        now >= state.turnEndsAt &&
        state.phase !== 'lobby' &&
        state.phase !== 'game_over' &&
        state.phase !== 'auction'
      ) {
        const current = getCurrentPlayer(state);
        if (current) {
          if (state.phase === 'rolling') {
            rollDice(loaded, current.id);
            changed = true;
          } else if (state.phase === 'awaiting_buy') {
            passCurrentProperty(state, current.id);
            changed = true;
          } else if (state.phase === 'turn_end') {
            endTurn(state);
            changed = true;
          } else if (state.phase === 'paying_debt' && state.pendingDebt) {
            if (current.money >= state.pendingDebt.amount) {
              payPendingDebt(state, current.id);
            } else {
              declareBankruptcy(state, state.pendingDebt.playerId);
            }
            changed = true;
          }
        }
      }

      if (!changed && stepBotAI(loaded)) {
        changed = true;
      }

      if (changed) {
        await store.save(loaded);
        io.to(code).emit('game_state', state);
      }

      scheduleRoom(io, store, code, loaded);
      return loaded;
    });

    if (!room) return;
  } catch (err) {
    if (err instanceof RoomBusyError) {
      retry(io, store, code, BUSY_RETRY_MS);
      return;
    }
    console.error('[timer] tick failed', code, err);
    retry(io, store, code, ERROR_RETRY_MS);
  }
}

function retry(io: Server, store: RoomStore, code: string, delayMs: number): void {
  clearRoomTimer(code);
  const timer = setTimeout(() => {
    timers.delete(code);
    void runTick(io, store, code);
  }, delayMs);
  timer.unref?.();
  timers.set(code, timer);
}
