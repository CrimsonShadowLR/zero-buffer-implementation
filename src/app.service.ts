import { Injectable } from '@nestjs/common';
import { GameStateManager } from './shared-memory/game-state.manager';

@Injectable()
export class AppService {
  constructor(private readonly stateManager: GameStateManager) {}

  getHello(): string {
    return 'Hello World!';
  }

  getActiveSessions(): number {
    return this.stateManager.getActiveSessions();
  }
}
