import { Test, TestingModule } from '@nestjs/testing';
import { MessageRouterService } from './message-router.service';
import { SocketSenderService } from './socket-sender.service';
import { PlayRoundHandler } from '../handlers/play-round.handler';
import { GetHistoryHandler } from '../handlers/get-history.handler';
import { GetStatsHandler } from '../handlers/get-stats.handler';
import { ResetGameHandler } from '../handlers/reset-game.handler';
import { ErrorCode, MessageType } from '../../types/game.types';
import { GameError } from '../../game/game.service';
import { pack } from 'msgpackr';

describe('MessageRouterService', () => {
  let service: MessageRouterService;
  let sender: SocketSenderService;
  let playRoundHandler: PlayRoundHandler;
  let getHistoryHandler: GetHistoryHandler;
  let getStatsHandler: GetStatsHandler;
  let resetGameHandler: ResetGameHandler;

  const mockSocket = { id: 'sock-1', emit: jest.fn() } as any;
  const sessionId = 'sess-router';

  beforeEach(async () => {
    jest.clearAllMocks();

    const mockSender = {
      sendError: jest.fn(),
    };

    const mockPlayRoundHandler = { handle: jest.fn() };
    const mockGetHistoryHandler = { handle: jest.fn() };
    const mockGetStatsHandler = { handle: jest.fn() };
    const mockResetGameHandler = { handle: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MessageRouterService,
        { provide: SocketSenderService, useValue: mockSender },
        { provide: PlayRoundHandler, useValue: mockPlayRoundHandler },
        { provide: GetHistoryHandler, useValue: mockGetHistoryHandler },
        { provide: GetStatsHandler, useValue: mockGetStatsHandler },
        { provide: ResetGameHandler, useValue: mockResetGameHandler },
      ],
    }).compile();

    service = module.get<MessageRouterService>(MessageRouterService);
    sender = module.get<SocketSenderService>(SocketSenderService);
    playRoundHandler = module.get<PlayRoundHandler>(PlayRoundHandler);
    getHistoryHandler = module.get<GetHistoryHandler>(GetHistoryHandler);
    getStatsHandler = module.get<GetStatsHandler>(GetStatsHandler);
    resetGameHandler = module.get<ResetGameHandler>(ResetGameHandler);
  });

  function makeBuffer(message: object): Buffer {
    return Buffer.from(pack(message));
  }

  describe('route', () => {
    it('should route PLAY_ROUND to playRoundHandler', () => {
      const msg = { type: MessageType.PLAY_ROUND, betAmount: 100, riskLevel: 0 };
      service.route(mockSocket, makeBuffer(msg), sessionId);
      expect(playRoundHandler.handle).toHaveBeenCalledWith(mockSocket, sessionId, msg);
    });

    it('should route GET_HISTORY to getHistoryHandler', () => {
      const msg = { type: MessageType.GET_HISTORY, limit: 10 };
      service.route(mockSocket, makeBuffer(msg), sessionId);
      expect(getHistoryHandler.handle).toHaveBeenCalledWith(mockSocket, sessionId, msg);
    });

    it('should route GET_STATS to getStatsHandler', () => {
      const msg = { type: MessageType.GET_STATS };
      service.route(mockSocket, makeBuffer(msg), sessionId);
      expect(getStatsHandler.handle).toHaveBeenCalledWith(mockSocket, sessionId, msg);
    });

    it('should route RESET_GAME to resetGameHandler', () => {
      const msg = { type: MessageType.RESET_GAME, initialBalance: 1000 };
      service.route(mockSocket, makeBuffer(msg), sessionId);
      expect(resetGameHandler.handle).toHaveBeenCalledWith(mockSocket, sessionId, msg);
    });

    it('should send INVALID_MESSAGE error for unknown message type', () => {
      const msg = { type: 9999 };
      service.route(mockSocket, makeBuffer(msg), sessionId);
      expect(sender.sendError).toHaveBeenCalledWith(
        mockSocket,
        ErrorCode.INVALID_MESSAGE,
        expect.stringContaining('9999'),
      );
    });

    it('should send INVALID_MESSAGE error when buffer cannot be decoded', () => {
      // pack(null) produces a valid msgpack payload that decodes to null,
      // which fails the message structure check inside codec.decode
      const invalidBuffer = Buffer.from(pack(null));
      service.route(mockSocket, invalidBuffer, sessionId);
      expect(sender.sendError).toHaveBeenCalledWith(
        mockSocket,
        ErrorCode.INVALID_MESSAGE,
        expect.any(String),
      );
    });

    it('should send GameError code when handler throws a GameError', () => {
      (playRoundHandler.handle as jest.Mock).mockImplementation(() => {
        throw new GameError('Insufficient balance', ErrorCode.INSUFFICIENT_BALANCE);
      });

      const msg = { type: MessageType.PLAY_ROUND, betAmount: 100, riskLevel: 0 };
      service.route(mockSocket, makeBuffer(msg), sessionId);

      expect(sender.sendError).toHaveBeenCalledWith(
        mockSocket,
        ErrorCode.INSUFFICIENT_BALANCE,
        'Insufficient balance',
      );
    });

    it('should send INTERNAL_ERROR when handler throws an unexpected error', () => {
      (getStatsHandler.handle as jest.Mock).mockImplementation(() => {
        throw new Error('something broke');
      });

      const msg = { type: MessageType.GET_STATS };
      service.route(mockSocket, makeBuffer(msg), sessionId);

      expect(sender.sendError).toHaveBeenCalledWith(
        mockSocket,
        ErrorCode.INTERNAL_ERROR,
        'Internal error',
      );
    });
  });
});
