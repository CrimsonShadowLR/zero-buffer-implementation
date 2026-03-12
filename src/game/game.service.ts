/**
 * Game service - orchestrates game logic and state management
 * High-level service layer that coordinates engine and state
 */

import { Injectable, Logger } from '@nestjs/common';
import { GameEngineService } from './game-engine.service';
import { GameStateManager } from '../shared-memory/game-state.manager';
import {
  RiskLevel,
  GameRound,
  GameStats,
  GameState,
  ErrorCode,
} from '../types/game.types';

export class GameError extends Error {
  constructor(
    message: string,
    public code: ErrorCode,
  ) {
    super(message);
    this.name = 'GameError';
  }
}

@Injectable()
export class GameService {
  private readonly logger = new Logger(GameService.name);

  constructor(
    private readonly gameEngine: GameEngineService,
    private readonly stateManager: GameStateManager,
  ) {}

  /**
   * Initialize a new game session
   */
  initializeSession(sessionId: string, initialBalance: number): GameState {
    this.logger.log(
      `Initializing session ${sessionId} with balance ${initialBalance}`,
    );
    return this.stateManager.createSession(sessionId, initialBalance);
  }

  /**
   * Play a game round
   * This is the main hot path - optimized for performance
   */
  playRound(
    sessionId: string,
    betAmount: number,
    riskLevel: RiskLevel,
  ): GameRound {
    // Get state (O(1) map lookup)
    const state = this.stateManager.getState(sessionId);
    if (!state) {
      throw new GameError(
        `Session ${sessionId} not found`,
        ErrorCode.INTERNAL_ERROR,
      );
    }

    // Validate bet
    if (betAmount <= 0) {
      throw new GameError(
        `Bet amount must be positive`,
        ErrorCode.INVALID_BET_AMOUNT,
      );
    }
    if (betAmount > state.currentBalance) {
      throw new GameError(
        `Insufficient balance: ${betAmount} > ${state.currentBalance}`,
        ErrorCode.INSUFFICIENT_BALANCE,
      );
    }

    // Execute round in game engine
    const roundId = state.totalRounds + 1;
    const round = this.gameEngine.executeRound(
      roundId,
      betAmount,
      riskLevel,
      state.currentBalance,
    );

    // Update state (in-place, no allocations)
    this.stateManager.updateBalance(sessionId, round.balanceAfter);
    this.stateManager.addRound(sessionId, round);

    return round;
  }

  /**
   * Get game history
   */
  getHistory(sessionId: string, limit: number = 50): GameRound[] {
    return this.stateManager.getHistory(sessionId, limit);
  }

  /**
   * Get game statistics
   */
  getStats(sessionId: string): GameStats | null {
    return this.stateManager.getStats(sessionId);
  }

  /**
   * Get current game state
   */
  getState(sessionId: string): GameState | null {
    return this.stateManager.getState(sessionId);
  }

  /**
   * Reset game session
   */
  resetSession(sessionId: string, initialBalance: number): GameState {
    this.logger.log(`Resetting session ${sessionId}`);
    return this.stateManager.resetState(sessionId, initialBalance);
  }

  /**
   * End game session (cleanup)
   */
  endSession(sessionId: string): void {
    this.logger.log(`Ending session ${sessionId}`);
    this.stateManager.deleteSession(sessionId);
  }

  /**
   * Get active session count
   */
  getActiveSessionCount(): number {
    return this.stateManager.getSessionCount();
  }

}
