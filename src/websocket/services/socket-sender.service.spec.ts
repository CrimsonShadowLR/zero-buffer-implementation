import { Test, TestingModule } from '@nestjs/testing';
import { SocketSenderService } from './socket-sender.service';
import { GameService } from '../../game/game.service';
import { codec } from '../../utils/binary-codec';
import { ErrorCode, MessageType } from '../../types/game.types';

jest.mock('../../utils/binary-codec', () => ({
  codec: {
    encode: jest.fn(),
  },
}));

const mockCodecEncode = codec.encode as jest.Mock;

describe('SocketSenderService', () => {
  let service: SocketSenderService;
  let gameService: GameService;

  const mockStats = {
    totalRounds: 10,
    wins: 6,
    losses: 4,
    totalWagered: 1000,
    totalPayout: 900,
    netPnL: -100,
    winRate: 0.6,
  };

  const mockState = {
    sessionId: 'sess-1',
    currentBalance: 500,
    totalRounds: 10,
    history: [],
    stats: mockStats,
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const mockGameService = {
      getState: jest.fn().mockReturnValue(mockState),
      getStats: jest.fn().mockReturnValue(mockStats),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SocketSenderService,
        { provide: GameService, useValue: mockGameService },
      ],
    }).compile();

    service = module.get<SocketSenderService>(SocketSenderService);
    gameService = module.get<GameService>(GameService);
  });

  describe('send', () => {
    it('should encode the message and emit binary event', () => {
      const fakeBuffer = Buffer.from([0xaa, 0xbb]);
      mockCodecEncode.mockReturnValue(fakeBuffer);

      const mockSocket = { emit: jest.fn() } as any;
      const message = {
        type: MessageType.STATE_UPDATE,
        balance: 500,
        roundCount: 10,
        stats: mockStats,
      } as const;

      service.send(mockSocket, message);

      expect(mockCodecEncode).toHaveBeenCalledWith(message);
      expect(mockSocket.emit).toHaveBeenCalledWith('binary', fakeBuffer);
    });
  });

  describe('sendError', () => {
    it('should send an error message with the correct structure', () => {
      const fakeBuffer = Buffer.from([0xff]);
      mockCodecEncode.mockReturnValue(fakeBuffer);

      const mockSocket = { emit: jest.fn() } as any;

      service.sendError(mockSocket, ErrorCode.INVALID_MESSAGE, 'bad message');

      expect(mockCodecEncode).toHaveBeenCalledWith({
        type: MessageType.ERROR,
        code: ErrorCode.INVALID_MESSAGE,
        message: 'bad message',
      });
      expect(mockSocket.emit).toHaveBeenCalledWith('binary', fakeBuffer);
    });
  });

  describe('sendStateUpdate', () => {
    it('should send a state update when state and stats exist', () => {
      const fakeBuffer = Buffer.from([0x01]);
      mockCodecEncode.mockReturnValue(fakeBuffer);

      const mockSocket = { emit: jest.fn() } as any;

      service.sendStateUpdate(mockSocket, 'sess-1');

      expect(gameService.getState).toHaveBeenCalledWith('sess-1');
      expect(gameService.getStats).toHaveBeenCalledWith('sess-1');
      expect(mockCodecEncode).toHaveBeenCalledWith({
        type: MessageType.STATE_UPDATE,
        balance: mockState.currentBalance,
        roundCount: mockState.totalRounds,
        stats: mockStats,
      });
      expect(mockSocket.emit).toHaveBeenCalledWith('binary', fakeBuffer);
    });

    it('should return early when state is null', () => {
      (gameService.getState as jest.Mock).mockReturnValueOnce(null);

      const mockSocket = { emit: jest.fn() } as any;

      service.sendStateUpdate(mockSocket, 'no-sess');

      expect(mockCodecEncode).not.toHaveBeenCalled();
      expect(mockSocket.emit).not.toHaveBeenCalled();
    });

    it('should return early when stats is null', () => {
      (gameService.getStats as jest.Mock).mockReturnValueOnce(null);

      const mockSocket = { emit: jest.fn() } as any;

      service.sendStateUpdate(mockSocket, 'sess-1');

      expect(mockCodecEncode).not.toHaveBeenCalled();
      expect(mockSocket.emit).not.toHaveBeenCalled();
    });
  });
});
