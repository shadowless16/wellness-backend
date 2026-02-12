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
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      contains: vi.fn().mockReturnThis(),
    })),
  },
}));

describe('Wellness API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('POST /api/wellness/log', () => {
    it('should reject requests without userId', async () => {
      const { POST } = await import('@/app/api/wellness/log/route');
      
      const request = new Request('http://localhost:3000/api/wellness/log', {
        method: 'POST',
        body: JSON.stringify({ moodScore: 7 }),
        headers: { 'Content-Type': 'application/json' },
      });
      
      const response = await POST(request);
      const data = await response.json();
      
      expect(response.status).toBe(400);
      expect(data.success).toBe(false);
    });

    it('should accept valid mood log requests', async () => {
      const { supabaseAdmin } = await import('@/lib/supabase/admin');
      
      // Mock successful profile fetch
      vi.mocked(supabaseAdmin.from).mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { id: 'user-123', current_streak: 5, last_log_date: null },
          error: null,
        }),
        insert: vi.fn().mockReturnThis(),
        update: vi.fn().mockReturnThis(),
        upsert: vi.fn().mockReturnThis(),
      } as any);

      const { POST } = await import('@/app/api/wellness/log/route');
      
      const request = new Request('http://localhost:3000/api/wellness/log', {
        method: 'POST',
        body: JSON.stringify({
          userId: 'user-123',
          moodScore: 7,
          feelings: ['happy', 'calm'],
        }),
        headers: { 'Content-Type': 'application/json' },
      });
      
      const response = await POST(request);
      expect(response.status).toBeLessThan(500);
    });
  });

  describe('POST /api/wellness/sync', () => {
    it('should reject requests without entries array', async () => {
      const { POST } = await import('@/app/api/wellness/sync/route');
      
      const request = new Request('http://localhost:3000/api/wellness/sync', {
        method: 'POST',
        body: JSON.stringify({ userId: 'user-123' }),
        headers: { 'Content-Type': 'application/json' },
      });
      
      const response = await POST(request);
      const data = await response.json();
      
      expect(response.status).toBe(400);
      expect(data.error).toContain('entries');
    });
  });
});
