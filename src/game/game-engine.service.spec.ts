import { Test, TestingModule } from '@nestjs/testing';
import { GameEngineService } from './game-engine.service';
import { RiskLevel, GameRound, RISK_CONFIGS } from '../types/game.types';
import { GameError } from './game.service';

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

  describe('getRiskConfig', () => {
    it('should return config for LOW risk level', () => {
      const config = service.getRiskConfig(RiskLevel.LOW);
      expect(config).toBeDefined();
      expect(config.multiplier).toBe(RISK_CONFIGS[RiskLevel.LOW].multiplier);
      expect(config.winProbability).toBe(RISK_CONFIGS[RiskLevel.LOW].winProbability);
    });

    it('should return config for MEDIUM risk level', () => {
      const config = service.getRiskConfig(RiskLevel.MEDIUM);
      expect(config.multiplier).toBe(RISK_CONFIGS[RiskLevel.MEDIUM].multiplier);
    });

    it('should return config for HIGH risk level', () => {
      const config = service.getRiskConfig(RiskLevel.HIGH);
      expect(config.multiplier).toBe(RISK_CONFIGS[RiskLevel.HIGH].multiplier);
    });

    it('should return config for MAX risk level', () => {
      const config = service.getRiskConfig(RiskLevel.MAX);
      expect(config.multiplier).toBe(RISK_CONFIGS[RiskLevel.MAX].multiplier);
    });

    it('should throw GameError for invalid risk level', () => {
      expect(() => {
        service.getRiskConfig(999 as RiskLevel);
      }).toThrow(GameError);

      try {
        service.getRiskConfig(999 as RiskLevel);
      } catch (err) {
        expect(err).toBeInstanceOf(GameError);
        expect((err as GameError).message).toMatch(/Invalid risk level/i);
      }
    });
  });

  describe('getHouseEdge', () => {
    it('should calculate house edge for LOW risk', () => {
      const config = RISK_CONFIGS[RiskLevel.LOW];
      const expected = 1 - config.winProbability * config.multiplier;
      expect(service.getHouseEdge(RiskLevel.LOW)).toBeCloseTo(expected, 10);
    });

    it('should calculate house edge for MEDIUM risk', () => {
      const config = RISK_CONFIGS[RiskLevel.MEDIUM];
      const expected = 1 - config.winProbability * config.multiplier;
      expect(service.getHouseEdge(RiskLevel.MEDIUM)).toBeCloseTo(expected, 10);
    });

    it('should calculate house edge for HIGH risk', () => {
      const config = RISK_CONFIGS[RiskLevel.HIGH];
      const expected = 1 - config.winProbability * config.multiplier;
      expect(service.getHouseEdge(RiskLevel.HIGH)).toBeCloseTo(expected, 10);
    });

    it('should calculate house edge for MAX risk', () => {
      const config = RISK_CONFIGS[RiskLevel.MAX];
      const expected = 1 - config.winProbability * config.multiplier;
      expect(service.getHouseEdge(RiskLevel.MAX)).toBeCloseTo(expected, 10);
    });
  });

  describe('calculateExpectedValue', () => {
    it('should calculate expected value for LOW risk', () => {
      const betAmount = 100;
      const config = RISK_CONFIGS[RiskLevel.LOW];
      const expected = betAmount * (config.winProbability * config.multiplier - 1);
      expect(service.calculateExpectedValue(betAmount, RiskLevel.LOW)).toBeCloseTo(expected, 10);
    });

    it('should calculate expected value for MEDIUM risk', () => {
      const betAmount = 200;
      const config = RISK_CONFIGS[RiskLevel.MEDIUM];
      const expected = betAmount * (config.winProbability * config.multiplier - 1);
      expect(service.calculateExpectedValue(betAmount, RiskLevel.MEDIUM)).toBeCloseTo(expected, 10);
    });

    it('should calculate expected value for HIGH risk', () => {
      const betAmount = 50;
      const config = RISK_CONFIGS[RiskLevel.HIGH];
      const expected = betAmount * (config.winProbability * config.multiplier - 1);
      expect(service.calculateExpectedValue(betAmount, RiskLevel.HIGH)).toBeCloseTo(expected, 10);
    });

    it('should calculate expected value for MAX risk', () => {
      const betAmount = 10;
      const config = RISK_CONFIGS[RiskLevel.MAX];
      const expected = betAmount * (config.winProbability * config.multiplier - 1);
      expect(service.calculateExpectedValue(betAmount, RiskLevel.MAX)).toBeCloseTo(expected, 10);
    });
  });

  describe('buffer refill', () => {
    it('should refill the random buffer after 256 reads (RANDOM_BUFFER_SIZE=1024, 4 bytes each)', () => {
      // 1024 / 4 = 256 reads before the buffer is exhausted and refilled.
      // We run 260 rounds to cross the refill threshold.
      const balance = 1_000_000_000;
      for (let i = 1; i <= 260; i++) {
        const result = service.executeRound(i, 1, RiskLevel.LOW, balance);
        expect(result).toBeDefined();
      }
    });
  });
});
