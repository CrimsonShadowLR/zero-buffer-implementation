import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { WebSocketModule } from './websocket/websocket.module';
import { GameModule } from './game/game.module';

@Module({
  imports: [WebSocketModule, GameModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
