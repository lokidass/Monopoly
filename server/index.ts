import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { Server, Socket } from 'socket.io';
import {
  BuildingType,
  PLAYER_COLORS,
  PlayerAvatarId,
  PublicRoomSummary,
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
  resolveAuction,
  respondAlliance,
  respondContract,
  rollDice,
  sellStructure,
  ServerRoom,
  startGame,
  toggleMortgage,
} from './engine';
import { stepBotAI } from './bot';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3001;
const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
});

const rooms = new Map<string, ServerRoom>();
const socketMeta = new Map<string, { roomCode: string; playerId: string }>();
const lastBotStep = new Map<string, number>();

const BOT_NAMES = ['Marshal Bot', 'Valkyrie Bot', 'Bismarck Bot', 'Athena Bot', 'Caesar Bot', 'Atlas Bot', 'Nova Bot'];
const AVATARS: PlayerAvatarId[] = ['crown', 'rocket', 'gem', 'flame', 'ghost', 'star', 'bolt', 'cat'];

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function getPublicRooms(): PublicRoomSummary[] {
  const list: PublicRoomSummary[] = [];
  for (const room of rooms.values()) {
    const { state } = room;
    if (!state.isPublic) continue;
    if (state.phase !== 'lobby' && state.players.every((p) => p.isBot || !p.connected)) continue;
    const host = state.players.find((p) => p.isHost) ?? state.players[0];
    list.push({
      roomCode: state.roomCode,
      hostName: host?.name ?? 'Commander',
      playerCount: state.players.length,
      maxPlayers: state.settings.maxPlayers,
      phase: state.phase,
      mapId: state.settings.mapId,
    });
  }
  return list;
}

function broadcastRoom(roomCode: string): void {
  const room = rooms.get(roomCode);
  if (!room) return;
  io.to(roomCode).emit('game_state', room.state);
}

function broadcastRoomList(): void {
  io.emit('public_rooms', getPublicRooms());
}

function emitError(socket: Socket, message: string): void {
  socket.emit('action_error', message);
}

app.use(express.json());

app.get('/api/rooms', (_req, res) => {
  res.json(getPublicRooms());
});

const distPath = path.resolve(__dirname, '../dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

io.on('connection', (socket) => {
  socket.emit('public_rooms', getPublicRooms());

  socket.on('list_rooms', () => {
    socket.emit('public_rooms', getPublicRooms());
  });

  socket.on(
    'create_room',
    (payload: {
      playerId: string;
      playerName: string;
      isPublic?: boolean;
      avatar?: PlayerAvatarId;
      color?: string;
      vsBotsCount?: number;
    }) => {
      const roomCode = generateRoomCode();
      const playerId = payload.playerId || `p_${socket.id}`;
      const room = createRoom(
        roomCode,
        playerId,
        payload.playerName || 'Commander 1',
        Boolean(payload.isPublic),
        payload.avatar,
        payload.color
      );

      if (payload.vsBotsCount && payload.vsBotsCount > 0) {
        const count = Math.min(payload.vsBotsCount, room.state.settings.maxPlayers - 1);
        for (let i = 0; i < count; i++) {
          const usedColors = new Set(room.state.players.map((p) => p.color));
          const usedAvatars = new Set(room.state.players.map((p) => p.avatar));
          const botColor = PLAYER_COLORS.find((c) => !usedColors.has(c)) ?? PLAYER_COLORS[i % PLAYER_COLORS.length];
          const botAvatar = AVATARS.find((a) => !usedAvatars.has(a)) ?? AVATARS[i % AVATARS.length];
          room.state.players.push({
            id: `bot_${Date.now()}_${i}`,
            name: BOT_NAMES[i % BOT_NAMES.length],
            color: botColor,
            avatar: botAvatar,
            isBot: true,
            isHost: false,
            connected: true,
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
          });
        }
      }

      rooms.set(roomCode, room);
      socket.join(roomCode);
      socketMeta.set(socket.id, { roomCode, playerId });
      socket.emit('joined_room', { roomCode, playerId });
      broadcastRoom(roomCode);
      broadcastRoomList();
    }
  );

  socket.on(
    'join_room',
    (payload: {
      roomCode: string;
      playerId: string;
      playerName: string;
      avatar?: PlayerAvatarId;
      color?: string;
    }) => {
      const code = (payload.roomCode || '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!room) {
        emitError(socket, `Room "${code}" not found.`);
        return;
      }

      const playerId = payload.playerId || `p_${socket.id}`;
      const existing = room.state.players.find((p) => p.id === playerId);

      if (existing) {
        existing.connected = true;
        if (payload.playerName?.trim()) existing.name = payload.playerName.trim().slice(0, 18);
        socket.join(code);
        socketMeta.set(socket.id, { roomCode: code, playerId });
        socket.emit('joined_room', { roomCode: code, playerId });
        broadcastRoom(code);
        return;
      }

      if (room.state.phase !== 'lobby') {
        emitError(socket, 'This campaign has already started.');
        return;
      }
      if (room.state.players.length >= room.state.settings.maxPlayers) {
        emitError(socket, 'Room is full.');
        return;
      }

      const usedColors = new Set(room.state.players.map((p) => p.color));
      const usedAvatars = new Set(room.state.players.map((p) => p.avatar));
      const chosenColor =
        payload.color && !usedColors.has(payload.color)
          ? payload.color
          : PLAYER_COLORS.find((c) => !usedColors.has(c)) ?? PLAYER_COLORS[room.state.players.length % PLAYER_COLORS.length];
      const chosenAvatar =
        payload.avatar && !usedAvatars.has(payload.avatar)
          ? payload.avatar
          : AVATARS.find((a) => !usedAvatars.has(a)) ?? AVATARS[room.state.players.length % AVATARS.length];

      const newPlayer = {
        id: playerId,
        name: payload.playerName?.trim().slice(0, 18) || `Commander ${room.state.players.length + 1}`,
        color: chosenColor,
        avatar: chosenAvatar,
        isBot: false,
        isHost: false,
        connected: true,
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
      socket.join(code);
      socketMeta.set(socket.id, { roomCode: code, playerId });
      socket.emit('joined_room', { roomCode: code, playerId });
      broadcastRoom(code);
      broadcastRoomList();
    }
  );

  socket.on('leave_room', () => handleLeave(socket));

  socket.on('update_settings', (partial: Partial<RoomSettings> & { isPublic?: boolean }) => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    const room = rooms.get(meta.roomCode);
    if (!room || room.state.phase !== 'lobby') return;
    const player = room.state.players.find((p) => p.id === meta.playerId);
    if (!player?.isHost) {
      emitError(socket, 'Only the host can change room settings.');
      return;
    }
    if (typeof partial.isPublic === 'boolean') room.state.isPublic = partial.isPublic;
    const { isPublic: _ignored, ...rest } = partial;
    room.state.settings = { ...room.state.settings, ...rest };
    for (const p of room.state.players) {
      p.money = room.state.settings.startingCash;
      p.supplies = room.state.settings.startingSupplies;
    }
    broadcastRoom(meta.roomCode);
    broadcastRoomList();
  });

  socket.on('add_bot', () => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    const room = rooms.get(meta.roomCode);
    if (!room || room.state.phase !== 'lobby') return;
    const host = room.state.players.find((p) => p.id === meta.playerId);
    if (!host?.isHost) return;
    if (room.state.players.length >= room.state.settings.maxPlayers) {
      emitError(socket, 'Room is full.');
      return;
    }

    const usedColors = new Set(room.state.players.map((p) => p.color));
    const usedAvatars = new Set(room.state.players.map((p) => p.avatar));
    const usedNames = new Set(room.state.players.map((p) => p.name));
    const name = BOT_NAMES.find((n) => !usedNames.has(n)) ?? `Bot ${room.state.players.length + 1}`;
    const color = PLAYER_COLORS.find((c) => !usedColors.has(c)) ?? PLAYER_COLORS[room.state.players.length % PLAYER_COLORS.length];
    const avatar = AVATARS.find((a) => !usedAvatars.has(a)) ?? AVATARS[room.state.players.length % AVATARS.length];

    room.state.players.push({
      id: `bot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      color,
      avatar,
      isBot: true,
      isHost: false,
      connected: true,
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
    });

    addLog(room.state, `${name} joined the command lobby.`, 'system');
    broadcastRoom(meta.roomCode);
    broadcastRoomList();
  });

  socket.on('remove_player', (targetId: string) => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    const room = rooms.get(meta.roomCode);
    if (!room || room.state.phase !== 'lobby') return;
    const host = room.state.players.find((p) => p.id === meta.playerId);
    if (!host?.isHost || targetId === host.id) return;
    room.state.players = room.state.players.filter((p) => p.id !== targetId);
    broadcastRoom(meta.roomCode);
    broadcastRoomList();
  });

  socket.on('start_game', () => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    const room = rooms.get(meta.roomCode);
    if (!room) return;
    const host = room.state.players.find((p) => p.id === meta.playerId);
    if (!host?.isHost) {
      emitError(socket, 'Only the host can start the campaign.');
      return;
    }
    const err = startGame(room);
    if (err) {
      emitError(socket, err);
      return;
    }
    broadcastRoom(meta.roomCode);
    broadcastRoomList();
  });

  socket.on('play_again', () => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    const room = rooms.get(meta.roomCode);
    if (!room) return;
    const host = room.state.players.find((p) => p.id === meta.playerId);
    if (!host?.isHost) return;

    room.state.phase = 'lobby';
    room.state.winnerId = null;
    room.state.winReason = null;
    room.state.properties = {};
    room.state.auction = null;
    room.state.pendingDebt = null;
    room.state.alliances = [];
    room.state.allianceProposals = [];
    room.state.ceasefires = [];
    room.state.contracts = [];
    room.state.lastCombat = null;
    room.state.lastCard = null;
    room.state.lastDice = null;
    room.state.vacationPot = 0;
    for (const p of room.state.players) {
      p.bankrupt = false;
      p.position = 0;
      p.inPrison = false;
      p.prisonTurns = 0;
      p.doublesStreak = 0;
      p.hand = [];
      p.rentImmunityCharges = 0;
      p.nextAttackBonus = 0;
      p.attacksUsedThisTurn = 0;
      p.money = room.state.settings.startingCash;
      p.supplies = room.state.settings.startingSupplies;
    }
    broadcastRoom(meta.roomCode);
    broadcastRoomList();
  });

  // Core Monopoly actions
  socket.on('roll_dice', () => runAction(socket, (room, pid) => rollDice(room, pid)));
  socket.on('pay_bail', () => runAction(socket, (room, pid) => payPrisonBail(room.state, pid)));
  socket.on('buy_property', () => runAction(socket, (room, pid) => buyCurrentProperty(room.state, pid)));
  socket.on('pass_property', () => runAction(socket, (room, pid) => passCurrentProperty(room.state, pid)));
  socket.on('auction_bid', (amount: number) =>
    runAction(socket, (room, pid) => placeAuctionBid(room.state, pid, Number(amount)))
  );
  socket.on('auction_pass', () => runAction(socket, (room, pid) => passAuction(room.state, pid)));
  socket.on('toggle_mortgage', (tileIndex: number) =>
    runAction(socket, (room, pid) => toggleMortgage(room.state, pid, Number(tileIndex)))
  );
  socket.on('pay_debt', () => runAction(socket, (room, pid) => payPendingDebt(room.state, pid)));
  socket.on('declare_bankruptcy', () =>
    runAction(socket, (room, pid) => declareBankruptcy(room.state, pid))
  );
  socket.on('end_turn', () =>
    runAction(socket, (room, pid) => {
      const current = getCurrentPlayer(room.state);
      if (!current || current.id !== pid) return 'Not your turn.';
      return endTurn(room.state);
    })
  );

  // Strategic Property Upgrades
  socket.on('build_structure', (p: { tileIndex: number; building: BuildingType }) =>
    runAction(socket, (room, pid) => buildStructure(room.state, pid, Number(p.tileIndex), p.building))
  );
  socket.on('sell_structure', (p: { tileIndex: number; building: BuildingType }) =>
    runAction(socket, (room, pid) => sellStructure(room.state, pid, Number(p.tileIndex), p.building))
  );

  // Military System
  socket.on('recruit_units', (p: { tileIndex: number; unitType: UnitType; count: number }) =>
    runAction(socket, (room, pid) =>
      recruitUnits(room.state, pid, Number(p.tileIndex), p.unitType, Number(p.count))
    )
  );
  socket.on('redeploy_units', (p: { fromTile: number; toTile: number; units: UnitCounts }) =>
    runAction(socket, (room, pid) => redeployUnits(room.state, pid, Number(p.fromTile), Number(p.toTile), p.units))
  );
  socket.on('attack_territory', (p: { originTile: number; targetTile: number; units: UnitCounts }) =>
    runAction(socket, (room, pid) =>
      attackTerritory(room.state, pid, Number(p.originTile), Number(p.targetTile), p.units)
    )
  );

  // Diplomacy, Contracts & War/Ceasefire Cards
  socket.on('propose_alliance', (toId: string) =>
    runAction(socket, (room, pid) => proposeAlliance(room.state, pid, toId))
  );
  socket.on('respond_alliance', (p: { proposalId: string; accept: boolean }) =>
    runAction(socket, (room, pid) => respondAlliance(room.state, pid, p.proposalId, p.accept))
  );
  socket.on('break_alliance', (partnerId: string) =>
    runAction(socket, (room, pid) => breakAlliance(room.state, pid, partnerId))
  );
  socket.on('create_contract', (payload) =>
    runAction(socket, (room, pid) => createContract(room.state, pid, payload))
  );
  socket.on('respond_contract', (p: { contractId: string; action: 'accept' | 'reject' | 'cancel' }) =>
    runAction(socket, (room, pid) => respondContract(room.state, pid, p.contractId, p.action))
  );
  socket.on('play_card', (p: { cardId: string; targetPlayerId?: string; targetTileIndex?: number }) =>
    runAction(socket, (room, pid) =>
      playTacticalCard(room.state, pid, p.cardId, p.targetPlayerId, p.targetTileIndex)
    )
  );

  // Chat
  socket.on('send_chat', (text: string) => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    const room = rooms.get(meta.roomCode);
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
    broadcastRoom(meta.roomCode);
  });

  socket.on('disconnect', () => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    const room = rooms.get(meta.roomCode);
    socketMeta.delete(socket.id);
    if (!room) return;
    const player = room.state.players.find((p) => p.id === meta.playerId);
    if (player) {
      player.connected = false;
      broadcastRoom(meta.roomCode);
    }
  });
});

function handleLeave(socket: Socket): void {
  const meta = socketMeta.get(socket.id);
  if (!meta) return;
  const room = rooms.get(meta.roomCode);
  socket.leave(meta.roomCode);
  socketMeta.delete(socket.id);
  if (!room) return;

  if (room.state.phase === 'lobby') {
    room.state.players = room.state.players.filter((p) => p.id !== meta.playerId);
    if (room.state.players.filter((p) => !p.isBot).length === 0) {
      rooms.delete(meta.roomCode);
      broadcastRoomList();
      return;
    }
    if (!room.state.players.some((p) => p.isHost)) {
      const nextHuman = room.state.players.find((p) => !p.isBot);
      if (nextHuman) nextHuman.isHost = true;
    }
  } else {
    const player = room.state.players.find((p) => p.id === meta.playerId);
    if (player) player.connected = false;
  }

  broadcastRoom(meta.roomCode);
  broadcastRoomList();
}

function runAction(socket: Socket, fn: (room: ServerRoom, playerId: string) => string | null): void {
  const meta = socketMeta.get(socket.id);
  if (!meta) return;
  const room = rooms.get(meta.roomCode);
  if (!room) return;

  const err = fn(room, meta.playerId);
  if (err) {
    emitError(socket, err);
    return;
  }
  broadcastRoom(meta.roomCode);
}

setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    const { state } = room;
    let changed = false;

    if (state.phase === 'auction' && state.auction && now >= state.auction.endsAt) {
      resolveAuction(state);
      changed = true;
    }

    if (
      state.turnEndsAt &&
      now >= state.turnEndsAt &&
      state.phase !== 'lobby' &&
      state.phase !== 'game_over' &&
      state.phase !== 'auction'
    ) {
      const current = getCurrentPlayer(state);
      if (current) {
        if (state.phase === 'rolling') {
          rollDice(room, current.id);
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

    const prevBotAt = lastBotStep.get(code) ?? 0;
    if (!changed && now - prevBotAt >= 750) {
      if (stepBotAI(room)) {
        lastBotStep.set(code, now);
        changed = true;
      }
    }

    if (changed) {
      broadcastRoom(code);
    }
  }
}, 400);

server.listen(PORT, () => {
  console.log(`Dominion Strategy Server listening on http://localhost:${PORT}`);
});
