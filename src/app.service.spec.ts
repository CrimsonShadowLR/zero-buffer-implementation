import { Test, TestingModule } from '@nestjs/testing';
import { AppService } from './app.service';
import { GameStateManager } from './shared-memory/game-state.manager';

describe('AppService', () => {
  let service: AppService;
  let stateManager: GameStateManager;

  beforeEach(async () => {
    const mockStateManager = {
      getActiveSessions: jest.fn().mockReturnValue(7),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AppService,
        { provide: GameStateManager, useValue: mockStateManager },
      ],
    }).compile();

    service = module.get<AppService>(AppService);
    stateManager = module.get<GameStateManager>(GameStateManager);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getHello', () => {
    it('should return "Hello World!"', () => {
      expect(service.getHello()).toBe('Hello World!');
    });
  });

  describe('getActiveSessions', () => {
    it('should delegate to stateManager.getActiveSessions()', () => {
      const result = service.getActiveSessions();
      expect(result).toBe(7);
      expect(stateManager.getActiveSessions).toHaveBeenCalledTimes(1);
    });
  });
});
