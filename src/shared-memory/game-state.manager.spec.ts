import { Test, TestingModule } from '@nestjs/testing';
import { GameStateManager } from './game-state.manager';
import { RiskLevel, GameRound } from '../types/game.types';

describe('GameStateManager', () => {
  let manager: GameStateManager;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [GameStateManager],
    }).compile();

    manager = module.get<GameStateManager>(GameStateManager);
  });

  it('should be defined', () => {
    expect(manager).toBeDefined();
  });

  describe('createSession', () => {
    it('should create a new session', () => {
      const sessionId = 'test-session-1';
      const initialBalance = 1000;

      const state = manager.createSession(sessionId, initialBalance);

      expect(state).toBeDefined();
      expect(state.sessionId).toBe(sessionId);
      expect(state.currentBalance).toBe(initialBalance);
      expect(state.totalRounds).toBe(0);
    });
  });

  describe('getState', () => {
    it('should return existing state', () => {
      const sessionId = 'test-session-2';
      manager.createSession(sessionId, 1000);

      const state = manager.getState(sessionId);

      expect(state).not.toBeNull();
      expect(state!.sessionId).toBe(sessionId);
    });

    it('should return null for non-existent session', () => {
      const state = manager.getState('non-existent');
      expect(state).toBeNull();
    });
  });

  describe('updateBalance', () => {
    it('should update session balance', () => {
      const sessionId = 'test-session-3';
      manager.createSession(sessionId, 1000);

      manager.updateBalance(sessionId, 1500);

      const state = manager.getState(sessionId);
      expect(state).not.toBeNull();
      expect(state!.currentBalance).toBe(1500);
    });

    it('should do nothing when session does not exist', () => {
      // Should not throw - covers the false branch of the if(state) check
      expect(() => {
        manager.updateBalance('non-existent-session', 9999);
      }).not.toThrow();
    });
  });

  describe('addRound', () => {
    it('should add round to history', () => {
      const sessionId = 'test-session-4';
      manager.createSession(sessionId, 1000);

      const round: GameRound = {
        roundId: 1,
        timestamp: Date.now(),
        riskLevel: RiskLevel.LOW,
        betAmount: 100,
        isWin: true,
        multiplier: 1.5,
        payout: 150,
        balanceAfter: 1050,
      };

      manager.addRound(sessionId, round);

      const state = manager.getState(sessionId);
      expect(state).not.toBeNull();
      expect(state!.totalRounds).toBe(1);
      expect(state!.history[0]).toEqual(round);
    });

    it('should return early when session does not exist', () => {
      const round: GameRound = {
        roundId: 1,
        timestamp: Date.now(),
        riskLevel: RiskLevel.LOW,
        betAmount: 100,
        isWin: true,
        multiplier: 1.5,
        payout: 150,
        balanceAfter: 1050,
      };

      // Should not throw - covers the early return when state is missing
      expect(() => {
        manager.addRound('non-existent-session', round);
      }).not.toThrow();
    });

    it('should update stats when adding rounds', () => {
      const sessionId = 'test-session-5';
      manager.createSession(sessionId, 1000);

      const winRound: GameRound = {
        roundId: 1,
        timestamp: Date.now(),
        riskLevel: RiskLevel.LOW,
        betAmount: 100,
        isWin: true,
        multiplier: 1.5,
        payout: 150,
        balanceAfter: 1050,
      };

      const loseRound: GameRound = {
        roundId: 2,
        timestamp: Date.now(),
        riskLevel: RiskLevel.LOW,
        betAmount: 100,
        isWin: false,
        multiplier: 1.5,
        payout: 0,
        balanceAfter: 950,
      };

      manager.addRound(sessionId, winRound);
      manager.addRound(sessionId, loseRound);

      const stats = manager.getStats(sessionId);
      expect(stats).not.toBeNull();
      expect(stats!.totalRounds).toBe(2);
      expect(stats!.wins).toBe(1);
      expect(stats!.losses).toBe(1);
      expect(stats!.totalWagered).toBe(200);
      expect(stats!.totalPayout).toBe(150);
      expect(stats!.winRate).toBe(0.5);
    });
  });

  describe('getHistory', () => {
    it('should return limited history', () => {
      const sessionId = 'test-session-6';
      manager.createSession(sessionId, 1000);

      for (let i = 1; i <= 10; i++) {
        const round: GameRound = {
          roundId: i,
          timestamp: Date.now(),
          riskLevel: RiskLevel.LOW,
          betAmount: 10,
          isWin: i % 2 === 0,
          multiplier: 1.5,
          payout: i % 2 === 0 ? 15 : 0,
          balanceAfter: 1000,
        };
        manager.addRound(sessionId, round);
      }

      const history = manager.getHistory(sessionId, 5);
      expect(history).toHaveLength(5);
      expect(history[0].roundId).toBe(6);
      expect(history[4].roundId).toBe(10);
    });

    it('should return empty array for non-existent session', () => {
      const history = manager.getHistory('non-existent', 10);
      expect(history).toEqual([]);
    });
  });

  describe('resetState', () => {
    it('should reset existing session', () => {
      const sessionId = 'test-session-7';
      manager.createSession(sessionId, 1000);

      const round: GameRound = {
        roundId: 1,
        timestamp: Date.now(),
        riskLevel: RiskLevel.LOW,
        betAmount: 100,
        isWin: true,
        multiplier: 1.5,
        payout: 150,
        balanceAfter: 1050,
      };
      manager.addRound(sessionId, round);

      const newState = manager.resetState(sessionId, 2000);

      expect(newState.currentBalance).toBe(2000);
      expect(newState.totalRounds).toBe(0);
      expect(manager.getHistory(newState.sessionId, 10)).toEqual([]);
    });
  });

  describe('deleteSession', () => {
    it('should delete existing session', () => {
      const sessionId = 'test-session-8';
      manager.createSession(sessionId, 1000);

      const deleted = manager.deleteSession(sessionId);

      expect(deleted).toBe(true);
      expect(manager.getState(sessionId)).toBeNull();
    });

    it('should return false for non-existent session', () => {
      const deleted = manager.deleteSession('non-existent');
      expect(deleted).toBe(false);
    });
  });

  describe('getSessionCount', () => {
    it('should return correct session count', () => {
      expect(manager.getSessionCount()).toBe(0);

      manager.createSession('session-1', 1000);
      expect(manager.getSessionCount()).toBe(1);

      manager.createSession('session-2', 1000);
      expect(manager.getSessionCount()).toBe(2);

      manager.deleteSession('session-1');
      expect(manager.getSessionCount()).toBe(1);
    });
  });

  describe('getActiveSessions', () => {
    it('should return the number of active sessions', () => {
      expect(manager.getActiveSessions()).toBe(0);

      manager.createSession('active-1', 500);
      expect(manager.getActiveSessions()).toBe(1);

      manager.createSession('active-2', 800);
      expect(manager.getActiveSessions()).toBe(2);

      manager.deleteSession('active-1');
      expect(manager.getActiveSessions()).toBe(1);
    });
  });
});
