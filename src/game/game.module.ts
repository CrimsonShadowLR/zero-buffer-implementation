/**
 * Game module - encapsulates all game-related services
 */

import { Module } from '@nestjs/common';
import { GameService } from './game.service';
import { GameEngineService } from './game-engine.service';
import { GameStateManager } from '../shared-memory/game-state.manager';

@Module({
  providers: [GameService, GameEngineService, GameStateManager],
  exports: [GameService, GameStateManager],
})
export class GameModule {}
