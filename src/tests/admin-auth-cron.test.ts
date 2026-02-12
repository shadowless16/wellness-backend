import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock Supabase Admin
vi.mock('@/lib/supabase/admin', () => ({
  supabaseAdmin: {
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      update: vi.fn().mockReturnThis(),
      upsert: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: null, error: null }),
    })),
  },
}));

describe('Admin API - RBAC', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('POST /api/admin/course', () => {
    it('should reject requests without userId', async () => {
      const { POST } = await import('@/app/api/admin/course/route');
      
      const request = new Request('http://localhost:3000/api/admin/course', {
        method: 'POST',
        body: JSON.stringify({ title: 'New Course' }),
        headers: { 'Content-Type': 'application/json' },
      });
      
      const response = await POST(request);
      const data = await response.json();
      
      expect(response.status).toBe(400);
    });

    it('should reject non-admin users', async () => {
      const { supabaseAdmin } = await import('@/lib/supabase/admin');
      
      // Mock learner role
      vi.mocked(supabaseAdmin.from).mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { role: 'learner' },
          error: null,
        }),
      } as any);

      const { POST } = await import('@/app/api/admin/course/route');
      
      const request = new Request('http://localhost:3000/api/admin/course', {
        method: 'POST',
        body: JSON.stringify({ userId: 'user-123', title: 'New Course' }),
        headers: { 'Content-Type': 'application/json' },
      });
      
      const response = await POST(request);
      expect(response.status).toBe(403);
    });
  });

  describe('POST /api/admin/module', () => {
    it('should reject requests with missing fields', async () => {
      const { POST } = await import('@/app/api/admin/module/route');
      
      const request = new Request('http://localhost:3000/api/admin/module', {
        method: 'POST',
        body: JSON.stringify({ userId: 'user-123' }),
        headers: { 'Content-Type': 'application/json' },
      });
      
      const response = await POST(request);
      const data = await response.json();
      
      expect(response.status).toBe(400);
    });
  });
});

describe('Auth API', () => {
  describe('POST /api/auth/onboarding', () => {
    it('should reject requests without userId', async () => {
      const { POST } = await import('@/app/api/auth/onboarding/route');
      
      const request = new Request('http://localhost:3000/api/auth/onboarding', {
        method: 'POST',
        body: JSON.stringify({ email: 'test@example.com' }),
        headers: { 'Content-Type': 'application/json' },
      });
      
      const response = await POST(request);
      const data = await response.json();
      
      expect(response.status).toBe(400);
    });
  });
});

describe('Cron API', () => {
  describe('GET /api/cron/reminders', () => {
    it('should reject unauthorized requests', async () => {
      const { GET } = await import('@/app/api/cron/reminders/route');
      
      const request = new Request('http://localhost:3000/api/cron/reminders');
      
      const response = await GET(request);
      expect(response.status).toBe(401);
    });
  });
});
