import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Logger } from '@nestjs/common';

const logger = new Logger('Bootstrap');

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn', 'log', 'debug'],
  });

  // Enable CORS for frontend
  app.enableCors({
    origin: '*', // Configure for production
    credentials: true,
  });

  const port = process.env.PORT ?? 3001; // Use 3001 to avoid conflict with frontend
  await app.listen(port);

  logger.log(`Game Simulator Backend running on port ${port}`);
  logger.log(`WebSocket server ready for connections`);
  logger.log(`Binary protocol (MessagePack) enabled`);
}

bootstrap().catch((error) => {
  logger.error('Failed to start application', error);
  process.exit(1);
});
