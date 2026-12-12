import React, { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import confetti from 'canvas-confetti';
import {
  Check,
  Copy,
  FileSignature,
  LogOut,
  RotateCcw,
  Shield,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  BuildingType,
  GameState,
  PLAYER_COLORS,
  PlayerAvatarId,
  PublicRoomSummary,
  RoomSettings,
  TileData,
  UNIT_ORDER,
  UNIT_SPECS,
  UnitCounts,
  UnitType,
} from '@shared/types';
import { HomeScreen } from './components/HomeScreen';
import { LobbyScreen } from './components/LobbyScreen';
import { Board } from './components/Board';
import { PlayersPanel } from './components/PlayersPanel';
import { ChatPanel } from './components/ChatPanel';
import { TileModal } from './components/TileModal';
import { ContractModal } from './components/ContractModal';
import { CommandDeck, CommandTab } from './components/CommandDeck';
import { AvatarIcon } from './components/Icons';
import { sfx } from './utils/sound';

function getOrCreatePlayerId(): string {
  const key = 'dominion_player_id';
  let id = localStorage.getItem(key);
  if (!id) {
    id = `p_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
    localStorage.setItem(key, id);
  }
  return id;
}

// When the UI is hosted separately from the game server (e.g. Vercel + Render),
// set VITE_SERVER_URL at build time. Empty means "same origin", which works for
// local dev (Vite proxy) and for single-service deployments.
const SERVER_URL = (import.meta.env.VITE_SERVER_URL || '').replace(/\/+$/, '');

// Vercel mounts the Socket.IO function at /api/socket-io, so the socket path
// becomes /api/socket-io/socket.io. Local dev and Render use the default path.
const IS_VERCEL_HOST =
  typeof window !== 'undefined' && window.location.hostname.endsWith('.vercel.app');
const SOCKET_PATH = SERVER_URL
  ? '/socket.io'
  : __VERCEL__ || IS_VERCEL_HOST
    ? '/api/socket-io/socket.io'
    : '/socket.io';

export function App() {
  const [playerId] = useState<string>(() => getOrCreatePlayerId());
  const [playerName, setPlayerName] = useState<string>(
    () => localStorage.getItem('dominion_player_name') || 'Commander'
  );
  const [avatar, setAvatar] = useState<PlayerAvatarId>(
    () => (localStorage.getItem('dominion_avatar') as PlayerAvatarId) || 'crown'
  );
  const [color, setColor] = useState<string>(
    () => localStorage.getItem('dominion_color') || PLAYER_COLORS[0]
  );

  const [connected, setConnected] = useState(false);
  const [connectionError, setConnectionError] = useState(false);
  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const [hoveredPlayerId, setHoveredPlayerId] = useState<string | null>(null);
  const [selectedTile, setSelectedTile] = useState<TileData | null>(null);
  const [contractOpen, setContractOpen] = useState(false);
  const [contractPartnerId, setContractPartnerId] = useState<string | null>(null);
  const [commandTab, setCommandTab] = useState<CommandTab>('territories');
  const [preselectedAttackTarget, setPreselectedAttackTarget] = useState<number | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const prevStateRef = useRef<GameState | null>(null);
  const profileRef = useRef({ playerName, avatar, color });

  useEffect(() => {
    profileRef.current = { playerName, avatar, color };
  }, [playerName, avatar, color]);

  useEffect(() => {
    localStorage.setItem('dominion_player_name', playerName);
  }, [playerName]);

  useEffect(() => {
    localStorage.setItem('dominion_avatar', avatar);
  }, [avatar]);

  useEffect(() => {
    localStorage.setItem('dominion_color', color);
  }, [color]);

  useEffect(() => {
    const socket = io(SERVER_URL || undefined, {
      path: SOCKET_PATH,
      transports: ['websocket'],
    });
    socketRef.current = socket;
    let heartbeat: ReturnType<typeof setInterval> | undefined;

    const stopHeartbeat = () => {
      if (heartbeat) clearInterval(heartbeat);
      heartbeat = undefined;
    };

    socket.on('connect', () => {
      setConnected(true);
      setConnectionError(false);
      const params = new URLSearchParams(window.location.search);
      const urlRoom = params.get('room');
      if (urlRoom) {
        const profile = profileRef.current;
        socket.emit('join_room', {
          roomCode: urlRoom.toUpperCase(),
          playerId,
          playerName: profile.playerName,
          avatar: profile.avatar,
          color: profile.color,
        });
      }

      // On Vercel, an idle function instance may be suspended. A tiny heartbeat
      // wakes it so turn timers and bot turns keep progressing.
      stopHeartbeat();
      heartbeat = setInterval(() => {
        if (socket.connected) socket.emit('heartbeat');
      }, 2000);
    });

    socket.on('disconnect', () => {
      setConnected(false);
      stopHeartbeat();
    });
    socket.on('connect_error', () => setConnectionError(true));
    socket.on('public_rooms', (rooms: PublicRoomSummary[]) => setPublicRooms(rooms));

    socket.on('joined_room', ({ roomCode }: { roomCode: string }) => {
      const url = new URL(window.location.href);
      url.searchParams.set('room', roomCode);
      window.history.replaceState({}, '', url.toString());
    });

    socket.on('game_state', (next: GameState) => {
      const prev = prevStateRef.current;
      if (prev && next.roomCode === prev.roomCode) {
        if (
          next.lastDice &&
          (!prev.lastDice || prev.turnCount !== next.turnCount || prev.hasRolledThisTurn !== next.hasRolledThisTurn)
        ) {
          sfx.roll();
        }
        if (next.lastCard && next.lastCard.timestamp !== prev.lastCard?.timestamp) {
          sfx.card();
        }
        if (next.lastCombat && next.lastCombat.id !== prev.lastCombat?.id) {
          sfx.prison();
        }
        if (next.phase === 'game_over' && prev.phase !== 'game_over') {
          sfx.win();
          confetti({ particleCount: 130, spread: 85, origin: { y: 0.6 } });
        }
      }
      prevStateRef.current = next;
      setGameState(next);
    });

    socket.on('action_error', (msg: string) => {
      setErrorToast(msg);
      setTimeout(() => setErrorToast(null), 3400);
    });

    return () => {
      stopHeartbeat();
      socket.disconnect();
    };
  }, [playerId]);

  const emit = (event: string, payload?: unknown) => {
    socketRef.current?.emit(event, payload);
  };

  const handleLeaveRoom = () => {
    emit('leave_room');
    setGameState(null);
    prevStateRef.current = null;
    const url = new URL(window.location.href);
    url.searchParams.delete('room');
    window.history.replaceState({}, '', url.toString());
  };

  const toggleMute = () => {
    sfx.muted = !muted;
    setMuted(!muted);
  };

  const copyRoomLink = () => {
    if (!gameState) return;
    const invite = `${window.location.origin}?room=${gameState.roomCode}`;
    navigator.clipboard.writeText(invite).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  return (
    <>
      {errorToast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] px-4 py-2.5 rounded-xl bg-rose-600 text-white text-sm font-semibold shadow-2xl border border-rose-400/50 animate-bounce">
          {errorToast}
        </div>
      )}

      {!gameState ? (
        <HomeScreen
          playerName={playerName}
          setPlayerName={setPlayerName}
          avatar={avatar}
          setAvatar={setAvatar}
          color={color}
          setColor={setColor}
          publicRooms={publicRooms}
          connected={connected}
          connectionError={connectionError}
          onRefreshRooms={() => emit('list_rooms')}
          onCreateRoom={({ isPublic, vsBotsCount }) =>
            emit('create_room', {
              playerId,
              playerName,
              isPublic,
              avatar,
              color,
              vsBotsCount,
            })
          }
          onJoinRoom={(roomCode) =>
            emit('join_room', {
              roomCode,
              playerId,
              playerName,
              avatar,
              color,
            })
          }
        />
      ) : gameState.phase === 'lobby' ? (
        <LobbyScreen
          state={gameState}
          myPlayerId={playerId}
          onLeave={handleLeaveRoom}
          onStartGame={() => emit('start_game')}
          onAddBot={() => emit('add_bot')}
          onRemovePlayer={(id) => emit('remove_player', id)}
          onUpdateSettings={(partial: Partial<RoomSettings> & { isPublic?: boolean }) =>
            emit('update_settings', partial)
          }
        />
      ) : (
        <ActiveGameView
          state={gameState}
          myPlayerId={playerId}
          muted={muted}
          copiedCode={copiedCode}
          hoveredPlayerId={hoveredPlayerId}
          selectedTile={selectedTile}
          contractOpen={contractOpen}
          contractPartnerId={contractPartnerId}
          commandTab={commandTab}
          preselectedAttackTarget={preselectedAttackTarget}
          onToggleMute={toggleMute}
          onCopyLink={copyRoomLink}
          onLeave={handleLeaveRoom}
          onHoverPlayer={setHoveredPlayerId}
          onSelectTile={setSelectedTile}
          onSetCommandTab={setCommandTab}
          onSelectAttackTarget={(tileIdx) => {
            setPreselectedAttackTarget(tileIdx);
            setCommandTab('military');
          }}
          onOpenContract={(partnerId) => {
            setContractPartnerId(partnerId);
            setContractOpen(true);
          }}
          onCloseContract={() => setContractOpen(false)}
          emit={emit}
        />
      )}
    </>
  );
}

interface ActiveGameViewProps {
  state: GameState;
  myPlayerId: string;
  muted: boolean;
  copiedCode: boolean;
  hoveredPlayerId: string | null;
  selectedTile: TileData | null;
  contractOpen: boolean;
  contractPartnerId: string | null;
  commandTab: CommandTab;
  preselectedAttackTarget: number | null;
  onToggleMute: () => void;
  onCopyLink: () => void;
  onLeave: () => void;
  onHoverPlayer: (id: string | null) => void;
  onSelectTile: (t: TileData | null) => void;
  onSetCommandTab: (tab: CommandTab) => void;
  onSelectAttackTarget: (tileIdx: number) => void;
  onOpenContract: (partnerId: string | null) => void;
  onCloseContract: () => void;
  emit: (event: string, payload?: unknown) => void;
}

const ActiveGameView: React.FC<ActiveGameViewProps> = ({
  state,
  myPlayerId,
  muted,
  copiedCode,
  hoveredPlayerId,
  selectedTile,
  contractOpen,
  contractPartnerId,
  commandTab,
  preselectedAttackTarget,
  onToggleMute,
  onCopyLink,
  onLeave,
  onHoverPlayer,
  onSelectTile,
  onSetCommandTab,
  onSelectAttackTarget,
  onOpenContract,
  onCloseContract,
  emit,
}) => {
  const me = state.players.find((p) => p.id === myPlayerId);
  const winner = state.winnerId ? state.players.find((p) => p.id === state.winnerId) : null;
  const myMaint = me
    ? Object.values(state.properties)
        .filter((p) => p.ownerId === me.id)
        .reduce(
          (sum, p) => sum + UNIT_ORDER.reduce((uSum, k) => uSum + p.units[k] * UNIT_SPECS[k].maintenanceCost, 0),
          0
        )
    : 0;

  return (
    <div className="min-h-screen bg-[#0e0c18] text-white flex flex-col">
      {/* Commander HUD Navbar */}
      <header className="border-b border-violet-500/20 bg-[#141122]/95 backdrop-blur px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="font-display font-extrabold text-xl tracking-tight bg-gradient-to-r from-white via-violet-200 to-amber-200 bg-clip-text text-transparent">
            DOMINION
          </span>
          <button
            type="button"
            onClick={onCopyLink}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0e0c18] border border-violet-500/25 text-xs text-slate-300 hover:text-white cursor-pointer"
          >
            <span className="font-mono font-bold text-violet-300">{state.roomCode}</span>
            {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>

          {me && (
            <div className="hidden md:flex items-center gap-2 text-xs">
              <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 font-bold text-emerald-300">
                ${me.money.toLocaleString()}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 font-bold text-amber-300 inline-flex items-center gap-1">
                <Zap className="w-3.5 h-3.5" /> {me.supplies} Supplies
              </span>
              {myMaint > 0 && (
                <span className="px-2 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 font-semibold">
                  Upkeep: -${myMaint}/turn
                </span>
              )}
              {me.rentImmunityCharges > 0 && (
                <span className="px-2 py-1 rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-300 font-bold inline-flex items-center gap-1">
                  <Shield className="w-3 h-3" /> Immunity ({me.rentImmunityCharges})
                </span>
              )}
              {me.nextAttackBonus > 0 && (
                <span className="px-2 py-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 font-bold inline-flex items-center gap-1">
                  <Swords className="w-3 h-3" /> +{me.nextAttackBonus} ATK
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {me && !me.bankrupt && state.phase !== 'game_over' && (
            <button
              type="button"
              onClick={() => onOpenContract(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-bold text-white cursor-pointer transition"
            >
              <FileSignature className="w-3.5 h-3.5" />
              New Contract
            </button>
          )}
          <button
            type="button"
            onClick={onToggleMute}
            className="p-2 rounded-xl bg-[#0e0c18] border border-violet-500/20 text-slate-300 hover:text-white cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onLeave}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600/15 hover:bg-rose-600/30 border border-rose-500/30 text-xs font-semibold text-rose-200 cursor-pointer transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            Leave
          </button>
        </div>
      </header>

      {/* 3-Column Strategy Workspace */}
      <main className="flex-1 p-3 sm:p-4 max-w-[1640px] w-full mx-auto grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left: Players Dashboard + Chat */}
        <div className="xl:col-span-3 space-y-4 order-2 xl:order-1">
          <PlayersPanel
            state={state}
            myPlayerId={myPlayerId}
            onHoverPlayer={onHoverPlayer}
            onProposeAlliance={(id) => emit('propose_alliance', id)}
            onOpenContractWith={(id) => onOpenContract(id)}
          />
          <ChatPanel messages={state.chat} onSend={(text) => emit('send_chat', text)} />
        </div>

        {/* Center: Strategic Board */}
        <div className="xl:col-span-6 order-1 xl:order-2 flex items-center justify-center">
          <Board
            state={state}
            myPlayerId={myPlayerId}
            hoveredPlayerId={hoveredPlayerId}
            onSelectTile={(tile) => onSelectTile(tile)}
            onRollDice={() => emit('roll_dice')}
            onPayBail={() => emit('pay_bail')}
            onBuyProperty={() => {
              sfx.buy();
              emit('buy_property');
            }}
            onPassProperty={() => emit('pass_property')}
            onAuctionBid={(amt) => emit('auction_bid', amt)}
            onAuctionPass={() => emit('auction_pass')}
            onPayDebt={() => {
              sfx.cash();
              emit('pay_debt');
            }}
            onDeclareBankruptcy={() => emit('declare_bankruptcy')}
            onEndTurn={() => emit('end_turn')}
          />
        </div>

        {/* Right: Tabbed Command Deck (Cities / Military / Diplomacy / Cards) */}
        <div className="xl:col-span-3 order-3">
          <CommandDeck
            state={state}
            myPlayerId={myPlayerId}
            activeTab={commandTab}
            setActiveTab={onSetCommandTab}
            preselectedTargetTile={preselectedAttackTarget}
            onSelectTile={(t) => onSelectTile(t)}
            onBuildStructure={(tileIndex: number, building: BuildingType) => {
              sfx.buy();
              emit('build_structure', { tileIndex, building });
            }}
            onRecruitUnits={(tileIndex: number, unitType: UnitType, count: number) => {
              sfx.buy();
              emit('recruit_units', { tileIndex, unitType, count });
            }}
            onRedeployUnits={(fromTile: number, toTile: number, units: UnitCounts) =>
              emit('redeploy_units', { fromTile, toTile, units })
            }
            onAttackTerritory={(originTile: number, targetTile: number, units: UnitCounts) =>
              emit('attack_territory', { originTile, targetTile, units })
            }
            onProposeAlliance={(toId) => emit('propose_alliance', toId)}
            onRespondAlliance={(proposalId, accept) => emit('respond_alliance', { proposalId, accept })}
            onBreakAlliance={(partnerId) => emit('break_alliance', partnerId)}
            onOpenContractModal={(partnerId) => onOpenContract(partnerId)}
            onRespondContract={(contractId, action) => emit('respond_contract', { contractId, action })}
            onPlayCard={(cardId, targetPlayerId, targetTileIndex) => {
              sfx.card();
              emit('play_card', { cardId, targetPlayerId, targetTileIndex });
            }}
          />
        </div>
      </main>

      {/* Modals */}
      <TileModal
        tile={selectedTile}
        state={state}
        myPlayerId={myPlayerId}
        onClose={() => onSelectTile(null)}
        onBuildStructure={(tileIndex, building) => {
          sfx.buy();
          emit('build_structure', { tileIndex, building });
        }}
        onSellStructure={(tileIndex, building) => emit('sell_structure', { tileIndex, building })}
        onToggleMortgage={(tileIndex) => emit('toggle_mortgage', tileIndex)}
        onRecruitUnit={(tileIndex, unitType, count) => {
          sfx.buy();
          emit('recruit_units', { tileIndex, unitType, count });
        }}
        onSelectAttackTarget={onSelectAttackTarget}
      />

      <ContractModal
        open={contractOpen}
        initialPartnerId={contractPartnerId}
        state={state}
        myPlayerId={myPlayerId}
        onClose={onCloseContract}
        onCreateContract={(payload) => emit('create_contract', payload)}
      />

      {/* Victory Modal */}
      {state.phase === 'game_over' && winner && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#171326] border border-amber-400/40 rounded-2xl p-6 text-center shadow-2xl">
            <div className="w-16 h-16 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center mx-auto mb-4">
              <Trophy className="w-8 h-8 text-amber-400" />
            </div>
            <h2 className="text-2xl font-extrabold text-white mb-1">Victory Achieved!</h2>
            <div className="flex items-center justify-center gap-2 text-lg font-bold text-amber-300 mb-2">
              <span className="w-6 h-6 rounded-md flex items-center justify-center" style={{ backgroundColor: winner.color }}>
                <AvatarIcon avatar={winner.avatar} className="w-3.5 h-3.5 text-white" />
              </span>
              {winner.name}
            </div>
            <p className="text-xs text-violet-300 font-semibold mb-4">{state.winReason}</p>
            <p className="text-sm text-slate-400 mb-6">
              Treasury: <strong className="text-emerald-400">${winner.money.toLocaleString()}</strong> &bull;{' '}
              Supplies: <strong className="text-amber-300">{winner.supplies}</strong>
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={onLeave}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-bold text-slate-200 cursor-pointer"
              >
                Back to Home
              </button>
              {me?.isHost && (
                <button
                  type="button"
                  onClick={() => emit('play_again')}
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-sm font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  New Campaign
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
