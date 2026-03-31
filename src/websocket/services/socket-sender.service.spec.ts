import { Test, TestingModule } from '@nestjs/testing';
import { SocketSenderService } from './socket-sender.service';
import { ErrorCode, MessageType } from '../../types/game.types';

jest.mock('../../utils/binary-codec', () => ({
  encode: jest.fn(),
}));

import { encode } from '../../utils/binary-codec';
const mockEncode = encode as jest.Mock;

describe('SocketSenderService', () => {
  let service: SocketSenderService;

  const mockStats = {
    totalRounds: 10,
    wins: 6,
    losses: 4,
    totalWagered: 1000,
    totalPayout: 900,
    netPnL: -100,
    winRate: 0.6,
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [SocketSenderService],
    }).compile();

    service = module.get<SocketSenderService>(SocketSenderService);
  });

  describe('send', () => {
    it('should encode the message and emit a binary event', () => {
      const fakeBuffer = Buffer.from([0xaa, 0xbb]);
      mockEncode.mockReturnValue(fakeBuffer);

      const mockSocket = { emit: jest.fn() } as any;
      const message = {
        type: MessageType.STATE_UPDATE,
        balance: 500,
        roundCount: 10,
        stats: mockStats,
      } as const;

      service.send(mockSocket, message);

      expect(mockEncode).toHaveBeenCalledWith(message);
      expect(mockSocket.emit).toHaveBeenCalledWith('binary', fakeBuffer);
    });
  });

  describe('sendError', () => {
    it('should build an ERROR response and send it', () => {
      const fakeBuffer = Buffer.from([0xff]);
      mockEncode.mockReturnValue(fakeBuffer);

      const mockSocket = { emit: jest.fn() } as any;

      service.sendError(mockSocket, ErrorCode.INVALID_MESSAGE, 'bad message');

      expect(mockEncode).toHaveBeenCalledWith({
        type: MessageType.ERROR,
        code: ErrorCode.INVALID_MESSAGE,
        message: 'bad message',
      });
      expect(mockSocket.emit).toHaveBeenCalledWith('binary', fakeBuffer);
    });
  });
});
