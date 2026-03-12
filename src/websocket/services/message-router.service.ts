import { Injectable, Logger } from '@nestjs/common';
import { Socket } from 'socket.io';
import { GameError } from '../../game/game.service';
import { codec } from '../../utils/binary-codec';
import { ErrorCode, MessageType } from '../../types/game.types';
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
    let message: ReturnType<typeof codec.decode>;

    try {
      message = codec.decode(buffer);
    } catch (error) {
      this.sender.sendError(socket, ErrorCode.INVALID_MESSAGE, error.message);
      return;
    }

    try {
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
}
