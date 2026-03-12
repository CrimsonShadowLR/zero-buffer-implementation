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
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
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
          this.router.route(socket, packet.data, socket.id);
        }
      });
    });
  }

  handleConnection(client: Socket): void {
    this.logger.log(`Client connected: ${client.id}`);
    this.gameService.initializeSession(client.id, 1000);
    this.sender.sendStateUpdate(client, client.id);
  }

  handleDisconnect(client: Socket): void {
    this.logger.log(`Client disconnected: ${client.id}`);
    this.gameService.endSession(client.id);
  }

}
