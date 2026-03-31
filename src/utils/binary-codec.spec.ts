import { encode, decode } from './binary-codec';
import { MessageType, RiskLevel } from '../types/game.types';

describe('binary-codec', () => {
  describe('round-trip', () => {
    it('should encode and decode a PLAY_ROUND message', () => {
      const original = { type: MessageType.PLAY_ROUND, betAmount: 100, riskLevel: RiskLevel.HIGH };
      const decoded = decode(encode(original));
      expect(decoded).toEqual(original);
    });

    it('should encode and decode a GET_HISTORY message', () => {
      const original = { type: MessageType.GET_HISTORY, limit: 20 };
      const decoded = decode(encode(original));
      expect(decoded).toEqual(original);
    });

    it('should encode and decode a GET_STATS message', () => {
      const original = { type: MessageType.GET_STATS };
      const decoded = decode(encode(original));
      expect(decoded).toEqual(original);
    });

    it('should encode and decode a RESET_GAME message', () => {
      const original = { type: MessageType.RESET_GAME, initialBalance: 5000 };
      const decoded = decode(encode(original));
      expect(decoded).toEqual(original);
    });

    it('should preserve numeric precision across encode/decode', () => {
      const original = { type: MessageType.PLAY_ROUND, betAmount: 0.01, riskLevel: RiskLevel.LOW };
      const decoded = decode(encode(original)) as typeof original;
      expect(decoded.betAmount).toBeCloseTo(0.01);
    });
  });

  describe('encode', () => {
    it('should return a Buffer', () => {
      const result = encode({ type: MessageType.GET_STATS });
      expect(result).toBeInstanceOf(Buffer);
    });
  });

  describe('decode', () => {
    it('should accept a Uint8Array', () => {
      const buf = encode({ type: MessageType.GET_STATS });
      const decoded = decode(new Uint8Array(buf));
      expect(decoded.type).toBe(MessageType.GET_STATS);
    });

    it('should throw on a malformed buffer', () => {
      const garbage = Buffer.from([0xff, 0xfe, 0x00, 0x01]);
      expect(() => decode(garbage)).toThrow('Failed to decode message');
    });

    it('should throw when decoded value has no numeric type field', () => {
      // Encode a plain object with a string type to simulate invalid input
      const { pack } = require('msgpackr');
      const buf = Buffer.from(pack({ type: 'bad' }));
      expect(() => decode(buf)).toThrow('Failed to decode message: Invalid message structure');
    });

    it('should throw when decoded value is not an object', () => {
      const { pack } = require('msgpackr');
      const buf = Buffer.from(pack(42));
      expect(() => decode(buf)).toThrow('Failed to decode message: Invalid message structure');
    });
  });
});
