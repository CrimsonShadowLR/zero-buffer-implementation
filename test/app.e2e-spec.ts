import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { WsAdapter } from '@nestjs/platform-ws';
import * as WebSocket from 'ws';
import { pack, unpack } from 'msgpackr';
import { AppModule } from './../src/app.module';

const WS_URL = 'ws://localhost:3001';

const MessageType = {
  PLAY_ROUND: 1,
  RESET_GAME: 4,
  ROUND_RESULT: 101,
  ERROR: 104,
  STATE_UPDATE: 105,
} as const;

const ErrorCode = {
  INVALID_MESSAGE: 1000,
  INVALID_BET_AMOUNT: 1001,
  INSUFFICIENT_BALANCE: 1002,
  INVALID_RISK_LEVEL: 1003,
  INTERNAL_ERROR: 5000,
} as const;

function connect(): Promise<WebSocket> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(WS_URL);
    ws.once('open', () => resolve(ws));
    ws.once('error', reject);
  });
}

function nextMessage(ws: WebSocket, timeoutMs = 3000): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`No message received within ${timeoutMs}ms`)),
      timeoutMs,
    );
    ws.once('message', (data: WebSocket.RawData) => {
      clearTimeout(timer);
      try {
        resolve(unpack(data as Buffer) as Record<string, unknown>);
      } catch (err) {
        reject(err);
      }
    });
    ws.once('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

function send(ws: WebSocket, payload: Record<string, unknown>): void {
  ws.send(pack(payload));
}

describe('GameGateway (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useWebSocketAdapter(new WsAdapter(app));
    await app.listen(3001);
  });

  afterAll(async () => {
    await app.close();
  });

  it('connects and receives no message on connect', async () => {
    const ws = await connect();
    // The server does not emit any message on connect; just verify the connection opens.
    expect(ws.readyState).toBe(WebSocket.OPEN);
    ws.close();
  });

  it('RESET_GAME returns STATE_UPDATE with correct balance', async () => {
    const ws = await connect();
    const initialBalance = 100000;

    send(ws, { type: MessageType.RESET_GAME, initialBalance });

    const msg = await nextMessage(ws);
    expect(msg.type).toBe(MessageType.STATE_UPDATE);
    expect(msg.balance).toBe(initialBalance);
    expect(msg.roundCount).toBe(0);

    ws.close();
  });

  it('PLAY_ROUND after RESET_GAME returns ROUND_RESULT', async () => {
    const ws = await connect();

    send(ws, { type: MessageType.RESET_GAME, initialBalance: 100000 });
    await nextMessage(ws); // consume STATE_UPDATE

    send(ws, { type: MessageType.PLAY_ROUND, betAmount: 1000, riskLevel: 0 });

    const msg = await nextMessage(ws);
    expect(msg.type).toBe(MessageType.ROUND_RESULT);
    expect(typeof msg.isWin).toBe('boolean');
    expect(typeof msg.multiplier).toBe('number');
    expect(typeof msg.payout).toBe('number');
    expect(typeof msg.balanceAfter).toBe('number');
    expect(msg.stats).toBeDefined();

    ws.close();
  });

  it('PLAY_ROUND with zero balance returns INSUFFICIENT_BALANCE error', async () => {
    const ws = await connect();

    // Session starts with balance 0 — playing without resetting first triggers the error.
    send(ws, { type: MessageType.PLAY_ROUND, betAmount: 1000, riskLevel: 0 });

    const msg = await nextMessage(ws);
    expect(msg.type).toBe(MessageType.ERROR);
    expect(msg.code).toBe(ErrorCode.INSUFFICIENT_BALANCE);

    ws.close();
  });

  it('PLAY_ROUND with invalid bet amount returns INVALID_BET_AMOUNT error', async () => {
    const ws = await connect();

    send(ws, { type: MessageType.RESET_GAME, initialBalance: 100000 });
    await nextMessage(ws); // consume STATE_UPDATE

    send(ws, { type: MessageType.PLAY_ROUND, betAmount: -500, riskLevel: 0 });

    const msg = await nextMessage(ws);
    expect(msg.type).toBe(MessageType.ERROR);
    expect(msg.code).toBe(ErrorCode.INVALID_BET_AMOUNT);

    ws.close();
  });

  it('PLAY_ROUND with invalid risk level returns INVALID_RISK_LEVEL error', async () => {
    const ws = await connect();

    send(ws, { type: MessageType.RESET_GAME, initialBalance: 100000 });
    await nextMessage(ws); // consume STATE_UPDATE

    send(ws, { type: MessageType.PLAY_ROUND, betAmount: 1000, riskLevel: 99 });

    const msg = await nextMessage(ws);
    expect(msg.type).toBe(MessageType.ERROR);
    expect(msg.code).toBe(ErrorCode.INVALID_RISK_LEVEL);

    ws.close();
  });

  it('malformed (non-binary) frame is silently dropped', async () => {
    const ws = await connect();

    send(ws, { type: MessageType.RESET_GAME, initialBalance: 100000 });
    await nextMessage(ws); // consume STATE_UPDATE

    // Send a text frame — the gateway guard drops it without responding.
    ws.send('this is a text frame');

    // Follow up with a valid message to verify the connection is still alive.
    send(ws, { type: MessageType.PLAY_ROUND, betAmount: 1000, riskLevel: 1 });
    const msg = await nextMessage(ws);
    expect(msg.type).toBe(MessageType.ROUND_RESULT);

    ws.close();
  });

  it('unknown message type returns INVALID_MESSAGE error', async () => {
    const ws = await connect();

    send(ws, { type: 999 });

    const msg = await nextMessage(ws);
    expect(msg.type).toBe(MessageType.ERROR);
    expect(msg.code).toBe(ErrorCode.INVALID_MESSAGE);

    ws.close();
  });
});
