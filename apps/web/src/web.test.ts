import { describe, expect, it } from 'vitest';
import { createIncidentSchema, registerSchema } from '@resqswarm/validation';

describe('ResQSwarm Shared Validation & Offline State', () => {
  it('validates multilingual emergency incident payload without requiring GPS', () => {
    const result = createIncidentSchema.safeParse({
      title: 'Flooded Street',
      description: 'మా వీధిలో నీరు చేరింది',
      originalLanguage: 'te',
      category: 'flood',
      locationLabel: 'Village A',
    });
    expect(result.success).toBe(true);
  });

  it('validates registration schema', () => {
    const result = registerSchema.safeParse({
      email: 'user@example.com',
      password: 'Password123!',
      fullName: 'Test Citizen',
      requestedRole: 'citizen',
      preferredLanguage: 'en',
    });
    expect(result.success).toBe(true);
  });
});
