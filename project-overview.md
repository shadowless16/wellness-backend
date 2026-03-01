# Winbox Wellness Platform - Project Overview

## High-Level Architecture
The project follows a **Service-Based Architecture** using a **Backend-for-Frontend (BFF)** pattern.

- **Frontend:** Next.js (App Router) client application.
- **Backend:** Next.js API Routes/Server Actions act as the central logic layer.
- **Infrastructure:** Supabase acts as the Identity Provider, PostgreSQL Database, and Realtime Engine.

## Core Principles
1. **Strict Separation of Concerns:** Supabase handles Authentication, Realtime subscriptions, and acts as the database.
2. **No Client-Side CRUD:** Direct database writes (INSERT/UPDATE/DELETE) from the frontend are prohibited. All CRUD operations and business logic are routed through the Next.js backend.
3. **Logic Layer:** The Next.js backend validates data, enforces business rules, and communicates securely with the Supabase database using the **Supabase Admin SDK** (bypassing RLS where necessary).

## Database Schema Highlights
The database structure relies on relational tables mapped to specific domains:
- **Identity & Multi-Tenancy:** `profiles` (extends `auth.users`), `organizations` (B2B clients), `organization_members`.
- **Wellness & Behavior:** `mood_logs`, `journals`, `habits`, `habit_logs`. Designed with offline sync capability.
- **LMS (Learning Management System):** `courses`, `modules`, `lessons` (videos/audio/text), `enrollments`, `lesson_progress`. Media is stored via Cloudflare R2/Stream.
- **Payments & Gamification:** `subscriptions`, `transactions`, `badges`, `user_points`. Integrations with payment gateways (e.g., Paystack/Stripe).

## Key Features & Implementations
- **Offline Synchronization:** The application supports offline capabilities (e.g., mood logging on a mobile app). When reconnected, data is synced in bulk via dedicated endpoints (e.g., `/api/wellness/sync`) using conflict resolution strategies.
- **Secure Media Uploads:** Media files are uploaded directly to Cloudflare R2/Stream via **Presigned URLs** requested from the backend, avoiding heavy uploads through the Next.js server.
- **Webhook Integrations:** Payment events (like successful charges or past-due subscriptions) trigger backend webhooks to update user roles and access rights accordingly.
