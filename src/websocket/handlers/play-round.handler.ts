import { Injectable } from '@nestjs/common';
import { Socket } from 'socket.io';
import { GameService, GameError } from '../../game/game.service';
import { SocketSenderService } from '../services/socket-sender.service';
import {
  ErrorCode,
  MessageType,
  PlayRoundRequest,
  RoundResultResponse,
} from '../../types/game.types';

@Injectable()
export class PlayRoundHandler {
  constructor(
    private readonly gameService: GameService,
    private readonly sender: SocketSenderService,
  ) {}

  handle(socket: Socket, sessionId: string, message: PlayRoundRequest): void {
    const { betAmount, riskLevel } = message;
    const round = this.gameService.playRound(sessionId, betAmount, riskLevel);
    const stats = this.gameService.getStats(sessionId);

    if (!stats) {
      throw new GameError('Failed to get stats', ErrorCode.INTERNAL_ERROR);
    }

    const response: RoundResultResponse = {
      type: MessageType.ROUND_RESULT,
      roundId: round.roundId,
      timestamp: round.timestamp,
      isWin: round.isWin,
      multiplier: round.multiplier,
      payout: round.payout,
      balanceAfter: round.balanceAfter,
      stats,
    };

    this.sender.send(socket, response);
  }
}
