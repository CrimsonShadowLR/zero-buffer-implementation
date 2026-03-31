import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  let appController: AppController;
  let appService: AppService;

  beforeEach(async () => {
    const mockAppService = {
      getActiveSessions: jest.fn().mockReturnValue(3),
    };

    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        { provide: AppService, useValue: mockAppService },
      ],
    }).compile();

    appController = app.get<AppController>(AppController);
    appService = app.get<AppService>(AppService);
  });

  describe('health', () => {
    it('should return status ok with active session count and timestamp', () => {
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
});
