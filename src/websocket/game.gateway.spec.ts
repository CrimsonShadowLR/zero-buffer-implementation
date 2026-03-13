import { Test, TestingModule } from '@nestjs/testing';
import { GameGateway } from './game.gateway';
import { GameService } from '../game/game.service';
import { MessageRouterService } from './services/message-router.service';
import { SocketSenderService } from './services/socket-sender.service';

describe('GameGateway', () => {
  let gateway: GameGateway;
  let gameService: GameService;
  let router: MessageRouterService;
  let sender: SocketSenderService;

  beforeEach(async () => {
    const mockGameService = {
      initializeSession: jest.fn(),
      endSession: jest.fn(),
    };

    const mockRouter = {
      route: jest.fn(),
    };

    const mockSender = {
      sendStateUpdate: jest.fn(),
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
    sender = module.get<SocketSenderService>(SocketSenderService);
  });

  it('should be defined', () => {
    expect(gateway).toBeDefined();
  });

  describe('afterInit', () => {
    it('should log initialization and register connection listener', () => {
      const connectionCallbacks: Record<string, ((...args: unknown[]) => void)[]> = {};

      const mockServer = {
        on: jest.fn((event: string, cb: (...args: unknown[]) => void) => {
          if (!connectionCallbacks[event]) {
            connectionCallbacks[event] = [];
          }
          connectionCallbacks[event].push(cb);
        }),
      };

      gateway.afterInit(mockServer as any);

      expect(mockServer.on).toHaveBeenCalledWith('connection', expect.any(Function));
    });

    it('should route binary message packets through the router', () => {
      const packetCallbacks: Record<string, ((...args: unknown[]) => void)[]> = {};

      const mockConn = {
        on: jest.fn((event: string, cb: (...args: unknown[]) => void) => {
          if (!packetCallbacks[event]) {
            packetCallbacks[event] = [];
          }
          packetCallbacks[event].push(cb);
        }),
      };

      const mockSocket = {
        id: 'socket-123',
        conn: mockConn,
      };

      let connectionCallback: ((socket: typeof mockSocket) => void) | null = null;

      const mockServer = {
        on: jest.fn((event: string, cb: (socket: typeof mockSocket) => void) => {
          if (event === 'connection') {
            connectionCallback = cb;
          }
        }),
      };

      gateway.afterInit(mockServer as any);

      // Trigger connection
      expect(connectionCallback).not.toBeNull();
      connectionCallback!(mockSocket);

      // Verify packet listener was registered
      expect(mockConn.on).toHaveBeenCalledWith('packet', expect.any(Function));

      const packetCallback = packetCallbacks['packet'][0];

      // Test the true branch: packet.type === 'message' && data instanceof Buffer
      const binaryPacket = { type: 'message', data: Buffer.from([0x01]) };
      packetCallback(binaryPacket);
      expect(router.route).toHaveBeenCalledWith(mockSocket, binaryPacket.data, 'socket-123');
    });

    it('should not route when packet type is not "message"', () => {
      const packetCallbacks: Record<string, ((...args: unknown[]) => void)[]> = {};

      const mockConn = {
        on: jest.fn((event: string, cb: (...args: unknown[]) => void) => {
          if (!packetCallbacks[event]) {
            packetCallbacks[event] = [];
          }
          packetCallbacks[event].push(cb);
        }),
      };

      const mockSocket = {
        id: 'socket-456',
        conn: mockConn,
      };

      let connectionCallback: ((socket: typeof mockSocket) => void) | null = null;

      const mockServer = {
        on: jest.fn((event: string, cb: (socket: typeof mockSocket) => void) => {
          if (event === 'connection') {
            connectionCallback = cb;
          }
        }),
      };

      gateway.afterInit(mockServer as any);
      connectionCallback!(mockSocket);

      const packetCallback = packetCallbacks['packet'][0];

      // packet.type is not 'message'
      packetCallback({ type: 'ping', data: Buffer.from([0x01]) });
      expect(router.route).not.toHaveBeenCalled();
    });

    it('should not route when packet data is not a Buffer', () => {
      const packetCallbacks: Record<string, ((...args: unknown[]) => void)[]> = {};

      const mockConn = {
        on: jest.fn((event: string, cb: (...args: unknown[]) => void) => {
          if (!packetCallbacks[event]) {
            packetCallbacks[event] = [];
          }
          packetCallbacks[event].push(cb);
        }),
      };

      const mockSocket = {
        id: 'socket-789',
        conn: mockConn,
      };

      let connectionCallback: ((socket: typeof mockSocket) => void) | null = null;

      const mockServer = {
        on: jest.fn((event: string, cb: (socket: typeof mockSocket) => void) => {
          if (event === 'connection') {
            connectionCallback = cb;
          }
        }),
      };

      gateway.afterInit(mockServer as any);
      connectionCallback!(mockSocket);

      const packetCallback = packetCallbacks['packet'][0];

      // data is a string, not a Buffer
      packetCallback({ type: 'message', data: 'string-data' });
      expect(router.route).not.toHaveBeenCalled();
    });
  });

  describe('handleConnection', () => {
    it('should initialize session and send state update', () => {
      const mockClient = { id: 'client-abc' } as any;

      gateway.handleConnection(mockClient);

      expect(gameService.initializeSession).toHaveBeenCalledWith('client-abc', 1000);
      expect(sender.sendStateUpdate).toHaveBeenCalledWith(mockClient, 'client-abc');
    });
  });

  describe('handleDisconnect', () => {
    it('should end session on disconnect', () => {
      const mockClient = { id: 'client-xyz' } as any;

      gateway.handleDisconnect(mockClient);

      expect(gameService.endSession).toHaveBeenCalledWith('client-xyz');
    });
  });
});
