import { Injectable } from '@nestjs/common';
import { Socket } from 'socket.io';
import { GameService, GameError } from '../../game/game.service';
import { SocketSenderService } from '../services/socket-sender.service';
import {
  ErrorCode,
  MessageType,
  ResetGameRequest,
  StateUpdateResponse,
} from '../../types/game.types';

@Injectable()
export class ResetGameHandler {
  private readonly MAX_BALANCE = 1_000_000_000;

  constructor(
    private readonly gameService: GameService,
    private readonly sender: SocketSenderService,
  ) {}

  handle(socket: Socket, sessionId: string, message: ResetGameRequest): void {
    if (
      !Number.isInteger(message.initialBalance) ||
      message.initialBalance <= 0 ||
      message.initialBalance > this.MAX_BALANCE
    ) {
      throw new GameError('Invalid initial balance', ErrorCode.INVALID_MESSAGE);
    }

    const state = this.gameService.resetSession(sessionId, message.initialBalance);
    const stats = this.gameService.getStats(sessionId);

    const response: StateUpdateResponse = {
      type: MessageType.STATE_UPDATE,
      balance: state.currentBalance,
      roundCount: state.totalRounds,
      stats: stats!,
    };

    this.sender.send(socket, response);
  }
}
