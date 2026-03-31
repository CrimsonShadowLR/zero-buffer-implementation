import { pack, unpack } from 'msgpackr';
import { ClientMessage, ServerMessage } from '../types/game.types';

export function encode(message: ServerMessage): Buffer {
  try {
    return pack(message);
  } catch (error) {
    throw new Error(`Failed to encode message: ${error.message}`);
  }
}

export function decode(buffer: Buffer | Uint8Array): ClientMessage {
  try {
    const message = unpack(buffer) as ClientMessage;
    if (!message || typeof message !== 'object' || typeof message.type !== 'number') {
      throw new Error('Invalid message structure');
    }
    return message;
  } catch (error) {
    throw new Error(`Failed to decode message: ${error.message}`);
  }
}
