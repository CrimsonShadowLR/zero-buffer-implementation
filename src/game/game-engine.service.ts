/**
 * High-performance game engine
 * Implements the core game logic with optimized random number generation
 */

import { Injectable } from '@nestjs/common';
import { RiskLevel, RiskConfig, RISK_CONFIGS, GameRound, ErrorCode } from '../types/game.types';
import { GameError } from './game.service';
import * as crypto from 'crypto';

/**
 * Game engine service
 * Stateless design for maximum throughput
 */
@Injectable()
export class GameEngineService {
  // Pre-computed constants for performance
  private readonly MAX_UINT32 = 0xffffffff;
  private readonly RANDOM_BUFFER_SIZE = 1024; // Pre-allocate random bytes

  // Reusable buffer for crypto random generation
  private randomBuffer: Buffer;
  private bufferOffset: number;

  constructor() {
    this.randomBuffer = crypto.randomBytes(this.RANDOM_BUFFER_SIZE);
    this.bufferOffset = 0;
  }

  /**
   * Execute a game round
   * Returns the result with all calculated values
   */
  executeRound(
    roundId: number,
    betAmount: number,
    riskLevel: RiskLevel,
    currentBalance: number,
  ): GameRound {
    // Validate inputs
    if (betAmount <= 0) {
      throw new GameError('Bet amount must be positive', ErrorCode.INVALID_BET_AMOUNT);
    }

    if (betAmount > currentBalance) {
      throw new GameError('Insufficient balance', ErrorCode.INSUFFICIENT_BALANCE);
    }

    const config = RISK_CONFIGS[riskLevel];
    if (!config) {
      throw new GameError('Invalid risk level', ErrorCode.INVALID_RISK_LEVEL);
    }

    // Generate random outcome
    const isWin = this.determineOutcome(config.winProbability);

    // Calculate payout
    const payout = isWin ? betAmount * config.multiplier : 0;
    const netChange = payout - betAmount;
    const balanceAfter = currentBalance + netChange;

    // Construct round result
    const round: GameRound = {
      roundId,
      timestamp: Date.now(),
      riskLevel,
      betAmount,
      isWin,
      multiplier: config.multiplier,
      payout,
      balanceAfter,
    };

    return round;
  }

  /**
   * Determine win/loss outcome based on probability
   * Uses cryptographically secure random number generation
   */
  private determineOutcome(winProbability: number): boolean {
    const randomValue = this.getSecureRandom();
    return randomValue < winProbability;
  }

  /**
   * Get secure random number between 0 and 1
   * Optimized with buffer reuse to reduce crypto calls
   */
  private getSecureRandom(): number {
    // Refill buffer when depleted
    if (this.bufferOffset >= this.RANDOM_BUFFER_SIZE - 4) {
      this.randomBuffer = crypto.randomBytes(this.RANDOM_BUFFER_SIZE);
      this.bufferOffset = 0;
    }

    // Read 4 bytes as uint32
    const uint32Value = this.randomBuffer.readUInt32BE(this.bufferOffset);
    this.bufferOffset += 4;

    // Convert to [0, 1) range
    return uint32Value / (this.MAX_UINT32 + 1);
  }

  /**
   * Validate bet amount against balance
   */
  validateBet(betAmount: number, balance: number): boolean {
    return betAmount > 0 && betAmount <= balance;
  }

  /**
   * Get risk configuration for a given risk level
   */
  getRiskConfig(riskLevel: RiskLevel): RiskConfig {
    const config = RISK_CONFIGS[riskLevel];
    if (!config) {
      throw new GameError('Invalid risk level', ErrorCode.INVALID_RISK_LEVEL);
    }
    return config;
  }

  /**
   * Get house edge as a decimal for a given risk level
   */
  getHouseEdge(riskLevel: RiskLevel): number {
    const config = this.getRiskConfig(riskLevel);
    return 1 - config.winProbability * config.multiplier;
  }

  /**
   * Calculate expected value for a bet at a given risk level
   */
  calculateExpectedValue(betAmount: number, riskLevel: RiskLevel): number {
    const config = this.getRiskConfig(riskLevel);
    return betAmount * (config.winProbability * config.multiplier - 1);
  }

}
