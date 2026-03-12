import { pack, unpack } from 'msgpackr';
import { ClientMessage, ServerMessage } from '../types/game.types';

class BinaryCodec {
  encode(message: ServerMessage): Buffer {
    try {
      return Buffer.from(pack(message));
    } catch (error) {
      throw new Error(`Failed to encode message: ${error.message}`);
    }
  }

  decode(buffer: Buffer | Uint8Array): ClientMessage {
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
}

export const codec = new BinaryCodec();
