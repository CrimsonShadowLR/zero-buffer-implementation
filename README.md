# Game Simulator Backend

High-frequency trading (HFT) grade backend for a risk-based gambling simulation game. Built with NestJS, WebSocket, and MessagePack binary protocol for maximum performance.

## Features

- **Binary Protocol**: MessagePack serialization for 40-60% smaller messages
- **Zero-Copy Design**: Optimized buffer handling and minimal allocations
- **WebSocket Server**: Real-time binary communication
- **Shared Memory**: In-memory state management with O(1) access
- **Cryptographic RNG**: Secure random number generation for fair gameplay
- **Horizontal Scalability**: Stateless design for multi-instance deployment
- **Type Safety**: Full TypeScript with strict mode
- **Comprehensive Tests**: Unit tests for all core services

## Quick Start

### Prerequisites

- Node.js 18+
- npm 8+

### Installation

```bash
npm install
```

### Development

```bash
# Start in watch mode (hot reload)
npm run start:dev

# Start in debug mode
npm run start:debug

# Standard start
npm start
```

Server will start on `http://localhost:3001` with WebSocket enabled.

### Building

```bash
# Build for production
npm run build

# Run production build
npm run start:prod
```

### Testing

```bash
# Run all tests
npm test

# Watch mode
npm run test:watch

# Coverage report
npm run test:cov

# E2E tests
npm run test:e2e
```

## Architecture

```
┌─────────────────────┐
│  WebSocket Gateway  │  Binary protocol (MessagePack)
└──────────┬──────────┘
           │
┌──────────▼──────────┐
│   Game Service      │  Business logic orchestration
└──────────┬──────────┘
           │
    ┏━━━━━━┻━━━━━━┓
    ┃              ┃
┌───▼────┐  ┌──────▼─────┐
│ Engine │  │   State    │  Zero-copy data structures
│Service │  │  Manager   │  Circular buffer history
└────────┘  └────────────┘
```

For detailed architecture documentation, see [ARCHITECTURE.md](./ARCHITECTURE.md).

## Game Mechanics

### Risk Levels

| Level | Multiplier | Win Probability | House Edge |
|-------|------------|-----------------|------------|
| Low | 1.5x | 70% | 5% |
| Medium | 2.0x | 50% | 0% |
| High | 3.0x | 33% | 1% |
| Max | 5.0x | 20% | 0% |

### Round Execution

1. Client sends bet amount and risk level
2. Server validates (balance, amount, risk)
3. Cryptographically secure RNG determines outcome
4. Payout calculated based on multiplier
5. State updated (balance, history, stats)
6. Response sent via binary protocol

## Binary Protocol

All communication uses MessagePack binary encoding over WebSocket.

### Example: Play Round

**Request:**
```typescript
{
  type: 1,              // PLAY_ROUND
  betAmount: 100,
  riskLevel: 0          // 0=low, 1=medium, 2=high, 3=max
}
```

**Response:**
```typescript
{
  type: 101,            // ROUND_RESULT
  roundId: 42,
  timestamp: 1708790400000,
  isWin: true,
  multiplier: 1.5,
  payout: 150,
  balanceAfter: 1050,
  stats: { ... }
}
```

For complete protocol specification, see [BINARY_PROTOCOL.md](./BINARY_PROTOCOL.md).

## Client Example

```typescript
import io from 'socket.io-client';
import { pack, unpack } from 'msgpackr';

const socket = io('http://localhost:3001', {
  transports: ['websocket']
});

socket.on('binary', (buffer) => {
  const message = unpack(Buffer.from(buffer));
  console.log('Received:', message);
});

// Play a round
const request = pack({
  type: 1,              // PLAY_ROUND
  betAmount: 100,
  riskLevel: 0          // LOW
});
socket.emit('binary', request);
```

## Performance

### Target Metrics

- **Throughput**: 50,000 rounds/second
- **Latency**: < 1ms average, < 5ms p99
- **Capacity**: 10,000 concurrent sessions
- **Memory**: ~1KB per active session

### Optimizations

- Pre-allocated random number buffers
- Circular buffer for history (no unbounded growth)
- Zero-copy buffer handling
- Reusable codec instances
- Map-based O(1) session lookups

## API Reference

### GameService

```typescript
// Initialize session
initializeSession(sessionId: string, initialBalance: number): GameState

// Execute round
playRound(sessionId: string, betAmount: number, riskLevel: RiskLevel): GameRound

// Get history
getHistory(sessionId: string, limit?: number): GameRound[]

// Get statistics
getStats(sessionId: string): GameStats | null

// Reset session
resetSession(sessionId: string, initialBalance: number): GameState

// Health check
healthCheck(): { status: string; activeSessions: number; timestamp: number }
```

## Environment Variables

```bash
PORT=3001                    # Server port
NODE_ENV=production          # Environment
LOG_LEVEL=info              # Logging level
```

## Project Structure

```
src/
├── main.ts                         # Bootstrap
├── app.module.ts                   # Root module
├── types/
│   └── game.types.ts              # Type definitions
├── utils/
│   └── binary-codec.ts            # MessagePack codec
├── game/
│   ├── game.module.ts             # Game module
│   ├── game.service.ts            # Orchestration
│   ├── game-engine.service.ts     # Core logic
│   └── *.spec.ts                  # Unit tests
├── shared-memory/
│   ├── game-state.manager.ts      # State management
│   └── *.spec.ts                  # Unit tests
└── websocket/
    ├── websocket.module.ts        # WebSocket module
    └── game.gateway.ts            # Binary gateway
```

## Development

### Adding Features

1. **New message type**: Add to `types/game.types.ts`
2. **Business logic**: Update `game.service.ts`
3. **Core logic**: Update `game-engine.service.ts`
4. **Gateway handler**: Add handler in `game.gateway.ts`
5. **Write tests**: Add unit tests

### Code Quality

```bash
# Lint
npm run lint

# Format
npm run format
```

### Debugging

```bash
# Start with debugger
npm run start:debug

# Attach to localhost:9229 with your IDE
```

## Deployment

### Production Checklist

- [ ] Enable WSS (secure WebSocket)
- [ ] Configure CORS whitelist
- [ ] Set up Redis for distributed state
- [ ] Implement rate limiting
- [ ] Configure logging aggregation
- [ ] Set up monitoring/alerting
- [ ] Load balancer with session affinity
- [ ] Health check endpoints
- [ ] Graceful shutdown

### Docker (Future)

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY dist ./dist
CMD ["node", "dist/main"]
```

## Monitoring

### Health Check

```bash
curl http://localhost:3001/health
```

### Metrics

- Active session count
- Rounds per second
- Average latency (p50, p95, p99)
- Error rate by code
- Memory usage
- WebSocket connections

## Security

- **RNG**: Cryptographically secure (crypto.randomBytes)
- **CORS**: Configurable origin whitelist
- **Validation**: Strict input validation
- **Rate Limiting**: Per-session limits (future)
- **WSS**: Secure WebSocket in production

## Troubleshooting

### WebSocket Connection Fails

- Check CORS configuration in `main.ts`
- Verify port is not blocked
- Ensure `transports: ['websocket']` on client

### High Memory Usage

- Check session cleanup is running
- Verify circular buffer (max 1000 rounds)
- Look for memory leaks in history

### Low Throughput

- Disable compression (`perMessageDeflate: false`)
- Check for blocking operations
- Optimize serialization

## Documentation

- [ARCHITECTURE.md](./ARCHITECTURE.md) - Detailed architecture guide
- [BINARY_PROTOCOL.md](./BINARY_PROTOCOL.md) - Protocol specification
- [Frontend Integration](../game-sim-fe/README.md) - Client integration

## Tech Stack

- **Framework**: NestJS 11.0.1
- **WebSocket**: @nestjs/websockets + socket.io
- **Serialization**: msgpackr (MessagePack)
- **Testing**: Jest + Supertest
- **Language**: TypeScript 5.7.3

## License

UNLICENSED - Private project

## Contributing

This is a demonstration project. For real projects:

1. Fork the repository
2. Create feature branch
3. Write tests
4. Submit pull request

## Support

For issues or questions:
- Check documentation
- Review test files for examples
- Open an issue

## Changelog

### v1.0.0 (2024-02-24)
- Initial HFT-grade implementation
- Binary protocol with MessagePack
- WebSocket gateway
- Zero-copy optimizations
- Comprehensive test suite
- Full documentation

## Acknowledgments

- NestJS team for excellent framework
- msgpackr for high-performance serialization
- Socket.IO for WebSocket abstraction
