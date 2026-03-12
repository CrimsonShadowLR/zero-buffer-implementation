import { Injectable } from '@nestjs/common';
import { Socket } from 'socket.io';
import { GameService, GameError } from '../../game/game.service';
import { SocketSenderService } from '../services/socket-sender.service';
import {
  ErrorCode,
  GetStatsRequest,
  MessageType,
  StatsResponse,
} from '../../types/game.types';

@Injectable()
export class GetStatsHandler {
  constructor(
    private readonly gameService: GameService,
    private readonly sender: SocketSenderService,
  ) {}

  handle(socket: Socket, sessionId: string, _message: GetStatsRequest): void {
    const stats = this.gameService.getStats(sessionId);

    if (!stats) {
      throw new GameError('Failed to get stats', ErrorCode.INTERNAL_ERROR);
    }

    const response: StatsResponse = {
      type: MessageType.STATS_RESPONSE,
      stats,
    };

    this.sender.send(socket, response);
  }
}
