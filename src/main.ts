import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Logger } from '@nestjs/common';
import { WsAdapter } from '@nestjs/platform-ws';

const logger = new Logger('Bootstrap');

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn', 'log', 'debug'],
  });

  // Enable CORS for frontend
  const allowedOrigins = [
    'http://localhost:3000',
    'https://leandrolazo.vercel.app',
  ];
  if (process.env.FRONTEND_URL) {
    allowedOrigins.push(process.env.FRONTEND_URL);
  }
  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
  });

  app.useWebSocketAdapter(new WsAdapter(app));

  const port = process.env.PORT ?? 3001; // Use 3001 to avoid conflict with frontend
  await app.listen(port);

  logger.log(`Game Simulator Backend running on port ${port}`);
  logger.log(`WebSocket server ready for connections`);
  logger.log(`Binary protocol (MessagePack) enabled`);

  const shutdown = async (signal: string) => {
    logger.log(`Received ${signal}, shutting down gracefully`);
    await app.close();
    process.exit(0);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

bootstrap().catch((error) => {
  logger.error('Failed to start application', error);
  process.exit(1);
});
