import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { GameService } from './game/game.service';

describe('AppController', () => {
  let appController: AppController;
  let appService: AppService;
  let gameService: GameService;

  beforeEach(async () => {
    const mockAppService = {
      getHello: jest.fn().mockReturnValue('Hello World!'),
      getActiveSessions: jest.fn().mockReturnValue(3),
    };

    const mockGameService = {
      getStats: jest.fn().mockReturnValue({
        totalRounds: 5,
        wins: 3,
        losses: 2,
        totalWagered: 500,
        totalPayout: 450,
        netPnL: -50,
        winRate: 0.6,
      }),
    };

    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        { provide: AppService, useValue: mockAppService },
        { provide: GameService, useValue: mockGameService },
      ],
    }).compile();

    appController = app.get<AppController>(AppController);
    appService = app.get<AppService>(AppService);
    gameService = app.get<GameService>(GameService);
  });

  describe('getHello', () => {
    it('should return "Hello World!"', () => {
      expect(appController.getHello()).toBe('Hello World!');
    });
  });

  describe('health', () => {
    it('should return health status with active sessions and timestamp', () => {
      const before = Date.now();
      const result = appController.health();
      const after = Date.now();

      expect(result.status).toBe('ok');
      expect(result.activeSessions).toBe(3);
      expect(result.timestamp).toBeGreaterThanOrEqual(before);
      expect(result.timestamp).toBeLessThanOrEqual(after);
      expect(appService.getActiveSessions).toHaveBeenCalledTimes(1);
    });
  });

  describe('getGameStats', () => {
    it('should return game stats for a given sessionId', () => {
      const sessionId = 'test-session-abc';
      const result = appController.getGameStats(sessionId);

      expect(result).toBeDefined();
      expect(result!.totalRounds).toBe(5);
      expect(gameService.getStats).toHaveBeenCalledWith(sessionId);
    });

    it('should return null when session does not exist', () => {
      (gameService.getStats as jest.Mock).mockReturnValueOnce(null);
      const result = appController.getGameStats('non-existent');
      expect(result).toBeNull();
    });
  });
});
