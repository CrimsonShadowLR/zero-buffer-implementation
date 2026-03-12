import { Controller, Get, Param } from '@nestjs/common';
import { AppService } from './app.service';
import { GameService } from './game/game.service';

@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly gameService: GameService,
  ) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('health')
  health() {
    return {
      status: 'ok',
      activeSessions: this.appService.getActiveSessions(),
      timestamp: Date.now(),
    };
  }

  @Get('game/stats/:sessionId')
  getGameStats(@Param('sessionId') sessionId: string) {
    return this.gameService.getStats(sessionId);
  }
}
