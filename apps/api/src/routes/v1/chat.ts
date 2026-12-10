import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { sendMessageSchema } from '@resqswarm/validation';
import type { ChatMessage, Conversation } from '@resqswarm/shared-types';
import { authenticate } from '../../middleware/auth.js';
import { store } from '../../store/dataStore.js';

export const chatRouter = Router();

chatRouter.get('/conversations', authenticate, (req, res) => {
  const userId = req.user!.id;
  const mine = store.conversations.filter((c) => c.memberIds.includes(userId));
  res.json({ success: true, data: mine });
});

chatRouter.post('/conversations', authenticate, (req, res) => {
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : 'Coordination Chat';
  const type = req.body?.type ?? 'group';
  const memberIds: string[] = Array.isArray(req.body?.memberIds) ? req.body.memberIds : [];
  if (!memberIds.includes(req.user!.id)) {
    memberIds.push(req.user!.id);
  }

  const conv: Conversation = {
    id: uuidv4(),
    title,
    type,
    incidentId: typeof req.body?.incidentId === 'string' ? req.body.incidentId : undefined,
    memberIds,
    lastMessageAt: new Date().toISOString(),
  };
  store.conversations.unshift(conv);
  res.status(201).json({ success: true, data: conv });
});

chatRouter.get('/conversations/:id/messages', authenticate, (req, res) => {
  const conv = store.conversations.find((c) => c.id === req.params.id);
  if (!conv) {
    res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Conversation not found' } });
    return;
  }
  if (!conv.memberIds.includes(req.user!.id)) {
    res.status(403).json({
      success: false,
      error: { code: 'FORBIDDEN', message: 'You are not a member of this conversation' },
    });
    return;
  }
  const msgs = store.messages.filter((m) => m.conversationId === conv.id);
  res.json({ success: true, data: { conversation: conv, messages: msgs } });
});

chatRouter.post('/conversations/:id/messages', authenticate, (req, res) => {
  const conv = store.conversations.find((c) => c.id === req.params.id);
  if (!conv) {
    res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Conversation not found' } });
    return;
  }
  if (!conv.memberIds.includes(req.user!.id)) {
    res.status(403).json({
      success: false,
      error: { code: 'FORBIDDEN', message: 'You are not a member of this conversation' },
    });
    return;
  }

  const parsed = sendMessageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Invalid message payload' },
    });
    return;
  }

  const msg: ChatMessage = {
    id: uuidv4(),
    conversationId: conv.id,
    senderId: req.user!.id,
    senderName: req.user!.fullName,
    content: parsed.data.content,
    attachmentUrl: parsed.data.attachmentUrl,
    deliveryState: 'sent',
    createdAt: new Date().toISOString(),
  };
  store.messages.push(msg);
  conv.lastMessageAt = msg.createdAt;

  const io = req.app.get('io');
  if (io) {
    io.to(`conv:${conv.id}`).emit('chat:message', msg);
  }

  res.status(201).json({ success: true, data: msg });
});
