import { Server, Socket } from 'socket.io';
import {
  BuildingType,
  PLAYER_COLORS,
  PlayerAvatarId,
  RoomSettings,
  UnitCounts,
  UnitType,
} from '../shared/types';
import {
  addLog,
  attackTerritory,
  breakAlliance,
  buildStructure,
  buyCurrentProperty,
  createContract,
  createRoom,
  declareBankruptcy,
  endTurn,
  getCurrentPlayer,
  passAuction,
  passCurrentProperty,
  payPendingDebt,
  payPrisonBail,
  placeAuctionBid,
  playTacticalCard,
  proposeAlliance,
  recruitUnits,
  redeployUnits,
  respondAlliance,
  respondContract,
  rollDice,
  sellStructure,
  ServerRoom,
  startGame,
  toggleMortgage,
} from './engine';
import { clearRoomTimer, scheduleRoom } from './roomTimers';
import { listPublicRooms, RoomBusyError, RoomStore } from './store';

const BOT_NAMES = ['Marshal Bot', 'Valkyrie Bot', 'Bismarck Bot', 'Athena Bot', 'Caesar Bot', 'Atlas Bot', 'Nova Bot'];
const AVATARS: PlayerAvatarId[] = ['crown', 'rocket', 'gem', 'flame', 'ghost', 'star', 'bolt', 'cat'];

const socketMeta = new Map<string, { roomCode: string; playerId: string }>();

interface CreateRoomPayload {
  playerId: string;
  playerName: string;
  isPublic?: boolean;
  avatar?: PlayerAvatarId;
  color?: string;
  vsBotsCount?: number;
}

interface JoinRoomPayload {
  roomCode: string;
  playerId: string;
  playerName: string;
  avatar?: PlayerAvatarId;
  color?: string;
}

function emitError(socket: Socket, message: string): void {
  socket.emit('action_error', message);
}

function runTask(socket: Socket, task: () => Promise<void>): void {
  void task().catch((err) => {
    if (err instanceof RoomBusyError) {
      emitError(socket, err.message);
      return;
    }
    console.error('[socket] handler failed', err);
    emitError(socket, 'Server error. Try again.');
  });
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function publishRoom(io: Server, store: RoomStore, code: string, room: ServerRoom): void {
  io.to(code).emit('game_state', room.state);
  scheduleRoom(io, store, code, room);
}

async function sendRoomList(socket: Socket, store: RoomStore): Promise<void> {
  try {
    socket.emit('public_rooms', await listPublicRooms(store));
  } catch (err) {
    console.error('[socket] failed to list rooms', err);
    socket.emit('public_rooms', []);
  }
}

async function broadcastRoomList(io: Server, store: RoomStore): Promise<void> {
  try {
    io.emit('public_rooms', await listPublicRooms(store));
  } catch (err) {
    console.error('[socket] failed to broadcast room list', err);
  }
}

function createBotPlayer(room: ServerRoom, index: number) {
  const { state } = room;
  const usedColors = new Set(state.players.map((p) => p.color));
  const usedAvatars = new Set(state.players.map((p) => p.avatar));
  const usedNames = new Set(state.players.map((p) => p.name));

  return {
    id: `bot_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 6)}`,
    name: BOT_NAMES.find((name) => !usedNames.has(name)) ?? `Bot ${state.players.length + 1}`,
    color: PLAYER_COLORS.find((color) => !usedColors.has(color)) ?? PLAYER_COLORS[state.players.length % PLAYER_COLORS.length],
    avatar: AVATARS.find((avatar) => !usedAvatars.has(avatar)) ?? AVATARS[state.players.length % AVATARS.length],
    isBot: true,
    isHost: false,
    connected: true,
    money: state.settings.startingCash,
    supplies: state.settings.startingSupplies,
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
}

export function registerSocketHandlers(io: Server, store: RoomStore): void {
  io.on('connection', (socket) => {
    void sendRoomList(socket, store);

    socket.on('list_rooms', () => {
      void sendRoomList(socket, store);
    });

    socket.on('heartbeat', () => {
      // No-op: receiving the packet wakes suspended serverless instances so
      // scheduled turn timers and bot actions can run.
    });

    socket.on('create_room', (payload: CreateRoomPayload) => {
      runTask(socket, async () => {
        const playerId = payload.playerId || `p_${socket.id}`;
        let room: ServerRoom | null = null;

        for (let attempt = 0; attempt < 12; attempt += 1) {
          const roomCode = generateRoomCode();
          const candidate = createRoom(
            roomCode,
            playerId,
            payload.playerName || 'Commander 1',
            Boolean(payload.isPublic),
            payload.avatar,
            payload.color
          );
          candidate.state.players[0].sessionId = socket.id;

          if (payload.vsBotsCount && payload.vsBotsCount > 0) {
            const count = Math.min(payload.vsBotsCount, candidate.state.settings.maxPlayers - 1);
            for (let i = 0; i < count; i += 1) {
              candidate.state.players.push(createBotPlayer(candidate, i));
            }
          }

          if (await store.create(roomCode, candidate)) {
            room = candidate;
            break;
          }
        }

        if (!room) {
          emitError(socket, 'Could not create a room. Try again.');
          return;
        }

        socket.join(room.state.roomCode);
        socketMeta.set(socket.id, { roomCode: room.state.roomCode, playerId });
        socket.emit('joined_room', { roomCode: room.state.roomCode, playerId });
        publishRoom(io, store, room.state.roomCode, room);
        await broadcastRoomList(io, store);
      });
    });

    socket.on('join_room', (payload: JoinRoomPayload) => {
      runTask(socket, async () => {
        const code = (payload.roomCode || '').trim().toUpperCase();
        if (!code) {
          emitError(socket, 'Enter a room code.');
          return;
        }

        const playerId = payload.playerId || `p_${socket.id}`;
        const result = await store.withLock(code, async () => {
          const room = await store.get(code);
          if (!room) return { ok: false as const, error: `Room "${code}" not found.` };

          const existing = room.state.players.find((player) => player.id === playerId);

          if (existing) {
            existing.connected = true;
            existing.sessionId = socket.id;
            if (payload.playerName?.trim()) existing.name = payload.playerName.trim().slice(0, 18);
            await store.save(room);
            socket.join(code);
            socketMeta.set(socket.id, { roomCode: code, playerId });
            socket.emit('joined_room', { roomCode: code, playerId });
            publishRoom(io, store, code, room);
            return { ok: true as const, room };
          }

          if (room.state.phase !== 'lobby') {
            return { ok: false as const, error: 'This campaign has already started.' };
          }
          if (room.state.players.length >= room.state.settings.maxPlayers) {
            return { ok: false as const, error: 'Room is full.' };
          }

          const usedColors = new Set(room.state.players.map((player) => player.color));
          const usedAvatars = new Set(room.state.players.map((player) => player.avatar));
          const chosenColor =
            payload.color && !usedColors.has(payload.color)
              ? payload.color
              : PLAYER_COLORS.find((color) => !usedColors.has(color)) ??
                PLAYER_COLORS[room.state.players.length % PLAYER_COLORS.length];
          const chosenAvatar =
            payload.avatar && !usedAvatars.has(payload.avatar)
              ? payload.avatar
              : AVATARS.find((avatar) => !usedAvatars.has(avatar)) ??
                AVATARS[room.state.players.length % AVATARS.length];

          const newPlayer = {
            id: playerId,
            name: payload.playerName?.trim().slice(0, 18) || `Commander ${room.state.players.length + 1}`,
            color: chosenColor,
            avatar: chosenAvatar,
            isBot: false,
            isHost: false,
            connected: true,
            sessionId: socket.id,
            money: room.state.settings.startingCash,
            supplies: room.state.settings.startingSupplies,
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

          room.state.players.push(newPlayer);
          addLog(room.state, `${newPlayer.name} joined the command lobby.`, 'system', newPlayer.id);
          await store.save(room);

          socket.join(code);
          socketMeta.set(socket.id, { roomCode: code, playerId });
          socket.emit('joined_room', { roomCode: code, playerId });
          publishRoom(io, store, code, room);
          return { ok: true as const, room };
        });

        if (!result.ok) {
          emitError(socket, result.error);
          return;
        }
        await broadcastRoomList(io, store);
      });
    });

    socket.on('leave_room', () => {
      handleLeave(socket, io, store);
    });

    socket.on('update_settings', (partial: Partial<RoomSettings> & { isPublic?: boolean }) => {
      runTask(socket, async () => {
        const meta = socketMeta.get(socket.id);
        if (!meta) return;

        const result = await store.withLock(meta.roomCode, async () => {
          const room = await store.get(meta.roomCode);
          if (!room || room.state.phase !== 'lobby') return null;
          const player = room.state.players.find((p) => p.id === meta.playerId);
          if (!player?.isHost) return { error: 'Only the host can change room settings.' };

          if (typeof partial.isPublic === 'boolean') room.state.isPublic = partial.isPublic;
          const { isPublic: _ignored, ...rest } = partial;
          room.state.settings = { ...room.state.settings, ...rest };
          for (const p of room.state.players) {
            p.money = room.state.settings.startingCash;
            p.supplies = room.state.settings.startingSupplies;
          }
          await store.save(room);
          publishRoom(io, store, meta.roomCode, room);
          return { room };
        });

        if (!result) return;
        if ('error' in result && result.error) {
          emitError(socket, result.error);
          return;
        }
        await broadcastRoomList(io, store);
      });
    });

    socket.on('add_bot', () => {
      runTask(socket, async () => {
        const meta = socketMeta.get(socket.id);
        if (!meta) return;

        const result = await store.withLock(meta.roomCode, async () => {
          const room = await store.get(meta.roomCode);
          if (!room || room.state.phase !== 'lobby') return null;
          const host = room.state.players.find((p) => p.id === meta.playerId);
          if (!host?.isHost) return null;
          if (room.state.players.length >= room.state.settings.maxPlayers) {
            return { error: 'Room is full.' };
          }

          const bot = createBotPlayer(room, room.state.players.length);
          room.state.players.push(bot);
          addLog(room.state, `${bot.name} joined the command lobby.`, 'system');
          await store.save(room);
          publishRoom(io, store, meta.roomCode, room);
          return { room };
        });

        if (!result) return;
        if ('error' in result && result.error) {
          emitError(socket, result.error);
          return;
        }
        await broadcastRoomList(io, store);
      });
    });

    socket.on('remove_player', (targetId: string) => {
      runTask(socket, async () => {
        const meta = socketMeta.get(socket.id);
        if (!meta) return;

        const room = await store.withLock(meta.roomCode, async () => {
          const loaded = await store.get(meta.roomCode);
          if (!loaded || loaded.state.phase !== 'lobby') return null;
          const host = loaded.state.players.find((p) => p.id === meta.playerId);
          if (!host?.isHost || targetId === host.id) return null;

          loaded.state.players = loaded.state.players.filter((p) => p.id !== targetId);
          await store.save(loaded);
          publishRoom(io, store, meta.roomCode, loaded);
          return loaded;
        });

        if (room) await broadcastRoomList(io, store);
      });
    });

    socket.on('start_game', () => {
      runTask(socket, async () => {
        const meta = socketMeta.get(socket.id);
        if (!meta) return;

        const result = await store.withLock(meta.roomCode, async () => {
          const room = await store.get(meta.roomCode);
          if (!room) return null;
          const host = room.state.players.find((p) => p.id === meta.playerId);
          if (!host?.isHost) return { error: 'Only the host can start the campaign.' };

          const err = startGame(room);
          if (err) return { error: err };

          await store.save(room);
          publishRoom(io, store, meta.roomCode, room);
          return { room };
        });

        if (!result) return;
        if ('error' in result && result.error) {
          emitError(socket, result.error);
          return;
        }
        await broadcastRoomList(io, store);
      });
    });

    socket.on('play_again', () => {
      runTask(socket, async () => {
        const meta = socketMeta.get(socket.id);
        if (!meta) return;

        const room = await store.withLock(meta.roomCode, async () => {
          const loaded = await store.get(meta.roomCode);
          if (!loaded) return null;
          const host = loaded.state.players.find((p) => p.id === meta.playerId);
          if (!host?.isHost) return null;

          loaded.state.phase = 'lobby';
          loaded.state.winnerId = null;
          loaded.state.winReason = null;
          loaded.state.properties = {};
          loaded.state.auction = null;
          loaded.state.pendingDebt = null;
          loaded.state.alliances = [];
          loaded.state.allianceProposals = [];
          loaded.state.ceasefires = [];
          loaded.state.contracts = [];
          loaded.state.lastCombat = null;
          loaded.state.lastCard = null;
          loaded.state.lastDice = null;
          loaded.state.vacationPot = 0;
          for (const p of loaded.state.players) {
            p.bankrupt = false;
            p.position = 0;
            p.inPrison = false;
            p.prisonTurns = 0;
            p.doublesStreak = 0;
            p.hand = [];
            p.rentImmunityCharges = 0;
            p.nextAttackBonus = 0;
            p.attacksUsedThisTurn = 0;
            p.money = loaded.state.settings.startingCash;
            p.supplies = loaded.state.settings.startingSupplies;
          }
          await store.save(loaded);
          publishRoom(io, store, meta.roomCode, loaded);
          return loaded;
        });

        if (room) await broadcastRoomList(io, store);
      });
    });

    socket.on('roll_dice', () => runAction(socket, io, store, (room, pid) => rollDice(room, pid)));
    socket.on('pay_bail', () =>
      runAction(socket, io, store, (room, pid) => payPrisonBail(room.state, pid))
    );
    socket.on('buy_property', () =>
      runAction(socket, io, store, (room, pid) => buyCurrentProperty(room.state, pid))
    );
    socket.on('pass_property', () =>
      runAction(socket, io, store, (room, pid) => passCurrentProperty(room.state, pid))
    );
    socket.on('auction_bid', (amount: number) =>
      runAction(socket, io, store, (room, pid) => placeAuctionBid(room.state, pid, Number(amount)))
    );
    socket.on('auction_pass', () =>
      runAction(socket, io, store, (room, pid) => passAuction(room.state, pid))
    );
    socket.on('toggle_mortgage', (tileIndex: number) =>
      runAction(socket, io, store, (room, pid) => toggleMortgage(room.state, pid, Number(tileIndex)))
    );
    socket.on('pay_debt', () =>
      runAction(socket, io, store, (room, pid) => payPendingDebt(room.state, pid))
    );
    socket.on('declare_bankruptcy', () =>
      runAction(socket, io, store, (room, pid) => declareBankruptcy(room.state, pid))
    );
    socket.on('end_turn', () =>
      runAction(socket, io, store, (room, pid) => {
        const current = getCurrentPlayer(room.state);
        if (!current || current.id !== pid) return 'Not your turn.';
        return endTurn(room.state);
      })
    );

    socket.on('build_structure', (p: { tileIndex: number; building: BuildingType }) =>
      runAction(socket, io, store, (room, pid) =>
        buildStructure(room.state, pid, Number(p.tileIndex), p.building)
      )
    );
    socket.on('sell_structure', (p: { tileIndex: number; building: BuildingType }) =>
      runAction(socket, io, store, (room, pid) =>
        sellStructure(room.state, pid, Number(p.tileIndex), p.building)
      )
    );

    socket.on('recruit_units', (p: { tileIndex: number; unitType: UnitType; count: number }) =>
      runAction(socket, io, store, (room, pid) =>
        recruitUnits(room.state, pid, Number(p.tileIndex), p.unitType, Number(p.count))
      )
    );
    socket.on('redeploy_units', (p: { fromTile: number; toTile: number; units: UnitCounts }) =>
      runAction(socket, io, store, (room, pid) =>
        redeployUnits(room.state, pid, Number(p.fromTile), Number(p.toTile), p.units)
      )
    );
    socket.on('attack_territory', (p: { originTile: number; targetTile: number; units: UnitCounts }) =>
      runAction(socket, io, store, (room, pid) =>
        attackTerritory(room.state, pid, Number(p.originTile), Number(p.targetTile), p.units)
      )
    );

    socket.on('propose_alliance', (toId: string) =>
      runAction(socket, io, store, (room, pid) => proposeAlliance(room.state, pid, toId))
    );
    socket.on('respond_alliance', (p: { proposalId: string; accept: boolean }) =>
      runAction(socket, io, store, (room, pid) => respondAlliance(room.state, pid, p.proposalId, p.accept))
    );
    socket.on('break_alliance', (partnerId: string) =>
      runAction(socket, io, store, (room, pid) => breakAlliance(room.state, pid, partnerId))
    );
    socket.on('create_contract', (payload: Parameters<typeof createContract>[2]) =>
      runAction(socket, io, store, (room, pid) => createContract(room.state, pid, payload))
    );
    socket.on('respond_contract', (p: { contractId: string; action: 'accept' | 'reject' | 'cancel' }) =>
      runAction(socket, io, store, (room, pid) => respondContract(room.state, pid, p.contractId, p.action))
    );
    socket.on('play_card', (p: { cardId: string; targetPlayerId?: string; targetTileIndex?: number }) =>
      runAction(socket, io, store, (room, pid) =>
        playTacticalCard(room.state, pid, p.cardId, p.targetPlayerId, p.targetTileIndex)
      )
    );

    socket.on('send_chat', (text: string) => {
      runTask(socket, async () => {
        const meta = socketMeta.get(socket.id);
        if (!meta) return;

        await store.withLock(meta.roomCode, async () => {
          const room = await store.get(meta.roomCode);
          if (!room) return;
          const player = room.state.players.find((p) => p.id === meta.playerId);
          if (!player) return;

          const clean = (text || '').trim().slice(0, 240);
          if (!clean) return;

          room.state.chat.push({
            id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            senderId: player.id,
            senderName: player.name,
            senderColor: player.color,
            text: clean,
            timestamp: Date.now(),
          });
          if (room.state.chat.length > 100) room.state.chat = room.state.chat.slice(-100);

          await store.save(room);
          publishRoom(io, store, meta.roomCode, room);
        });
      });
    });

    socket.on('disconnect', () => {
      const meta = socketMeta.get(socket.id);
      if (!meta) return;
      socketMeta.delete(socket.id);

      void (async () => {
        try {
          const room = await store.withLock(meta.roomCode, async () => {
            const loaded = await store.get(meta.roomCode);
            if (!loaded) return null;
            const player = loaded.state.players.find((p) => p.id === meta.playerId);
            if (!player) return null;
            // A newer connection has already replaced this socket.
            if (player.sessionId && player.sessionId !== socket.id) return null;

            player.connected = false;
            await store.save(loaded);
            publishRoom(io, store, meta.roomCode, loaded);
            return loaded;
          });
          if (!room) return;
        } catch (err) {
          console.error('[socket] disconnect handling failed', err);
        }
      })();
    });
  });
}

function handleLeave(socket: Socket, io: Server, store: RoomStore): void {
  const meta = socketMeta.get(socket.id);
  if (!meta) return;

  socketMeta.delete(socket.id);
  socket.leave(meta.roomCode);

  void (async () => {
    let deleted = false;

    try {
      const result = await store.withLock(meta.roomCode, async () => {
        const room = await store.get(meta.roomCode);
        if (!room) return null;

        const leaver = room.state.players.find((p) => p.id === meta.playerId);
        // An older tab must not remove a player who has already reconnected
        // through a newer session.
        if (leaver?.sessionId && leaver.sessionId !== socket.id) {
          return { deleted: false as const };
        }

        if (room.state.phase === 'lobby') {
          room.state.players = room.state.players.filter((p) => p.id !== meta.playerId);
          if (room.state.players.filter((p) => !p.isBot).length === 0) {
            await store.remove(meta.roomCode);
            return { deleted: true as const };
          }
          if (!room.state.players.some((p) => p.isHost)) {
            const nextHuman = room.state.players.find((p) => !p.isBot);
            if (nextHuman) nextHuman.isHost = true;
          }
          await store.save(room);
          publishRoom(io, store, meta.roomCode, room);
          return { deleted: false as const };
        }

        if (leaver) {
          leaver.connected = false;
          leaver.sessionId = undefined;
          await store.save(room);
          publishRoom(io, store, meta.roomCode, room);
        }
        return { deleted: false as const };
      });

      if (result?.deleted) {
        deleted = true;
        clearRoomTimer(meta.roomCode);
      }
    } catch (err) {
      console.error('[socket] leave handling failed', err);
    }

    await broadcastRoomList(io, store);
  })();
}

function runAction(
  socket: Socket,
  io: Server,
  store: RoomStore,
  fn: (room: ServerRoom, playerId: string) => string | null
): void {
  const meta = socketMeta.get(socket.id);
  if (!meta) return;

  runTask(socket, async () => {
    let error: string | null = null;
    let found = false;

    await store.withLock(meta.roomCode, async () => {
      const room = await store.get(meta.roomCode);
      if (!room) return;

      found = true;
      error = fn(room, meta.playerId);
      if (error) return;

      await store.save(room);
      publishRoom(io, store, meta.roomCode, room);
    });

    if (error) emitError(socket, error);
    else if (!found) emitError(socket, 'Room not found.');
  });
}
