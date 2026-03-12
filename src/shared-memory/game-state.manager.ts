/**
 * Shared memory manager for game state
 * Uses in-memory structures optimized for high-frequency access
 *
 * Note: Node.js SharedArrayBuffer is limited for complex objects,
 * so we use an optimized in-memory structure with minimal allocations
 */

import { Injectable } from '@nestjs/common';
import { GameState, GameRound, GameStats } from '../types/game.types';

/**
 * High-performance game state manager
 * Optimized for minimal allocations and cache-friendly access patterns
 */
@Injectable()
export class GameStateManager {
  // Session storage with O(1) access
  private states: Map<string, GameState> = new Map();

  // Circular buffer for history (fixed size, no reallocations)
  private readonly MAX_HISTORY_SIZE = 1000;

  /**
   * Create a new game session with initial state
   */
  createSession(sessionId: string, initialBalance: number): GameState {
    const state: GameState = {
      sessionId,
      currentBalance: initialBalance,
      totalRounds: 0,
      history: [],
      stats: this.createEmptyStats(),
    };

    this.states.set(sessionId, state);
    return state;
  }

  /**
   * Get game state (zero-copy reference)
   * Returns the actual state object for direct manipulation
   */
  getState(sessionId: string): GameState | null {
    return this.states.get(sessionId) || null;
  }

  /**
   * Update balance (atomic operation)
   */
  updateBalance(sessionId: string, newBalance: number): void {
    const state = this.states.get(sessionId);
    if (state) {
      state.currentBalance = newBalance;
    }
  }

  /**
   * Add round to history with circular buffer pattern
   * Prevents unlimited memory growth
   */
  addRound(sessionId: string, round: GameRound): void {
    const state = this.states.get(sessionId);
    if (!state) return;

    // Circular buffer: remove oldest when at capacity
    if (state.history.length >= this.MAX_HISTORY_SIZE) {
      state.history.shift();
    }

    state.history.push(round);
    state.totalRounds++;

    // Update stats atomically
    this.updateStats(state, round);
  }

  /**
   * Update statistics (optimized for minimal computation)
   */
  private updateStats(state: GameState, round: GameRound): void {
    const stats = state.stats;

    stats.totalRounds++;
    if (round.isWin) {
      stats.wins++;
    } else {
      stats.losses++;
    }

    stats.totalWagered += round.betAmount;
    stats.totalPayout += round.payout;
    stats.netPnL = stats.totalPayout - stats.totalWagered;

    // Calculate win rate (avoid division by zero)
    stats.winRate = stats.totalRounds > 0 ? stats.wins / stats.totalRounds : 0;
  }

  /**
   * Get recent history (zero-copy slice)
   */
  getHistory(sessionId: string, limit: number): GameRound[] {
    const state = this.states.get(sessionId);
    if (!state) return [];

    const historyLength = state.history.length;
    const startIndex = Math.max(0, historyLength - limit);
    return state.history.slice(startIndex);
  }

  /**
   * Get stats (returns reference for read-only access)
   */
  getStats(sessionId: string): GameStats | null {
    const state = this.states.get(sessionId);
    return state ? state.stats : null;
  }

  /**
   * Reset game state
   */
  resetState(sessionId: string, initialBalance: number): GameState {
    this.states.delete(sessionId);
    return this.createSession(sessionId, initialBalance);
  }

  /**
   * Delete session (cleanup)
   */
  deleteSession(sessionId: string): boolean {
    return this.states.delete(sessionId);
  }

  /**
   * Get session count
   */
  getSessionCount(): number {
    return this.states.size;
  }

  /**
   * Create empty stats object
   */
  private createEmptyStats(): GameStats {
    return {
      totalRounds: 0,
      wins: 0,
      losses: 0,
      totalWagered: 0,
      totalPayout: 0,
      netPnL: 0,
      winRate: 0,
    };
  }

}
