import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock Supabase Admin
vi.mock('@/lib/supabase/admin', () => ({
  supabaseAdmin: {
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: null, error: null }),
    })),
  },
}));

describe('Coaching & Booking API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('GET /api/coaching/slots', () => {
    it('should reject requests without coachId', async () => {
      const { GET } = await import('@/app/api/coaching/slots/route');
      
      const request = new Request('http://localhost:3000/api/coaching/slots');
      
      const response = await GET(request);
      const data = await response.json();
      
      expect(response.status).toBe(400);
      expect(data.error).toContain('coachId');
    });

    it('should return available slots for a coach', async () => {
      const { GET } = await import('@/app/api/coaching/slots/route');
      
      const request = new Request('http://localhost:3000/api/coaching/slots?coachId=coach-123');
      
      const response = await GET(request);
      const data = await response.json();
      
      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(Array.isArray(data.data)).toBe(true);
      expect(data.data.length).toBeGreaterThan(0);
    });
  });

  describe('POST /api/coaching/book', () => {
    it('should reject requests with missing fields', async () => {
      const { POST } = await import('@/app/api/coaching/book/route');
      
      const request = new Request('http://localhost:3000/api/coaching/book', {
        method: 'POST',
        body: JSON.stringify({ coachId: 'coach-123' }),
        headers: { 'Content-Type': 'application/json' },
      });
      
      const response = await POST(request);
      const data = await response.json();
      
      expect(response.status).toBe(400);
    });
  });
});

describe('Video Token API', () => {
  describe('POST /api/video/token', () => {
    it('should return a mock token when Agora credentials are missing', async () => {
      const { POST } = await import('@/app/api/video/token/route');
      
      const request = new Request('http://localhost:3000/api/video/token', {
        method: 'POST',
        body: JSON.stringify({ channelName: 'test-channel' }),
        headers: { 'Content-Type': 'application/json' },
      });
      
      const response = await POST(request);
      const data = await response.json();
      
      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.data.token).toContain('mock_token');
      expect(data.data.channelName).toBe('test-channel');
    });
  });
});

describe('Quiz API', () => {
  describe('POST /api/lms/quiz/submit', () => {
    it('should reject requests with missing fields', async () => {
      const { POST } = await import('@/app/api/lms/quiz/submit/route');
      
      const request = new Request('http://localhost:3000/api/lms/quiz/submit', {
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
