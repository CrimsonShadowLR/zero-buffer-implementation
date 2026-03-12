import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { GameService } from '../game/game.service';
import { MessageRouterService } from './services/message-router.service';
import { SocketSenderService } from './services/socket-sender.service';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
  transports: ['websocket'],
  perMessageDeflate: false,
})
export class GameGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(GameGateway.name);
  private readonly connections: Map<string, string> = new Map();

  constructor(
    private readonly gameService: GameService,
    private readonly router: MessageRouterService,
    private readonly sender: SocketSenderService,
  ) {}

  afterInit(server: Server): void {
    this.logger.log('WebSocket Gateway initialized');

    server.on('connection', (socket: Socket) => {
      socket.conn.on('packet', (packet) => {
        if (packet.type === 'message' && packet.data instanceof Buffer) {
          const sessionId = this.connections.get(socket.id);
          if (!sessionId) return;
          this.router.route(socket, packet.data, sessionId);
        }
      });
    });
  }

  handleConnection(client: Socket): void {
    const sessionId = client.id;
    this.connections.set(client.id, sessionId);
    this.logger.log(`Client connected: ${client.id}`);

    this.gameService.initializeSession(sessionId, 1000);
    this.sender.sendStateUpdate(client, sessionId);
  }

  handleDisconnect(client: Socket): void {
    const sessionId = this.connections.get(client.id);
    if (sessionId) {
      this.gameService.endSession(sessionId);
      this.connections.delete(client.id);
    }
    this.logger.log(`Client disconnected: ${client.id}`);
  }

}
