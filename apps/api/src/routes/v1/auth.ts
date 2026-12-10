import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { loginSchema, registerSchema } from '@resqswarm/validation';
import type { UserRole } from '@resqswarm/shared-types';
import { authenticate, SENSITIVE_ROLES, signToken } from '../../middleware/auth.js';
import { store, type StoredUser } from '../../store/dataStore.js';

export const authRouter = Router();

authRouter.post('/auth/register', (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Invalid registration input', details: parsed.error.flatten() },
    });
    return;
  }

  const { email, password, fullName, requestedRole, preferredLanguage, locationLabel } = parsed.data;
  const existing = Array.from(store.users.values()).find(
    (u) => u.email.toLowerCase() === email.toLowerCase()
  );
  if (existing) {
    res.status(409).json({
      success: false,
      error: { code: 'EMAIL_EXISTS', message: 'Email is already registered' },
    });
    return;
  }

  const isSensitive = SENSITIVE_ROLES.includes(requestedRole as UserRole);
  const assignedRole: UserRole = isSensitive ? 'citizen' : (requestedRole as UserRole);
  const now = new Date().toISOString();
  const id = uuidv4();

  const newUser: StoredUser = {
    id,
    email,
    fullName,
    role: assignedRole,
    requestedRole: isSensitive ? (requestedRole as UserRole) : undefined,
    verificationStatus: isSensitive ? 'pending' : 'verified',
    accountStatus: 'active',
    locationLabel,
    preferredLanguage,
    isDemo: false,
    createdAt: now,
    updatedAt: now,
    passwordHash: bcrypt.hashSync(password, 8),
  };

  store.users.set(id, newUser);

  if (isSensitive) {
    store.roleVerifications.push({
      id: uuidv4(),
      userId: id,
      email,
      fullName,
      requestedRole: requestedRole as UserRole,
      status: 'pending',
      evidenceSummary: 'Self-requested during registration; awaiting admin verification.',
      createdAt: now,
    });
  }

  store.addAuditLog(id, 'USER_REGISTERED', 'profile', id, {
    assignedRole,
    requestedRole,
    verificationRequired: isSensitive,
  });

  const token = signToken({ id, email, role: assignedRole, fullName });
  const { passwordHash: _, ...safeUser } = newUser;

  res.status(201).json({
    success: true,
    data: {
      token,
      user: safeUser,
      verificationNotice: isSensitive
        ? `Requested role '${requestedRole}' requires administrator verification. Active role is 'citizen' until approved.`
        : undefined,
    },
  });
});

authRouter.post('/auth/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Invalid login credentials' },
    });
    return;
  }

  const { email, password } = parsed.data;
  const user = Array.from(store.users.values()).find(
    (u) => u.email.toLowerCase() === email.toLowerCase()
  );

  if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
    res.status(401).json({
      success: false,
      error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' },
    });
    return;
  }

  const token = signToken({
    id: user.id,
    email: user.email,
    role: user.role,
    fullName: user.fullName,
  });
  const { passwordHash: _, ...safeUser } = user;

  res.json({
    success: true,
    data: { token, user: safeUser },
  });
});

authRouter.get('/auth/me', authenticate, (req, res) => {
  const user = store.users.get(req.user!.id);
  if (!user) {
    res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'User profile not found' },
    });
    return;
  }
  const { passwordHash: _, ...safeUser } = user;
  res.json({ success: true, data: safeUser });
});

authRouter.post('/auth/reset-password', (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
  if (!email) {
    res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Email is required' },
    });
    return;
  }
  // Safe non-enumerating response
  res.json({
    success: true,
    data: {
      message: 'If an account matches that email, a password reset instruction has been recorded.',
    },
  });
});

authRouter.patch('/profiles/me', authenticate, (req, res) => {
  const user = store.users.get(req.user!.id);
  if (!user) {
    res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Profile not found' },
    });
    return;
  }
  if (typeof req.body.fullName === 'string' && req.body.fullName.trim().length >= 2) {
    user.fullName = req.body.fullName.trim();
  }
  if (typeof req.body.locationLabel === 'string') {
    user.locationLabel = req.body.locationLabel.trim();
  }
  if (req.body.preferredLanguage && ['en', 'te', 'hi'].includes(req.body.preferredLanguage)) {
    user.preferredLanguage = req.body.preferredLanguage;
  }
  user.updatedAt = new Date().toISOString();
  const { passwordHash: _, ...safeUser } = user;
  res.json({ success: true, data: safeUser });
});
