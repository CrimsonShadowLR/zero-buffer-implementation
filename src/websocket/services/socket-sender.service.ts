import { Injectable } from '@nestjs/common';
import { Socket } from 'socket.io';
import { GameService } from '../../game/game.service';
import { codec } from '../../utils/binary-codec';
import {
  ErrorCode,
  ErrorResponse,
  MessageType,
  ServerMessage,
  StateUpdateResponse,
} from '../../types/game.types';

@Injectable()
export class SocketSenderService {
  constructor(private readonly gameService: GameService) {}

  send(socket: Socket, message: ServerMessage): void {
    const buffer = codec.encode(message);
    socket.emit('binary', buffer);
  }

  sendError(socket: Socket, code: ErrorCode, message: string): void {
    const response: ErrorResponse = {
      type: MessageType.ERROR,
      code,
      message,
    };
    this.send(socket, response);
  }

  sendStateUpdate(socket: Socket, sessionId: string): void {
    const state = this.gameService.getState(sessionId);
    const stats = this.gameService.getStats(sessionId);
    if (!state || !stats) return;

    const response: StateUpdateResponse = {
      type: MessageType.STATE_UPDATE,
      balance: state.currentBalance,
      roundCount: state.totalRounds,
      stats,
    };
    this.send(socket, response);
  }
}
