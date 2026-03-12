/**
 * Core type definitions for the game simulator
 * Aligned with frontend types but optimized for backend processing
 */

export enum RiskLevel {
  LOW = 0,
  MEDIUM = 1,
  HIGH = 2,
  MAX = 3,
}

export const RISK_LEVEL_MAP: Record<string, RiskLevel> = {
  low: RiskLevel.LOW,
  medium: RiskLevel.MEDIUM,
  high: RiskLevel.HIGH,
  max: RiskLevel.MAX,
};

export const RISK_LEVEL_STRING_MAP: Record<RiskLevel, string> = {
  [RiskLevel.LOW]: 'low',
  [RiskLevel.MEDIUM]: 'medium',
  [RiskLevel.HIGH]: 'high',
  [RiskLevel.MAX]: 'max',
};

/**
 * Risk configuration for game mechanics
 * Multipliers represent potential payout
 * Win probability is the chance of success (0-1)
 */
export interface RiskConfig {
  multiplier: number;
  winProbability: number;
  label: string;
}

export const RISK_CONFIGS: Record<RiskLevel, RiskConfig> = {
  [RiskLevel.LOW]: {
    multiplier: 1.5,
    winProbability: 0.7,
    label: 'Low Risk (1.5x)',
  },
  [RiskLevel.MEDIUM]: {
    multiplier: 2.0,
    winProbability: 0.5,
    label: 'Medium Risk (2x)',
  },
  [RiskLevel.HIGH]: {
    multiplier: 3.0,
    winProbability: 0.33,
    label: 'High Risk (3x)',
  },
  [RiskLevel.MAX]: {
    multiplier: 5.0,
    winProbability: 0.2,
    label: 'Max Risk (5x)',
  },
};

/**
 * Game round result structure
 */
export interface GameRound {
  roundId: number;
  timestamp: number;
  riskLevel: RiskLevel;
  betAmount: number;
  isWin: boolean;
  multiplier: number;
  payout: number;
  balanceAfter: number;
}

/**
 * Aggregated game statistics
 */
export interface GameStats {
  totalRounds: number;
  wins: number;
  losses: number;
  totalWagered: number;
  totalPayout: number;
  netPnL: number;
  winRate: number;
}

/**
 * Complete game state stored in shared memory
 */
export interface GameState {
  sessionId: string;
  currentBalance: number;
  totalRounds: number;
  history: GameRound[];
  stats: GameStats;
}

/**
 * Binary protocol message types
 * Using numeric enums for efficient serialization
 */
export enum MessageType {
  // Client -> Server
  PLAY_ROUND = 1,
  GET_HISTORY = 2,
  GET_STATS = 3,
  RESET_GAME = 4,

  // Server -> Client
  ROUND_RESULT = 101,
  HISTORY_RESPONSE = 102,
  STATS_RESPONSE = 103,
  ERROR = 104,
  STATE_UPDATE = 105,
}

/**
 * Message payloads for binary protocol
 */
export interface PlayRoundRequest {
  type: MessageType.PLAY_ROUND;
  betAmount: number;
  riskLevel: RiskLevel;
}

export interface GetHistoryRequest {
  type: MessageType.GET_HISTORY;
  limit: number;
}

export interface GetStatsRequest {
  type: MessageType.GET_STATS;
}

export interface ResetGameRequest {
  type: MessageType.RESET_GAME;
  initialBalance: number;
}

export interface RoundResultResponse {
  type: MessageType.ROUND_RESULT;
  roundId: number;
  timestamp: number;
  isWin: boolean;
  multiplier: number;
  payout: number;
  balanceAfter: number;
  stats: GameStats;
}

export interface HistoryResponse {
  type: MessageType.HISTORY_RESPONSE;
  rounds: GameRound[];
}

export interface StatsResponse {
  type: MessageType.STATS_RESPONSE;
  stats: GameStats;
}

export interface ErrorResponse {
  type: MessageType.ERROR;
  code: number;
  message: string;
}

export interface StateUpdateResponse {
  type: MessageType.STATE_UPDATE;
  balance: number;
  roundCount: number;
  stats: GameStats;
}

/**
 * Union type of all possible messages
 */
export type ClientMessage =
  | PlayRoundRequest
  | GetHistoryRequest
  | GetStatsRequest
  | ResetGameRequest;

export type ServerMessage =
  | RoundResultResponse
  | HistoryResponse
  | StatsResponse
  | ErrorResponse
  | StateUpdateResponse;

/**
 * Error codes for binary protocol
 */
export enum ErrorCode {
  INVALID_MESSAGE = 1000,
  INVALID_BET_AMOUNT = 1001,
  INSUFFICIENT_BALANCE = 1002,
  INVALID_RISK_LEVEL = 1003,
  INTERNAL_ERROR = 5000,
}
