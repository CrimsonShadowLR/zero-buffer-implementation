import { Test, TestingModule } from '@nestjs/testing';
import { GameService } from './game.service';
import { GameEngineService } from './game-engine.service';
import { GameStateManager } from '../shared-memory/game-state.manager';
import { RiskLevel, ErrorCode } from '../types/game.types';
import { GameError } from './game.service';


describe('GameService', () => {
  let service: GameService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [GameService, GameEngineService, GameStateManager],
    }).compile();

    service = module.get<GameService>(GameService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('initializeSession', () => {
    it('should create a new game session', () => {
      const sessionId = 'test-session-1';
      const initialBalance = 1000;

      const state = service.initializeSession(sessionId, initialBalance);

      expect(state).toBeDefined();
      expect(state.sessionId).toBe(sessionId);
      expect(state.currentBalance).toBe(initialBalance);
      expect(state.totalRounds).toBe(0);
      expect(service.getHistory(sessionId, 10)).toEqual([]);
    });
  });

  describe('playRound', () => {
    it('should execute a game round successfully', () => {
      const sessionId = 'test-session-2';
      service.initializeSession(sessionId, 1000);

      const round = service.playRound(sessionId, 100, RiskLevel.LOW);

      expect(round).toBeDefined();
      expect(round.roundId).toBe(1);
      expect(round.betAmount).toBe(100);
      expect(round.riskLevel).toBe(RiskLevel.LOW);
    });

    it('should update balance after round', () => {
      const sessionId = 'test-session-3';
      service.initializeSession(sessionId, 1000);

      const round = service.playRound(sessionId, 100, RiskLevel.LOW);
      const state = service.getState(sessionId);
      expect(state).not.toBeNull();
      expect(state!.currentBalance).toBe(round.balanceAfter);
    });

    it('should throw error for non-existent session', () => {
      expect(() => {
        service.playRound('non-existent', 100, RiskLevel.LOW);
      }).toThrow();
    });

    it('should throw GameError with INVALID_BET_AMOUNT when betAmount is zero', () => {
      const sessionId = 'test-session-bet-zero';
      service.initializeSession(sessionId, 1000);

      expect(() => {
        service.playRound(sessionId, 0, RiskLevel.LOW);
      }).toThrow(GameError);

      try {
        service.playRound(sessionId, 0, RiskLevel.LOW);
      } catch (err) {
        expect(err).toBeInstanceOf(GameError);
        expect((err as GameError).code).toBe(ErrorCode.INVALID_BET_AMOUNT);
        expect((err as GameError).message).toMatch(/positive/i);
      }
    });

    it('should throw GameError with INVALID_BET_AMOUNT when betAmount is negative', () => {
      const sessionId = 'test-session-bet-neg';
      service.initializeSession(sessionId, 1000);

      expect(() => {
        service.playRound(sessionId, -50, RiskLevel.LOW);
      }).toThrow(GameError);
    });

    it('should throw error for insufficient balance', () => {
      const sessionId = 'test-session-4';
      service.initializeSession(sessionId, 100);

      expect(() => {
        service.playRound(sessionId, 200, RiskLevel.LOW);
      }).toThrow();
    });

    it('should increment round count', () => {
      const sessionId = 'test-session-5';
      service.initializeSession(sessionId, 1000);

      service.playRound(sessionId, 50, RiskLevel.LOW);
      service.playRound(sessionId, 50, RiskLevel.MEDIUM);
      service.playRound(sessionId, 50, RiskLevel.HIGH);

      const state = service.getState(sessionId);
      expect(state).not.toBeNull();
      expect(state!.totalRounds).toBe(3);
      expect(service.getHistory(sessionId, 10).length).toBe(3);
    });
  });

  describe('getHistory', () => {
    it('should return game history', () => {
      const sessionId = 'test-session-6';
      service.initializeSession(sessionId, 1000);

      service.playRound(sessionId, 100, RiskLevel.LOW);
      service.playRound(sessionId, 100, RiskLevel.MEDIUM);

      const history = service.getHistory(sessionId, 10);

      expect(history).toHaveLength(2);
      expect(history[0].roundId).toBe(1);
      expect(history[1].roundId).toBe(2);
    });

    it('should limit history size', () => {
      const sessionId = 'test-session-7';
      service.initializeSession(sessionId, 10000);

      for (let i = 0; i < 10; i++) {
        service.playRound(sessionId, 10, RiskLevel.LOW);
      }

      const history = service.getHistory(sessionId, 5);
      expect(history).toHaveLength(5);
    });

    it('should return empty array for non-existent session', () => {
      const history = service.getHistory('non-existent', 10);
      expect(history).toEqual([]);
    });
  });

  describe('getStats', () => {
    it('should return game statistics', () => {
      const sessionId = 'test-session-8';
      service.initializeSession(sessionId, 1000);

      service.playRound(sessionId, 100, RiskLevel.LOW);

      const stats = service.getStats(sessionId);

      expect(stats).not.toBeNull();
      expect(stats!.totalRounds).toBe(1);
      expect(stats!.totalWagered).toBe(100);
    });

    it('should return null for non-existent session', () => {
      const stats = service.getStats('non-existent');
      expect(stats).toBeNull();
    });
  });

  describe('resetSession', () => {
    it('should reset game session', () => {
      const sessionId = 'test-session-9';
      service.initializeSession(sessionId, 1000);

      service.playRound(sessionId, 100, RiskLevel.LOW);
      service.playRound(sessionId, 100, RiskLevel.MEDIUM);

      const newState = service.resetSession(sessionId, 2000);

      expect(newState.currentBalance).toBe(2000);
      expect(newState.totalRounds).toBe(0);
      expect(service.getHistory(sessionId, 10)).toEqual([]);
    });
  });

  describe('endSession', () => {
    it('should clean up session', () => {
      const sessionId = 'test-session-10';
      service.initializeSession(sessionId, 1000);

      service.endSession(sessionId);

      const state = service.getState(sessionId);
      expect(state).toBeNull();
    });
  });

  describe('getActiveSessionCount', () => {
    it('should return the number of active sessions', () => {
      expect(service.getActiveSessionCount()).toBe(0);

      service.initializeSession('s1', 1000);
      expect(service.getActiveSessionCount()).toBe(1);

      service.initializeSession('s2', 2000);
      expect(service.getActiveSessionCount()).toBe(2);

      service.endSession('s1');
      expect(service.getActiveSessionCount()).toBe(1);
    });
  });
});
