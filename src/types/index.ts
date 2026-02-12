// =====================================================
// 1. ENUMS
// =====================================================

export type UserRole = 'super_admin' | 'org_admin' | 'coach' | 'learner';
export type UserStatus = 'active' | 'banned' | 'suspended';
export type OrgRole = 'owner' | 'admin' | 'employee';
export type ChatRoomType = 'coaching' | 'support' | 'ai_coach';
export type AppointmentStatus = 'pending' | 'confirmed' | 'cancelled';

// =====================================================
// 2. IDENTITY DOMAIN (Hub-and-Spoke Model)
// =====================================================

/**
 * HUB: Central identity table - every user has exactly one row
 */
export interface Profile {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
  phone_number: string | null;
  // Verification fields (synced from auth.users)
  is_email_verified: boolean;
  is_phone_verified: boolean;
  // Account status
  status: UserStatus;
  last_login: string | null;
  // Legacy role (prefer extension tables for details)
  role: UserRole;
  is_verified: boolean;
  // Wellness tracking
  current_streak: number;
  last_log_date: string | null;
  notification_settings: {
    daily_reminder: boolean;
  };
  ai_message_count: number;
  onboarding_data: Record<string, string | number | boolean | string[]> | null; // JSONB storage for learner preferences
  created_at: string;
  updated_at: string;
}

/**
 * SPOKE: Coach-specific details (only coaches have a row here)
 */
export interface CoachDetails {
  user_id: string;
  bio: string | null;
  specialties: string[];
  verification_docs: Record<string, string>[];
  is_approved: boolean;
  calendly_link: string | null;
  commission_rate: number;
  created_at: string;
  updated_at: string;
}

/**
 * SPOKE: Admin permissions (granular control for super_admin users)
 */
export interface AdminPermissions {
  user_id: string;
  can_approve_coaches: boolean;
  can_refund_payments: boolean;
  can_access_logs: boolean;
  can_manage_orgs: boolean;
  can_ban_users: boolean;
  created_at: string;
  updated_at: string;
}

/**
 * Organization entity
 */
export interface Organization {
  id: string;
  name: string;
  domain_slug: string;
  max_seats: number;
  logo_url: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * SPOKE: Organization membership (a user can belong to multiple orgs)
 */
export interface OrgMember {
  id: string;
  org_id: string;
  user_id: string;
  org_role: OrgRole;
  department: string | null;
  job_title: string | null;
  joined_at: string;
  created_at: string;
}

// =====================================================
// 3. WELLNESS DOMAIN
// =====================================================

export interface MoodLog {
  id: string;
  user_id: string;
  mood_score: number; // 1-10
  feelings: string[];
  note: string | null;
  logged_at: string;
}

export interface Journal {
  id: string;
  user_id: string;
  title: string;
  content_encrypted: string;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface Habit {
  id: string;
  user_id: string;
  title: string;
  frequency: 'daily' | 'weekly';
  reminder_time: string | null;
  created_at: string;
}

// =====================================================
// 4. LMS DOMAIN
// =====================================================

export interface Course {
  id: string;
  title: string;
  thumbnail_url: string | null;
  difficulty: 'beginner' | 'advanced';
  price: number;
  published: boolean;
  created_at: string;
  updated_at: string;
}

export interface Module {
  id: string;
  course_id: string;
  title: string;
  sequence_order: number;
  created_at: string;
}

export interface Lesson {
  id: string;
  module_id: string;
  title: string;
  type: 'video' | 'quiz' | 'audio';
  media_url: string | null;
  duration_sec: number | null;
  created_at: string;
}

export interface Enrollment {
  id: string;
  user_id: string;
  course_id: string;
  status: 'active' | 'completed';
  enrolled_at: string;
}

export interface Progress {
  id: string;
  enrollment_id: string;
  lesson_id: string;
  is_completed: boolean;
  watch_time_sec: number;
  updated_at: string;
}

export interface QuizSubmission {
  id: string;
  user_id: string;
  lesson_id: string;
  score: number;
  answers: Record<string, string>;
  created_at: string;
}

// =====================================================
// 5. GAMIFICATION DOMAIN
// =====================================================

export interface Badge {
  id: string;
  name: string;
  code: string;
  description: string | null;
  image_url: string | null;
  created_at: string;
}

export interface UserBadge {
  id: string;
  user_id: string;
  badge_id: string;
  earned_at: string;
}

// =====================================================
// 6. CHAT DOMAIN
// =====================================================

export interface ChatRoom {
  id: string;
  participant_ids: string[];
  type: ChatRoomType;
  last_message_at: string;
  created_at: string;
}

export interface ChatMessage {
  id: string;
  room_id: string;
  sender_id: string;
  content: string;
  is_read: boolean;
  created_at: string;
}

// =====================================================
// 7. BOOKING DOMAIN
// =====================================================

export interface Appointment {
  id: string;
  coach_id: string;
  learner_id: string;
  start_time: string;
  status: AppointmentStatus;
  meet_link: string | null;
  created_at: string;
  updated_at: string;
}

export interface Review {
  id: string;
  coach_id: string;
  learner_id: string;
  appointment_id: string | null;
  rating: number; // 1-5
  comment: string | null;
  created_at: string;
  updated_at: string;
}

// =====================================================
// 8. PAYMENTS DOMAIN
// =====================================================

export interface Subscription {
  id: string;
  user_id: string | null;
  org_id: string | null;
  plan_id: string;
  status: string;
  current_period_end: string | null;
  created_at: string;
}

export interface Transaction {
  id: string;
  user_id: string | null;
  amount: number;
  currency: string;
  reference: string;
  status: string;
  created_at: string;
}

// =====================================================
// 9. API RESPONSE WRAPPER
// =====================================================

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

// =====================================================
// 10. COACH SYSTEM EXTENDED TYPES
// =====================================================

export interface CoachAvailability {
  id: string;
  coach_id: string;
  day_of_week: number; // 0=Mon, 6=Sun
  start_time: string;  // HH:MM format
  end_time: string;    // HH:MM format
  is_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface CoachNotificationSettings {
  coach_id: string;
  email_notifications: boolean;
  push_notifications: boolean;
  session_reminders: boolean;
  marketing_emails: boolean;
  public_profile: boolean;
  updated_at: string;
}

export interface CoachDashboardStats {
  totalSessions: number;
  activeLearners: number;
  averageRating: number;
  totalEarnings: number;
  upcomingSessions: number;
  recentReviews: ReviewWithLearner[];
}

export interface ReviewWithLearner extends Review {
  learner?: {
    full_name: string;
    avatar_url: string | null;
  };
}

export interface CoachEarnings {
  totalEarnings: number;
  thisMonth: number;
  sessionsCompleted: number;
  commissionRate: number;
  pendingPayout: number;
}

export interface ChatRoomWithParticipants {
  id: string;
  participant_ids: string[];
  type: ChatRoomType;
  last_message_at: string;
  created_at: string;
  last_message_content: string | null;
  participants: Array<{
    id: string;
    full_name: string;
    avatar_url: string | null;
  }>;
}

export interface AppointmentWithProfiles extends Appointment {
  coach: {
    id: string;
    full_name: string;
    avatar_url: string | null;
    email: string;
  };
  learner: {
    id: string;
    full_name: string;
    avatar_url: string | null;
    email: string;
  };
}

export interface PendingCoachApplication extends CoachDetails {
  profiles: {
    id: string;
    full_name: string;
    email: string;
    avatar_url: string | null;
    created_at: string;
  };
}
