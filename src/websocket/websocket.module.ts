import { Module } from '@nestjs/common';
import { GameModule } from '../game/game.module';
import { GameGateway } from './game.gateway';
import { MessageRouterService } from './services/message-router.service';
import { SocketSenderService } from './services/socket-sender.service';
import { PlayRoundHandler } from './handlers/play-round.handler';
import { GetHistoryHandler } from './handlers/get-history.handler';
import { GetStatsHandler } from './handlers/get-stats.handler';
import { ResetGameHandler } from './handlers/reset-game.handler';

@Module({
  imports: [GameModule],
  providers: [
    GameGateway,
    MessageRouterService,
    SocketSenderService,
    PlayRoundHandler,
    GetHistoryHandler,
    GetStatsHandler,
    ResetGameHandler,
  ],
  exports: [GameGateway],
})
export class WebSocketModule {}
