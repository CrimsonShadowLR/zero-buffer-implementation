import { Injectable } from '@nestjs/common';
import { WebSocket } from 'ws';
import { encode } from '../../utils/binary-codec';
import {
  ErrorCode,
  ErrorResponse,
  MessageType,
  ServerMessage,
} from '../../types/game.types';

@Injectable()
export class SocketSenderService {
  send(socket: WebSocket, message: ServerMessage): void {
    if (socket.readyState !== WebSocket.OPEN) return;
    const buffer = encode(message);
    socket.send(buffer);
  }

  sendError(socket: WebSocket, code: ErrorCode, message: string): void {
    const response: ErrorResponse = {
      type: MessageType.ERROR,
      code,
      message,
    };
    this.send(socket, response);
  }
}
