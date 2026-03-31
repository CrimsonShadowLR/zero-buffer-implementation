import { Injectable, Logger } from '@nestjs/common';
import { Socket } from 'socket.io';
import { GameError } from '../../game/game.service';
import { decode } from '../../utils/binary-codec';
import { ClientMessage, ErrorCode, MessageType, RiskLevel } from '../../types/game.types';
import { SocketSenderService } from './socket-sender.service';
import { PlayRoundHandler } from '../handlers/play-round.handler';
import { GetHistoryHandler } from '../handlers/get-history.handler';
import { GetStatsHandler } from '../handlers/get-stats.handler';
import { ResetGameHandler } from '../handlers/reset-game.handler';

@Injectable()
export class MessageRouterService {
  private readonly logger = new Logger(MessageRouterService.name);

  constructor(
    private readonly sender: SocketSenderService,
    private readonly playRoundHandler: PlayRoundHandler,
    private readonly getHistoryHandler: GetHistoryHandler,
    private readonly getStatsHandler: GetStatsHandler,
    private readonly resetGameHandler: ResetGameHandler,
  ) {}

  route(socket: Socket, buffer: Buffer, sessionId: string): void {
    let message: ClientMessage;

    try {
      message = decode(buffer);
    } catch (error) {
      this.sender.sendError(socket, ErrorCode.INVALID_MESSAGE, error.message);
      return;
    }

    try {
      this.validatePayload(message);

      switch (message.type) {
        case MessageType.PLAY_ROUND:
          this.playRoundHandler.handle(socket, sessionId, message);
          break;
        case MessageType.GET_HISTORY:
          this.getHistoryHandler.handle(socket, sessionId, message);
          break;
        case MessageType.GET_STATS:
          this.getStatsHandler.handle(socket, sessionId, message);
          break;
        case MessageType.RESET_GAME:
          this.resetGameHandler.handle(socket, sessionId, message);
          break;
        default:
          this.sender.sendError(
            socket,
            ErrorCode.INVALID_MESSAGE,
            `Unknown message type: ${(message as any).type}`,
          );
      }
    } catch (error) {
      if (error instanceof GameError) {
        this.sender.sendError(socket, error.code, error.message);
      } else {
        this.logger.error(`Unexpected error: ${error.message}`);
        this.sender.sendError(socket, ErrorCode.INTERNAL_ERROR, 'Internal error');
      }
    }
  }

  private validatePayload(message: ClientMessage): void {
    const validRiskLevels = new Set<number>([RiskLevel.LOW, RiskLevel.MEDIUM, RiskLevel.HIGH, RiskLevel.MAX]);

    switch (message.type) {
      case MessageType.PLAY_ROUND: {
        const { betAmount, riskLevel } = message as any;
        if (typeof betAmount !== 'number' || !Number.isFinite(betAmount) || betAmount <= 0) {
          throw new GameError('betAmount must be a positive finite number', ErrorCode.INVALID_BET_AMOUNT);
        }
        if (!validRiskLevels.has(riskLevel)) {
          throw new GameError('Invalid risk level', ErrorCode.INVALID_RISK_LEVEL);
        }
        break;
      }
      case MessageType.GET_HISTORY: {
        const { limit } = message as any;
        if (!Number.isInteger(limit) || limit <= 0) {
          throw new GameError('limit must be a positive integer', ErrorCode.INVALID_MESSAGE);
        }
        break;
      }
      case MessageType.RESET_GAME: {
        const { initialBalance } = message as any;
        if (typeof initialBalance !== 'number') {
          throw new GameError('initialBalance must be a number', ErrorCode.INVALID_MESSAGE);
        }
        break;
      }
      case MessageType.GET_STATS:
        break;
    }
  }
}
