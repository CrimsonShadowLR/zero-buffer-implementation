import { Test, TestingModule } from '@nestjs/testing';
import { ResetGameHandler } from './reset-game.handler';
import { GameService, GameError } from '../../game/game.service';
import { SocketSenderService } from '../services/socket-sender.service';
import { ErrorCode, MessageType } from '../../types/game.types';

const mockStats = {
  totalRounds: 0,
  wins: 0,
  losses: 0,
  totalWagered: 0,
  totalPayout: 0,
  netPnL: 0,
  winRate: 0,
};

const mockState = {
  sessionId: 'sess-reset',
  currentBalance: 1000,
  totalRounds: 0,
  history: [],
  stats: mockStats,
};

describe('ResetGameHandler', () => {
  let handler: ResetGameHandler;
  let gameService: GameService;
  let sender: SocketSenderService;

  beforeEach(async () => {
    const mockGameService = {
      resetSession: jest.fn().mockReturnValue(mockState),
      getStats: jest.fn().mockReturnValue(mockStats),
    };

    const mockSender = {
      send: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ResetGameHandler,
        { provide: GameService, useValue: mockGameService },
        { provide: SocketSenderService, useValue: mockSender },
      ],
    }).compile();

    handler = module.get<ResetGameHandler>(ResetGameHandler);
    gameService = module.get<GameService>(GameService);
    sender = module.get<SocketSenderService>(SocketSenderService);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  describe('handle', () => {
    it('should reset session and send STATE_UPDATE response for valid initial balance', () => {
      const mockSocket = { send: jest.fn() } as any;
      const sessionId = 'sess-reset';
      const message = { type: MessageType.RESET_GAME as const, initialBalance: 1000 };

      handler.handle(mockSocket, sessionId, message);

      expect(gameService.resetSession).toHaveBeenCalledWith(sessionId, 1000);
      expect(gameService.getStats).toHaveBeenCalledWith(sessionId);
      expect(sender.send).toHaveBeenCalledWith(
        mockSocket,
        expect.objectContaining({ type: MessageType.STATE_UPDATE, balance: 1000 }),
      );
    });

    it('should throw GameError for initialBalance of 0', () => {
      const mockSocket = { send: jest.fn() } as any;
      const message = { type: MessageType.RESET_GAME as const, initialBalance: 0 };

      expect(() => handler.handle(mockSocket, 'sess-reset', message)).toThrow(GameError);

      try {
        handler.handle(mockSocket, 'sess-reset', message);
      } catch (err) {
        expect(err).toBeInstanceOf(GameError);
        expect((err as GameError).code).toBe(ErrorCode.INVALID_MESSAGE);
        expect((err as GameError).message).toMatch(/Invalid initial balance/i);
      }
    });

    it('should throw GameError for negative initialBalance', () => {
      const mockSocket = { send: jest.fn() } as any;
      const message = { type: MessageType.RESET_GAME as const, initialBalance: -500 };

      expect(() => handler.handle(mockSocket, 'sess-reset', message)).toThrow(GameError);
    });

    it('should throw GameError for non-integer initialBalance (float)', () => {
      const mockSocket = { send: jest.fn() } as any;
      const message = { type: MessageType.RESET_GAME as const, initialBalance: 100.5 };

      expect(() => handler.handle(mockSocket, 'sess-reset', message)).toThrow(GameError);
    });

    it('should throw GameError for initialBalance exceeding MAX_BALANCE', () => {
      const mockSocket = { send: jest.fn() } as any;
      const message = { type: MessageType.RESET_GAME as const, initialBalance: 1_000_000_001 };

      expect(() => handler.handle(mockSocket, 'sess-reset', message)).toThrow(GameError);
    });

    it('should accept initialBalance equal to MAX_BALANCE', () => {
      const mockSocket = { send: jest.fn() } as any;
      const message = { type: MessageType.RESET_GAME as const, initialBalance: 1_000_000_000 };

      expect(() => handler.handle(mockSocket, 'sess-reset', message)).not.toThrow();
      expect(gameService.resetSession).toHaveBeenCalledWith('sess-reset', 1_000_000_000);
    });

    it('should accept initialBalance of 1 (minimum valid)', () => {
      const mockSocket = { send: jest.fn() } as any;
      const message = { type: MessageType.RESET_GAME as const, initialBalance: 1 };

      expect(() => handler.handle(mockSocket, 'sess-reset', message)).not.toThrow();
      expect(gameService.resetSession).toHaveBeenCalledWith('sess-reset', 1);
    });
  });
});
