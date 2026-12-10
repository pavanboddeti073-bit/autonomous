import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { createPostSchema } from '@resqswarm/validation';
import type { CommunityPost } from '@resqswarm/shared-types';
import { authenticate, optionalAuth } from '../../middleware/auth.js';
import { store } from '../../store/dataStore.js';

export const communityRouter = Router();

communityRouter.get('/posts', optionalAuth, (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category : undefined;
  const filter = typeof req.query.filter === 'string' ? req.query.filter : undefined;

  let items = [...store.posts];
  if (category && category !== 'all') {
    items = items.filter((p) => p.category === category);
  }
  if (filter === 'emergency') {
    items = items.filter((p) => p.isEmergency || p.category === 'emergency');
  } else if (filter === 'food_water') {
    items = items.filter((p) => p.category === 'food_availability' || p.category === 'water_availability');
  } else if (filter === 'medical') {
    items = items.filter((p) => p.category === 'medical_assistance');
  } else if (filter === 'road') {
    items = items.filter((p) => p.category === 'road_conditions');
  } else if (filter === 'volunteer') {
    items = items.filter((p) => p.category === 'volunteer_activity');
  }

  items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  res.json({ success: true, data: items, meta: { total: items.length } });
});

communityRouter.get('/posts/:id', optionalAuth, (req, res) => {
  const post = store.posts.find((p) => p.id === req.params.id);
  if (!post) {
    res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Post not found' } });
    return;
  }
  const comments = store.comments.filter((c) => c.postId === post.id);
  res.json({ success: true, data: { post, comments } });
});

communityRouter.post('/posts', authenticate, (req, res) => {
  const parsed = createPostSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Invalid post data', details: parsed.error.flatten() },
    });
    return;
  }

  const now = new Date().toISOString();
  const post: CommunityPost = {
    id: uuidv4(),
    authorId: req.user!.id,
    authorName: req.user!.fullName,
    authorRole: req.user!.role,
    category: parsed.data.category,
    title: parsed.data.title,
    content: parsed.data.content,
    approximateLocation: parsed.data.approximateLocation,
    coordinates: parsed.data.coordinates,
    mediaUrls: parsed.data.mediaUrls,
    isEmergency: parsed.data.isEmergency || parsed.data.category === 'emergency',
    verificationStatus: req.user!.role === 'official' ? 'verified' : 'unverified',
    responseStatus: parsed.data.isEmergency ? 'Reported' : undefined,
    likesCount: 0,
    commentsCount: 0,
    flaggedCount: 0,
    isDemo: false,
    createdAt: now,
    updatedAt: now,
  };

  store.posts.unshift(post);
  res.status(201).json({ success: true, data: post });
});

communityRouter.post('/posts/:id/like', authenticate, (req, res) => {
  const post = store.posts.find((p) => p.id === req.params.id);
  if (!post) {
    res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Post not found' } });
    return;
  }
  let likes = store.postLikes.get(post.id);
  if (!likes) {
    likes = new Set<string>();
    store.postLikes.set(post.id, likes);
  }
  if (likes.has(req.user!.id)) {
    likes.delete(req.user!.id);
    post.likesCount = Math.max(0, post.likesCount - 1);
  } else {
    likes.add(req.user!.id);
    post.likesCount += 1;
  }
  res.json({ success: true, data: { likesCount: post.likesCount, liked: likes.has(req.user!.id) } });
});

communityRouter.post('/posts/:id/comments', authenticate, (req, res) => {
  const post = store.posts.find((p) => p.id === req.params.id);
  if (!post) {
    res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Post not found' } });
    return;
  }
  const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
  if (!content) {
    res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Comment content is required' } });
    return;
  }
  const comment = {
    id: uuidv4(),
    postId: post.id,
    authorId: req.user!.id,
    authorName: req.user!.fullName,
    content,
    createdAt: new Date().toISOString(),
  };
  store.comments.push(comment);
  post.commentsCount += 1;
  res.status(201).json({ success: true, data: comment });
});

communityRouter.post('/posts/:id/flag', authenticate, (req, res) => {
  const post = store.posts.find((p) => p.id === req.params.id);
  if (!post) {
    res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Post not found' } });
    return;
  }
  post.flaggedCount += 1;
  store.addAuditLog(req.user!.id, 'POST_FLAGGED', 'community_post', post.id, {
    reason: req.body?.reason ?? 'misleading_content',
  });
  res.json({ success: true, data: { flaggedCount: post.flaggedCount } });
});

communityRouter.delete('/posts/:id', authenticate, (req, res) => {
  const idx = store.posts.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Post not found' } });
    return;
  }
  const post = store.posts[idx];
  if (post.authorId !== req.user!.id && req.user!.role !== 'admin' && req.user!.role !== 'official') {
    res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Cannot delete another user post' } });
    return;
  }
  store.posts.splice(idx, 1);
  res.json({ success: true, data: { deleted: true } });
});
