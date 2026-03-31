import { Injectable } from '@nestjs/common';
import { GameState, GameRound, GameStats } from '../types/game.types';

/**
 * In-memory session store. Keyed by socket ID.
 * History is a fixed-size circular buffer to bound memory per session.
 */
@Injectable()
export class GameStateManager {
  private states: Map<string, GameState> = new Map();

  // Circular buffer metadata: head = next write index, count = filled slots
  private readonly MAX_HISTORY_SIZE = 1000;
  private historyMeta: Map<string, { head: number; count: number }> = new Map();

  createSession(sessionId: string, initialBalance: number): GameState {
    const state: GameState = {
      sessionId,
      currentBalance: initialBalance,
      totalRounds: 0,
      history: new Array<GameRound>(this.MAX_HISTORY_SIZE),
      stats: this.createEmptyStats(),
    };

    this.states.set(sessionId, state);
    this.historyMeta.set(sessionId, { head: 0, count: 0 });
    return state;
  }

  getState(sessionId: string): GameState | null {
    return this.states.get(sessionId) || null;
  }

  updateBalance(sessionId: string, newBalance: number): void {
    const state = this.states.get(sessionId);
    if (state) {
      state.currentBalance = newBalance;
    }
  }

  /**
   * O(1) writes regardless of history size
   */
  addRound(sessionId: string, round: GameRound): void {
    const state = this.states.get(sessionId);
    if (!state) return;

    const meta = this.historyMeta.get(sessionId)!;
    state.history[meta.head] = round;
    meta.head = (meta.head + 1) % this.MAX_HISTORY_SIZE;
    meta.count = Math.min(meta.count + 1, this.MAX_HISTORY_SIZE);
    state.totalRounds++;

    this.updateStats(state, round);
  }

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
    stats.winRate = stats.totalRounds > 0 ? stats.wins / stats.totalRounds : 0;
  }

  /**
   * Returns up to `limit` rounds from the buffer, oldest to newest.
   */
  getHistory(sessionId: string, limit: number): GameRound[] {
    const state = this.states.get(sessionId);
    if (!state) return [];

    const meta = this.historyMeta.get(sessionId)!;
    const available = Math.min(meta.count, limit);
    const result: GameRound[] = new Array(available);

    for (let i = 0; i < available; i++) {
      const index = (meta.head - available + i + this.MAX_HISTORY_SIZE) % this.MAX_HISTORY_SIZE;
      result[i] = state.history[index];
    }

    return result;
  }

  getStats(sessionId: string): GameStats | null {
    const state = this.states.get(sessionId);
    return state ? state.stats : null;
  }

  resetState(sessionId: string, initialBalance: number): GameState {
    this.states.delete(sessionId);
    this.historyMeta.delete(sessionId);
    return this.createSession(sessionId, initialBalance);
  }

  deleteSession(sessionId: string): boolean {
    this.historyMeta.delete(sessionId);
    return this.states.delete(sessionId);
  }

  getSessionCount(): number {
    return this.states.size;
  }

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
