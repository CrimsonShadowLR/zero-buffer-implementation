import { Injectable } from '@nestjs/common';
import { Socket } from 'socket.io';
import { encode } from '../../utils/binary-codec';
import {
  ErrorCode,
  ErrorResponse,
  MessageType,
  ServerMessage,
} from '../../types/game.types';

@Injectable()
export class SocketSenderService {
  send(socket: Socket, message: ServerMessage): void {
    const buffer = encode(message);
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
}
