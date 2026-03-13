import { Test, TestingModule } from '@nestjs/testing';
import { GetStatsHandler } from './get-stats.handler';
import { GameService } from '../../game/game.service';
import { GameError } from '../../game/game.service';
import { SocketSenderService } from '../services/socket-sender.service';
import { ErrorCode, MessageType } from '../../types/game.types';

describe('GetStatsHandler', () => {
  let handler: GetStatsHandler;
  let gameService: GameService;
  let sender: SocketSenderService;

  const mockStats = {
    totalRounds: 5,
    wins: 3,
    losses: 2,
    totalWagered: 500,
    totalPayout: 450,
    netPnL: -50,
    winRate: 0.6,
  };

  beforeEach(async () => {
    const mockGameService = {
      getStats: jest.fn().mockReturnValue(mockStats),
    };

    const mockSender = {
      send: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetStatsHandler,
        { provide: GameService, useValue: mockGameService },
        { provide: SocketSenderService, useValue: mockSender },
      ],
    }).compile();

    handler = module.get<GetStatsHandler>(GetStatsHandler);
    gameService = module.get<GameService>(GameService);
    sender = module.get<SocketSenderService>(SocketSenderService);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  describe('handle', () => {
    it('should fetch stats and send a StatsResponse', () => {
      const mockSocket = { emit: jest.fn() } as any;
      const sessionId = 'sess-stats';
      const message = { type: MessageType.GET_STATS as const };

      handler.handle(mockSocket, sessionId, message);

      expect(gameService.getStats).toHaveBeenCalledWith(sessionId);
      expect(sender.send).toHaveBeenCalledWith(mockSocket, {
        type: MessageType.STATS_RESPONSE,
        stats: mockStats,
      });
    });

    it('should throw GameError when stats is null', () => {
      (gameService.getStats as jest.Mock).mockReturnValueOnce(null);

      const mockSocket = { emit: jest.fn() } as any;
      const message = { type: MessageType.GET_STATS as const };

      expect(() => handler.handle(mockSocket, 'sess-stats', message)).toThrow(GameError);

      try {
        handler.handle(mockSocket, 'sess-stats', message);
      } catch (err) {
        expect(err).toBeInstanceOf(GameError);
        expect((err as GameError).code).toBe(ErrorCode.INTERNAL_ERROR);
        expect((err as GameError).message).toMatch(/Failed to get stats/i);
      }
    });
  });
});
