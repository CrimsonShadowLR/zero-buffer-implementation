import { Test, TestingModule } from '@nestjs/testing';
import { GameEngineService } from './game-engine.service';
import { RiskLevel, GameRound } from '../types/game.types';

describe('GameEngineService', () => {
  let service: GameEngineService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [GameEngineService],
    }).compile();

    service = module.get<GameEngineService>(GameEngineService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('executeRound', () => {
    it('should execute a round with valid inputs', () => {
      const roundId = 1;
      const betAmount = 100;
      const riskLevel = RiskLevel.LOW;
      const currentBalance = 1000;

      const result = service.executeRound(
        roundId,
        betAmount,
        riskLevel,
        currentBalance,
      );

      expect(result).toBeDefined();
      expect(result.roundId).toBe(roundId);
      expect(result.betAmount).toBe(betAmount);
      expect(result.riskLevel).toBe(riskLevel);
      expect(typeof result.isWin).toBe('boolean');
      expect(result.multiplier).toBe(1.5); // Low risk multiplier
    });

    it('should calculate correct payout for win', () => {
      const betAmount = 100;
      const riskLevel = RiskLevel.MEDIUM; // 2x multiplier

      // Execute multiple rounds to get at least one win
      let wonRound: GameRound | null = null;
      for (let i = 0; i < 100; i++) {
        const result = service.executeRound(i, betAmount, riskLevel, 1000);
        if (result.isWin) {
          wonRound = result;
          break;
        }
      }

      if (wonRound) {
        expect(wonRound.payout).toBe(betAmount * 2);
        expect(wonRound.balanceAfter).toBe(1000 + betAmount); // 1000 - 100 + 200
      }
    });

    it('should calculate correct balance for loss', () => {
      const betAmount = 100;
      const riskLevel = RiskLevel.LOW;

      // Execute multiple rounds to get at least one loss
      let lostRound: GameRound | null = null;
      for (let i = 0; i < 100; i++) {
        const result = service.executeRound(i, betAmount, riskLevel, 1000);
        if (!result.isWin) {
          lostRound = result;
          break;
        }
      }

      if (lostRound) {
        expect(lostRound.payout).toBe(0);
        expect(lostRound.balanceAfter).toBe(900); // 1000 - 100
      }
    });

    it('should throw error for negative bet amount', () => {
      expect(() => {
        service.executeRound(1, -100, RiskLevel.LOW, 1000);
      }).toThrow('Bet amount must be positive');
    });

    it('should throw error for bet exceeding balance', () => {
      expect(() => {
        service.executeRound(1, 1000, RiskLevel.LOW, 500);
      }).toThrow('Insufficient balance');
    });

    it('should throw error for invalid risk level', () => {
      expect(() => {
        service.executeRound(1, 100, 999 as RiskLevel, 1000);
      }).toThrow('Invalid risk level');
    });
  });

  describe('validateBet', () => {
    it('should validate correct bet amounts', () => {
      expect(service.validateBet(100, 1000)).toBe(true);
      expect(service.validateBet(1000, 1000)).toBe(true);
    });

    it('should reject negative bet amounts', () => {
      expect(service.validateBet(-100, 1000)).toBe(false);
    });

    it('should reject zero bet amounts', () => {
      expect(service.validateBet(0, 1000)).toBe(false);
    });

    it('should reject bet exceeding balance', () => {
      expect(service.validateBet(1001, 1000)).toBe(false);
    });
  });

});
