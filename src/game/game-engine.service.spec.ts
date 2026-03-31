import { Test, TestingModule } from '@nestjs/testing';
import { GameEngineService } from './game-engine.service';
import { RiskLevel, GameRound, RISK_CONFIGS } from '../types/game.types';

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
    it('should return a complete round result for valid inputs', () => {
      const result = service.executeRound(1, 100, RiskLevel.LOW, 1000);

      expect(result.roundId).toBe(1);
      expect(result.betAmount).toBe(100);
      expect(result.riskLevel).toBe(RiskLevel.LOW);
      expect(result.multiplier).toBe(RISK_CONFIGS[RiskLevel.LOW].multiplier);
      expect(typeof result.isWin).toBe('boolean');
      expect(typeof result.timestamp).toBe('number');
    });

    it('should calculate correct payout and balance on a win', () => {
      const betAmount = 100;
      const currentBalance = 1000;
      const config = RISK_CONFIGS[RiskLevel.MEDIUM];

      let wonRound: GameRound | null = null;
      for (let i = 1; i <= 200; i++) {
        const result = service.executeRound(i, betAmount, RiskLevel.MEDIUM, currentBalance);
        if (result.isWin) { wonRound = result; break; }
      }

      expect(wonRound).not.toBeNull();
      expect(wonRound!.payout).toBe(betAmount * config.multiplier);
      expect(wonRound!.balanceAfter).toBe(currentBalance + wonRound!.payout - betAmount);
    });

    it('should set payout to zero and deduct bet on a loss', () => {
      const betAmount = 100;
      const currentBalance = 1000;

      let lostRound: GameRound | null = null;
      for (let i = 1; i <= 200; i++) {
        const result = service.executeRound(i, betAmount, RiskLevel.LOW, currentBalance);
        if (!result.isWin) { lostRound = result; break; }
      }

      expect(lostRound).not.toBeNull();
      expect(lostRound!.payout).toBe(0);
      expect(lostRound!.balanceAfter).toBe(currentBalance - betAmount);
    });

    it('should throw for an invalid risk level', () => {
      expect(() => service.executeRound(1, 100, 999 as RiskLevel, 1000)).toThrow('Invalid risk level');
    });
  });

  describe('RNG buffer refill', () => {
    it('should refill the buffer after 256 reads (1024 bytes / 4 bytes each) without error', () => {
      // 260 rounds crosses the buffer boundary
      for (let i = 1; i <= 260; i++) {
        expect(() => service.executeRound(i, 1, RiskLevel.LOW, 1_000_000_000)).not.toThrow();
      }
    });
  });
});
