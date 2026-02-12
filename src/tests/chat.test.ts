import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock Supabase Admin
vi.mock('@/lib/supabase/admin', () => ({
  supabaseAdmin: {
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      update: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: null, error: null }),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      contains: vi.fn().mockReturnThis(),
    })),
  },
}));

describe('Chat API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('POST /api/chat/create-room', () => {
    it('should reject requests without userId or targetUserId', async () => {
      const { POST } = await import('@/app/api/chat/create-room/route');
      
      const request = new Request('http://localhost:3000/api/chat/create-room', {
        method: 'POST',
        body: JSON.stringify({ userId: 'user-123' }),
        headers: { 'Content-Type': 'application/json' },
      });
      
      const response = await POST(request);
      const data = await response.json();
      
      expect(response.status).toBe(400);
      expect(data.success).toBe(false);
    });
  });

  describe('POST /api/chat/send', () => {
    it('should reject messages without roomId', async () => {
      const { POST } = await import('@/app/api/chat/send/route');
      
      const request = new Request('http://localhost:3000/api/chat/send', {
        method: 'POST',
        body: JSON.stringify({ userId: 'user-123', content: 'Hello!' }),
        headers: { 'Content-Type': 'application/json' },
      });
      
      const response = await POST(request);
      const data = await response.json();
      
      expect(response.status).toBe(400);
    });

    it('should reject unauthorized users', async () => {
      const { supabaseAdmin } = await import('@/lib/supabase/admin');
      
      // Mock room that doesn't include the user
      vi.mocked(supabaseAdmin.from).mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { participant_ids: ['other-user'] },
          error: null,
        }),
      } as any);

      const { POST } = await import('@/app/api/chat/send/route');
      
      const request = new Request('http://localhost:3000/api/chat/send', {
        method: 'POST',
        body: JSON.stringify({
          userId: 'user-123',
          roomId: 'room-456',
          content: 'Hello!',
        }),
        headers: { 'Content-Type': 'application/json' },
      });
      
      const response = await POST(request);
      expect(response.status).toBe(403);
    });
  });

  describe('GET /api/chat/rooms', () => {
    it('should reject requests without userId', async () => {
      const { GET } = await import('@/app/api/chat/rooms/route');
      
      const request = new Request('http://localhost:3000/api/chat/rooms');
      
      const response = await GET(request);
      const data = await response.json();
      
      expect(response.status).toBe(400);
    });
  });

  describe('GET /api/chat/history', () => {
    it('should reject requests without roomId and userId', async () => {
      const { GET } = await import('@/app/api/chat/history/route');
      
      const request = new Request('http://localhost:3000/api/chat/history');
      
      const response = await GET(request);
      const data = await response.json();
      
      expect(response.status).toBe(400);
    });
  });
});
