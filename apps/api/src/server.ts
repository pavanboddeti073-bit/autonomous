import http from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import jwt from 'jsonwebtoken';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { log } from './utils/logger.js';
import { store } from './store/dataStore.js';

const app = createApp();

if (!process.env.VERCEL) {
  const server = http.createServer(app);

  const io = new SocketIOServer(server, {
    cors: {
      origin: env.CORS_ORIGIN.split(',').map((o) => o.trim()),
      credentials: true,
    },
  });

  app.set('io', io);

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token || typeof token !== 'string') {
      next(new Error('Authentication required'));
      return;
    }
    try {
      const payload = jwt.verify(token, env.JWT_SECRET) as { sub: string; role: string };
      socket.data.userId = payload.sub;
      socket.data.role = payload.role;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.data.userId as string;
    socket.join(`user:${userId}`);

    socket.on('conversation:join', (conversationId: string) => {
      const conv = store.conversations.find((c) => c.id === conversationId);
      if (conv && conv.memberIds.includes(userId)) {
        socket.join(`conv:${conversationId}`);
      }
    });

    socket.on('conversation:typing', (payload: { conversationId: string; isTyping: boolean }) => {
      const conv = store.conversations.find((c) => c.id === payload.conversationId);
      if (conv && conv.memberIds.includes(userId)) {
        socket.to(`conv:${payload.conversationId}`).emit('chat:typing', {
          conversationId: payload.conversationId,
          userId,
          isTyping: payload.isTyping,
        });
      }
    });
  });

  server.listen(env.PORT, () => {
    log('INFO', `ResQSwarm API listening on port ${env.PORT}`, {
      persistenceMode: env.isSupabaseConfigured ? 'supabase-postgres' : 'local-demo-store',
    });
  });

  const shutdown = (signal: string) => {
    log('INFO', `Received ${signal}, shutting down gracefully`);
    io.close();
    server.close(() => {
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

export default app;
