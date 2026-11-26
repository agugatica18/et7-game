import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { WebSocketServer, WebSocket } from 'ws';
import { ProfileStore } from './src/server/profileStore';
import { SurvivalRoomEngine } from './src/server/roomEngine';
import type { AccessoryId, GameMode, PowerId } from './src/game/survivalConfig';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const MAX_ROOM_PLAYERS = 6;
const TICK_RATE_MS = 50; // Authoritative 20Hz server tick

const profileStore = new ProfileStore();
const rooms = new Map<string, SurvivalRoomEngine>();

function sanitizeRoomId(raw?: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '-')
    .slice(0, 24);
  return cleaned.length > 0 ? cleaned : undefined;
}

function findOrCreateAvailableRoom(requestedRoomId?: string): SurvivalRoomEngine {
  if (requestedRoomId) {
    let room = rooms.get(requestedRoomId);
    if (!room) {
      room = new SurvivalRoomEngine(requestedRoomId, profileStore);
      rooms.set(requestedRoomId, room);
    }
    if (room.players.size < MAX_ROOM_PLAYERS) {
      return room;
    }
  }

  // Default auto-matchmaking into 6-player rooms: "et7-sala-1", "et7-sala-2", etc.
  for (let i = 1; i <= 50; i++) {
    const candidateId = `et7-sala-${i}`;
    let room = rooms.get(candidateId);
    if (!room) {
      room = new SurvivalRoomEngine(candidateId, profileStore);
      rooms.set(candidateId, room);
      return room;
    }
    if (room.players.size < MAX_ROOM_PLAYERS) {
      return room;
    }
  }

  const fallbackId = `et7-sala-${Date.now()}`;
  const fallbackRoom = new SurvivalRoomEngine(fallbackId, profileStore);
  rooms.set(fallbackId, fallbackRoom);
  return fallbackRoom;
}

function broadcastToRoom(
  room: SurvivalRoomEngine,
  payload: unknown,
  excludePlayerId?: string
) {
  const message = JSON.stringify(payload);
  room.clients.forEach((ws, pid) => {
    if (pid !== excludePlayerId && ws.readyState === WebSocket.OPEN) {
      ws.send(message);
    }
  });
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/rooms', (_req, res) => {
    const summary = Array.from(rooms.values()).map((r) => ({
      id: r.id,
      mode: r.mode,
      count: r.players.size,
      max: MAX_ROOM_PLAYERS,
      players: Array.from(r.players.values()).map((p) => ({
        id: p.id,
        name: p.name,
        colorIndex: p.colorIndex,
        level: p.level,
        team: p.team,
      })),
    }));
    res.json({ rooms: summary, maxPlayersPerRoom: MAX_ROOM_PLAYERS });
  });

  app.get('/api/leaderboard', (_req, res) => {
    res.json({ leaderboard: profileStore.getLeaderboard(20) });
  });

  // Authoritative 20Hz simulation loop across all active rooms
  setInterval(() => {
    rooms.forEach((room) => {
      if (room.players.size > 0) {
        room.tick(TICK_RATE_MS / 1000);
      }
    });
  }, TICK_RATE_MS);

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws: WebSocket) => {
    let currentRoom: SurvivalRoomEngine | null = null;
    let playerId: string | null = null;

    ws.on('message', (raw) => {
      try {
        const data = JSON.parse(String(raw));
        if (!data || typeof data.type !== 'string') return;

        if (data.type === 'player:join') {
          if (currentRoom && playerId) {
            currentRoom.removePlayer(playerId);
            broadcastToRoom(currentRoom, {
              type: 'player:left',
              id: playerId,
            });
          }

          const pid: string =
            typeof data.id === 'string' && data.id.trim().length > 0
              ? data.id.trim().slice(0, 32)
              : `p_${Math.random().toString(36).slice(2, 10)}`;
          playerId = pid;

          const profileId: string =
            typeof data.profileId === 'string' && data.profileId.trim().length > 0
              ? data.profileId.trim().slice(0, 48)
              : pid;

          const safeName =
            typeof data.name === 'string'
              ? data.name.trim().slice(0, 16) || 'Alumno ET7'
              : 'Alumno ET7';
          const safeColor =
            typeof data.colorIndex === 'number' && Number.isFinite(data.colorIndex)
              ? Math.max(0, Math.min(5, Math.floor(data.colorIndex)))
              : 0;

          const room = findOrCreateAvailableRoom(sanitizeRoomId(data.roomId));
          const wasEmpty = room.players.size === 0;
          currentRoom = room;

          if (
            wasEmpty &&
            typeof data.mode === 'string' &&
            ['ffa', 'team3v3', 'coop'].includes(data.mode)
          ) {
            room.resetWorldForMode(data.mode as GameMode);
          }

          const player = room.addPlayer(pid, profileId, safeName, safeColor, ws);
          const profile = profileStore.getOrCreate(player.profileId, player.name);

          // Send authoritative initial snapshot + persistent profile + leaderboard
          ws.send(
            JSON.stringify({
              type: 'room:init',
              roomId: room.id,
              selfId: pid,
              maxPlayers: MAX_ROOM_PLAYERS,
              state: room.getSnapshotPayload(),
              profile,
              leaderboard: profileStore.getLeaderboard(12),
            })
          );

          broadcastToRoom(
            room,
            {
              type: 'player:joined',
              id: pid,
              name: player.name,
            },
            pid
          );
          return;
        }

        if (!currentRoom || !playerId) return;

        switch (data.type) {
          case 'player:move': {
            currentRoom.handlePlayerMove(
              playerId,
              Number(data.x),
              Number(data.y),
              Number(data.z || 0),
              data.dir,
              Boolean(data.moving),
              Boolean(data.running)
            );
            break;
          }
          case 'player:profile': {
            currentRoom.handleProfileUpdate(
              playerId,
              typeof data.name === 'string' ? data.name : undefined,
              typeof data.colorIndex === 'number' ? data.colorIndex : undefined
            );
            break;
          }
          case 'player:teleport_zone': {
            if (typeof data.zoneId === 'string') {
              currentRoom.handleTeleportZone(playerId, data.zoneId);
            }
            break;
          }
          case 'player:attack': {
            currentRoom.handleBasicAttack(playerId);
            break;
          }
          case 'player:cast': {
            const slot: 0 | 1 = data.slot === 1 ? 1 : 0;
            currentRoom.handleCastPower(playerId, slot);
            break;
          }
          case 'player:use_item': {
            if (
              data.kind === 'medkit' ||
              data.kind === 'energy' ||
              data.kind === 'shield' ||
              data.kind === 'food'
            ) {
              currentRoom.handleUseInventory(playerId, data.kind);
            }
            break;
          }
          case 'player:craft': {
            currentRoom.handleWorkshopCraft(playerId);
            break;
          }
          case 'player:interact_node': {
            currentRoom.handleInteractNode(playerId);
            break;
          }
          case 'profile:equip_powers': {
            if (typeof data.slot0 === 'string' && typeof data.slot1 === 'string') {
              currentRoom.handleEquipPowers(
                playerId,
                data.slot0 as PowerId,
                data.slot1 as PowerId
              );
            }
            break;
          }
          case 'profile:unlock_power': {
            if (typeof data.powerId === 'string') {
              currentRoom.handleUnlockPower(playerId, data.powerId as PowerId);
            }
            break;
          }
          case 'profile:accessory': {
            if (typeof data.accessoryId === 'string') {
              currentRoom.handleAccessoryAction(
                playerId,
                data.accessoryId as AccessoryId
              );
            }
            break;
          }
          case 'profile:refresh': {
            currentRoom.sendProfileToPlayer(playerId);
            break;
          }
          case 'room:set_mode': {
            if (
              data.mode === 'ffa' ||
              data.mode === 'team3v3' ||
              data.mode === 'coop'
            ) {
              currentRoom.setMode(data.mode);
            }
            break;
          }
          case 'room:restart': {
            currentRoom.resetWorldForMode(currentRoom.mode);
            break;
          }
          case 'room:spawn_boss': {
            currentRoom.spawnBoss();
            break;
          }
          case 'ball:kick': {
            broadcastToRoom(
              currentRoom,
              {
                type: 'ball:kicked',
                playerId,
                x: Number(data.x) || 0,
                y: Number(data.y) || 0,
                z: Number(data.z) || 0,
                vx: Number(data.vx) || 0,
                vy: Number(data.vy) || 0,
                vz: Number(data.vz) || 0,
              },
              playerId
            );
            break;
          }
          default:
            break;
        }
      } catch {
        // Ignore malformed client packets
      }
    });

    ws.on('close', () => {
      if (currentRoom && playerId) {
        currentRoom.removePlayer(playerId);
        broadcastToRoom(currentRoom, {
          type: 'player:left',
          id: playerId,
        });
        if (currentRoom.players.size === 0 && currentRoom.id !== 'et7-sala-1') {
          rooms.delete(currentRoom.id);
        }
      }
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`ET7 School Survival Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
