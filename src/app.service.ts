import { Injectable } from '@nestjs/common';
import { GameStateManager } from './state/game-state.manager';

@Injectable()
export class AppService {
  constructor(private readonly stateManager: GameStateManager) {}

  getActiveSessions(): number {
    return this.stateManager.getSessionCount();
  }
}
