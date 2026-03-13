import { MessageType } from '../types/game.types';

// Mock msgpackr before importing the module under test
jest.mock('msgpackr', () => ({
  pack: jest.fn(),
  unpack: jest.fn(),
}));

import { pack, unpack } from 'msgpackr';

// Import after mock is in place
import { codec } from './binary-codec';

const mockPack = pack as jest.Mock;
const mockUnpack = unpack as jest.Mock;

describe('BinaryCodec', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('encode', () => {
    it('should encode a ServerMessage into a Buffer', () => {
      const fakeBytes = Buffer.from([0x01, 0x02, 0x03]);
      mockPack.mockReturnValue(fakeBytes);

      const message = {
        type: MessageType.STATE_UPDATE,
        balance: 1000,
        roundCount: 0,
        stats: {
          totalRounds: 0,
          wins: 0,
          losses: 0,
          totalWagered: 0,
          totalPayout: 0,
          netPnL: 0,
          winRate: 0,
        },
      } as const;

      const result = codec.encode(message);

      expect(result).toBeInstanceOf(Buffer);
      expect(mockPack).toHaveBeenCalledWith(message);
    });

    it('should throw an error when pack fails', () => {
      mockPack.mockImplementation(() => {
        throw new Error('pack failure');
      });

      const message = {
        type: MessageType.STATE_UPDATE,
        balance: 1000,
        roundCount: 0,
        stats: {
          totalRounds: 0,
          wins: 0,
          losses: 0,
          totalWagered: 0,
          totalPayout: 0,
          netPnL: 0,
          winRate: 0,
        },
      } as const;

      expect(() => codec.encode(message)).toThrow('Failed to encode message: pack failure');
    });
  });

  describe('decode', () => {
    it('should decode a Buffer into a ClientMessage', () => {
      const validMessage = { type: MessageType.PLAY_ROUND, betAmount: 100, riskLevel: 0 };
      mockUnpack.mockReturnValue(validMessage);

      const buffer = Buffer.from([0x01]);
      const result = codec.decode(buffer);

      expect(result).toEqual(validMessage);
      expect(mockUnpack).toHaveBeenCalledWith(buffer);
    });

    it('should decode a Uint8Array into a ClientMessage', () => {
      const validMessage = { type: MessageType.GET_HISTORY, limit: 10 };
      mockUnpack.mockReturnValue(validMessage);

      const buffer = new Uint8Array([0x01]);
      const result = codec.decode(buffer);

      expect(result).toEqual(validMessage);
    });

    it('should throw when unpacked value is null', () => {
      mockUnpack.mockReturnValue(null);

      expect(() => codec.decode(Buffer.from([0x01]))).toThrow(
        'Failed to decode message: Invalid message structure',
      );
    });

    it('should throw when unpacked value is not an object', () => {
      mockUnpack.mockReturnValue(42);

      expect(() => codec.decode(Buffer.from([0x01]))).toThrow(
        'Failed to decode message: Invalid message structure',
      );
    });

    it('should throw when unpacked object has no numeric type field', () => {
      mockUnpack.mockReturnValue({ type: 'not-a-number' });

      expect(() => codec.decode(Buffer.from([0x01]))).toThrow(
        'Failed to decode message: Invalid message structure',
      );
    });

    it('should throw when unpack itself throws', () => {
      mockUnpack.mockImplementation(() => {
        throw new Error('unpack failure');
      });

      expect(() => codec.decode(Buffer.from([0x01]))).toThrow(
        'Failed to decode message: unpack failure',
      );
    });
  });
});
