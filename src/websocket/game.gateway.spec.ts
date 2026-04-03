import { Test, TestingModule } from '@nestjs/testing';
import { GameGateway } from './game.gateway';
import { GameService } from '../game/game.service';
import { MessageRouterService } from './services/message-router.service';
import { SocketSenderService } from './services/socket-sender.service';

describe('GameGateway', () => {
  let gateway: GameGateway;
  let gameService: GameService;
  let router: MessageRouterService;

  beforeEach(async () => {
    const mockGameService = {
      initializeSession: jest.fn(),
      endSession: jest.fn(),
    };

    const mockRouter = {
      route: jest.fn(),
    };

    const mockSender = {
      send: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GameGateway,
        { provide: GameService, useValue: mockGameService },
        { provide: MessageRouterService, useValue: mockRouter },
        { provide: SocketSenderService, useValue: mockSender },
      ],
    }).compile();

    gateway = module.get<GameGateway>(GameGateway);
    gameService = module.get<GameService>(GameService);
    router = module.get<MessageRouterService>(MessageRouterService);
  });

  it('should be defined', () => {
    expect(gateway).toBeDefined();
  });

  describe('handleConnection', () => {
    it('should initialize a session and attach a message listener', () => {
      const mockClient = { on: jest.fn() } as any;

      gateway.handleConnection(mockClient);

      const sessionId = (gameService.initializeSession as jest.Mock).mock.calls[0][0];
      expect(typeof sessionId).toBe('string');
      expect(sessionId.length).toBeGreaterThan(0);
      expect(gameService.initializeSession).toHaveBeenCalledWith(sessionId, 0);
      expect(mockClient.on).toHaveBeenCalledWith('message', expect.any(Function));
    });

    it('should route incoming binary frames through the router', () => {
      const mockClient = { on: jest.fn() } as any;

      gateway.handleConnection(mockClient);

      const sessionId = (gameService.initializeSession as jest.Mock).mock.calls[0][0];
      const messageCallback = (mockClient.on as jest.Mock).mock.calls[0][1];

      const testBuffer = Buffer.from([0x01, 0x02]);
      messageCallback(testBuffer);

      expect(router.route).toHaveBeenCalledWith(mockClient, testBuffer, sessionId);
    });

    it('should generate a unique session ID per connection', () => {
      const clientA = { on: jest.fn() } as any;
      const clientB = { on: jest.fn() } as any;

      gateway.handleConnection(clientA);
      gateway.handleConnection(clientB);

      const calls = (gameService.initializeSession as jest.Mock).mock.calls;
      expect(calls[0][0]).not.toBe(calls[1][0]);
    });
  });

  describe('handleDisconnect', () => {
    it('should end the session for a previously connected client', () => {
      const mockClient = { on: jest.fn() } as any;

      gateway.handleConnection(mockClient);
      const sessionId = (gameService.initializeSession as jest.Mock).mock.calls[0][0];

      gateway.handleDisconnect(mockClient);

      expect(gameService.endSession).toHaveBeenCalledWith(sessionId);
    });

    it('should not call endSession for an unknown client', () => {
      const unknownClient = { on: jest.fn() } as any;

      gateway.handleDisconnect(unknownClient);

      expect(gameService.endSession).not.toHaveBeenCalled();
    });
  });
});
