import { Injectable } from '@nestjs/common';
import { Socket } from 'socket.io';
import { GameService } from '../../game/game.service';
import { SocketSenderService } from '../services/socket-sender.service';
import { ResetGameRequest } from '../../types/game.types';

@Injectable()
export class ResetGameHandler {
  constructor(
    private readonly gameService: GameService,
    private readonly sender: SocketSenderService,
  ) {}

  handle(socket: Socket, sessionId: string, message: ResetGameRequest): void {
    this.gameService.resetSession(sessionId, message.initialBalance);
    this.sender.sendStateUpdate(socket, sessionId);
  }
}
