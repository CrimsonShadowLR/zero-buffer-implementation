import { Injectable } from '@nestjs/common';
import { Socket } from 'socket.io';
import { GameService } from '../../game/game.service';
import { SocketSenderService } from '../services/socket-sender.service';
import {
  GetHistoryRequest,
  HistoryResponse,
  MessageType,
} from '../../types/game.types';

@Injectable()
export class GetHistoryHandler {
  constructor(
    private readonly gameService: GameService,
    private readonly sender: SocketSenderService,
  ) {}

  handle(socket: Socket, sessionId: string, message: GetHistoryRequest): void {
    const rounds = this.gameService.getHistory(sessionId, message.limit);

    const response: HistoryResponse = {
      type: MessageType.HISTORY_RESPONSE,
      rounds,
    };

    this.sender.send(socket, response);
  }
}
