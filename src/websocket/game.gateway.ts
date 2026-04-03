import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
} from '@nestjs/websockets';
import { Logger, BeforeApplicationShutdown } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { WebSocket } from 'ws';
import { GameService } from '../game/game.service';
import { MessageRouterService } from './services/message-router.service';

// Largest legitimate client message (PLAY_ROUND) is ~15 bytes after MessagePack encoding.
// 64 KB is a hard ceiling that protects against oversized-frame memory exhaustion
// while leaving ample room for any future message type additions.
// perMessageDeflate is disabled to avoid compression CPU overhead on both sides,
// which would inflate latency numbers and make the Node vs Python vs Go comparison unfair.
@WebSocketGateway({ maxPayload: 64 * 1024, perMessageDeflate: false })
export class GameGateway
  implements
    OnGatewayConnection,
    OnGatewayDisconnect,
    OnGatewayInit,
    BeforeApplicationShutdown
{
  @WebSocketServer()
  server: WebSocket.Server;

  private readonly logger = new Logger(GameGateway.name);
  private readonly sessions = new WeakMap<WebSocket, string>();
  private readonly isAlive = new WeakMap<WebSocket, boolean>();
  private heartbeatInterval: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly gameService: GameService,
    private readonly router: MessageRouterService,
  ) {}

  afterInit(server: WebSocket.Server): void {
    this.heartbeatInterval = setInterval(() => {
      server.clients.forEach((client) => {
        if (this.isAlive.get(client) === false) {
          client.terminate();
          return;
        }
        this.isAlive.set(client, false);
        client.ping();
      });
    }, 30000);
  }

  beforeApplicationShutdown(): void {
    if (this.heartbeatInterval !== null) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  handleConnection(client: WebSocket): void {
    const sessionId = randomUUID();
    this.sessions.set(client, sessionId);
    this.isAlive.set(client, true);
    this.gameService.initializeSession(sessionId, 0);
    this.logger.log(`Client connected: ${sessionId}`);

    client.on('pong', () => {
      this.isAlive.set(client, true);
    });

    client.on('message', (data: WebSocket.RawData) => {
      if (!Buffer.isBuffer(data)) return;
      this.router.route(client, data, sessionId);
    });
  }

  handleDisconnect(client: WebSocket): void {
    const sessionId = this.sessions.get(client);
    if (sessionId) {
      this.gameService.endSession(sessionId);
      this.logger.log(`Client disconnected: ${sessionId}`);
    }
    this.sessions.delete(client);
    this.isAlive.delete(client);
  }
}
