import { Test, TestingModule } from '@nestjs/testing';
import { PlayRoundHandler } from './play-round.handler';
import { GameService, GameError } from '../../game/game.service';
import { SocketSenderService } from '../services/socket-sender.service';
import { ErrorCode, MessageType, RiskLevel } from '../../types/game.types';

describe('PlayRoundHandler', () => {
  let handler: PlayRoundHandler;
  let gameService: GameService;
  let sender: SocketSenderService;

  const mockStats = {
    totalRounds: 1,
    wins: 1,
    losses: 0,
    totalWagered: 100,
    totalPayout: 150,
    netPnL: 50,
    winRate: 1.0,
  };

  const mockRound = {
    roundId: 1,
    timestamp: 12345,
    riskLevel: RiskLevel.LOW,
    betAmount: 100,
    isWin: true,
    multiplier: 1.5,
    payout: 150,
    balanceAfter: 1050,
  };

  beforeEach(async () => {
    const mockGameService = {
      playRound: jest.fn().mockReturnValue(mockRound),
      getStats: jest.fn().mockReturnValue(mockStats),
    };

    const mockSender = {
      send: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlayRoundHandler,
        { provide: GameService, useValue: mockGameService },
        { provide: SocketSenderService, useValue: mockSender },
      ],
    }).compile();

    handler = module.get<PlayRoundHandler>(PlayRoundHandler);
    gameService = module.get<GameService>(GameService);
    sender = module.get<SocketSenderService>(SocketSenderService);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  describe('handle', () => {
    it('should play a round and send a RoundResultResponse', () => {
      const mockSocket = { send: jest.fn() } as any;
      const sessionId = 'sess-play';
      const message = {
        type: MessageType.PLAY_ROUND as const,
        betAmount: 100,
        riskLevel: RiskLevel.LOW,
      };

      handler.handle(mockSocket, sessionId, message);

      expect(gameService.playRound).toHaveBeenCalledWith(sessionId, 100, RiskLevel.LOW);
      expect(gameService.getStats).toHaveBeenCalledWith(sessionId);
      expect(sender.send).toHaveBeenCalledWith(mockSocket, {
        type: MessageType.ROUND_RESULT,
        roundId: mockRound.roundId,
        timestamp: mockRound.timestamp,
        isWin: mockRound.isWin,
        multiplier: mockRound.multiplier,
        payout: mockRound.payout,
        balanceAfter: mockRound.balanceAfter,
        stats: mockStats,
      });
    });

    it('should throw GameError when stats is null after playing round', () => {
      (gameService.getStats as jest.Mock).mockReturnValueOnce(null);

      const mockSocket = { send: jest.fn() } as any;
      const message = {
        type: MessageType.PLAY_ROUND as const,
        betAmount: 100,
        riskLevel: RiskLevel.LOW,
      };

      expect(() => handler.handle(mockSocket, 'sess-play', message)).toThrow(GameError);

      try {
        handler.handle(mockSocket, 'sess-play', message);
      } catch (err) {
        expect(err).toBeInstanceOf(GameError);
        expect((err as GameError).code).toBe(ErrorCode.INTERNAL_ERROR);
        expect((err as GameError).message).toMatch(/Failed to get stats/i);
      }
    });
  });
});
