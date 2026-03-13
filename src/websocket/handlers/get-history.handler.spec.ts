import { Test, TestingModule } from '@nestjs/testing';
import { GetHistoryHandler } from './get-history.handler';
import { GameService } from '../../game/game.service';
import { SocketSenderService } from '../services/socket-sender.service';
import { MessageType, RiskLevel } from '../../types/game.types';

describe('GetHistoryHandler', () => {
  let handler: GetHistoryHandler;
  let gameService: GameService;
  let sender: SocketSenderService;

  const mockRounds = [
    {
      roundId: 1,
      timestamp: 1000,
      riskLevel: RiskLevel.LOW,
      betAmount: 100,
      isWin: true,
      multiplier: 1.5,
      payout: 150,
      balanceAfter: 1050,
    },
  ];

  beforeEach(async () => {
    const mockGameService = {
      getHistory: jest.fn().mockReturnValue(mockRounds),
    };

    const mockSender = {
      send: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetHistoryHandler,
        { provide: GameService, useValue: mockGameService },
        { provide: SocketSenderService, useValue: mockSender },
      ],
    }).compile();

    handler = module.get<GetHistoryHandler>(GetHistoryHandler);
    gameService = module.get<GameService>(GameService);
    sender = module.get<SocketSenderService>(SocketSenderService);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  describe('handle', () => {
    it('should fetch history and send a HistoryResponse', () => {
      const mockSocket = { emit: jest.fn() } as any;
      const sessionId = 'sess-history';
      const message = { type: MessageType.GET_HISTORY as const, limit: 5 };

      handler.handle(mockSocket, sessionId, message);

      expect(gameService.getHistory).toHaveBeenCalledWith(sessionId, 5);
      expect(sender.send).toHaveBeenCalledWith(mockSocket, {
        type: MessageType.HISTORY_RESPONSE,
        rounds: mockRounds,
      });
    });
  });
});
