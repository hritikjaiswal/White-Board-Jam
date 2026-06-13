# Collaborative Whiteboard

A real-time collaborative whiteboard built with **Laravel 12 + Reverb + PostgreSQL** and **React + Konva**.

Multiple authenticated users can create boards, share invite links, and draw together with role-based access (owner, editor, viewer).

> **Full documentation:** See [PROJECT_SUMMARY.md](./PROJECT_SUMMARY.md) for architecture, flows, API reference, and implementation details.

## Tech Stack

| Layer | Tools |
|-------|-------|
| Backend | Laravel 12, PHP 8.2+, Sanctum, Reverb, PostgreSQL |
| Frontend | React, TypeScript, Vite, Tailwind CSS, React Konva, Laravel Echo |

## Quick Start

### 1. PostgreSQL setup

Create a database and user (run as PostgreSQL admin):

```bash
sudo -u postgres psql
```

```sql
-- If user does not exist yet:
CREATE USER techsevin WITH PASSWORD 'your_secure_password';

-- Create database
CREATE DATABASE whiteboard OWNER techsevin;
GRANT ALL PRIVILEGES ON DATABASE whiteboard TO techsevin;
\q
```

Update `backend/.env` (quote passwords that contain `@`, `#`, etc.):

```env
DB_CONNECTION=pgsql
DB_HOST=127.0.0.1
DB_PORT=5432
DB_DATABASE=whiteboard
DB_USERNAME=techsevin
DB_PASSWORD="your_secure_password"
```

Verify the connection before migrating:

```bash
cd backend
php artisan db:show
php artisan migrate
```

If you see `password authentication failed`, the username/password in `.env` does not match PostgreSQL — reset it with:

```sql
ALTER USER techsevin WITH PASSWORD 'your_secure_password';
```

### 2. Backend

```bash
cd backend
composer install
cp .env.example .env   # if needed
php artisan key:generate
php artisan migrate
php artisan serve
```

In a **second terminal**, start the WebSocket server:

```bash
cd backend
php artisan reverb:start
```

API runs at `http://localhost:8000`  
Reverb runs at `ws://localhost:8080`

### 3. Frontend

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

1. Open **http://localhost:5173/register** and create two accounts (use two browsers or incognito)
2. Sign in and open **http://localhost:5173/board/test** in both
3. Draw together in real time

## Authentication Flow (OTP)

```
User enters email → POST /api/otp/send
       ↓
6-digit OTP generated and written to storage/logs/laravel.log
       ↓
User enters OTP → POST /api/otp/verify
       ↓
Sanctum token returned (new user created if email is new)
       ↓
Token used for API calls and Echo private channels
```

**Find your OTP in the log:**

```bash
tail -f backend/storage/logs/laravel.log
```

Look for: `Whiteboard OTP generated` with the `otp` field.

## WebSocket Flow

```
Authenticated user draws on canvas
       ↓
POST /api/board/draw  (Bearer token required)
       ↓
Drawing saved in PostgreSQL
       ↓
WhiteboardDrawEvent broadcast on private channel board.{roomId}
       ↓
Reverb pushes event to all authenticated Echo subscribers
       ↓
Other browsers update their Konva canvas
```

## API Endpoints

### Public

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/otp/send` | Send OTP (logged to `laravel.log`) |
| POST | `/api/otp/verify` | Verify OTP, get token |

### Protected (Bearer token required)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/me` | Current user |
| POST | `/api/logout` | Revoke token |
| GET | `/api/board/{roomId}` | Get existing drawings |
| POST | `/api/board/join` | Join a board room |
| POST | `/api/board/leave` | Leave a board room |
| POST | `/api/board/draw` | Send a drawing stroke/shape |
| POST | `/api/board/clear` | Clear the canvas |

## Database Tables

| Table | Purpose |
|-------|---------|
| `users` | Registered users |
| `boards` | Whiteboard rooms (slug = URL room ID) |
| `drawings` | All strokes/shapes per board |
| `board_participants` | Who is currently on each board |

## Broadcast Events (private channels)

- `WhiteboardDrawEvent` — new drawing added
- `BoardCleared` — canvas cleared
- `UserJoined` — authenticated user joined
- `UserLeft` — authenticated user left

## Project Structure

```
backend/
  app/Events/                      # Broadcast events
  app/Http/Controllers/
    AuthController.php             # Register / login / logout
    BoardController.php
  app/Models/Board.php, Drawing.php
  app/Services/BoardStorage.php    # PostgreSQL persistence
  routes/api.php

frontend/
  src/context/AuthProvider.tsx     # Auth state
  src/pages/Login.tsx, Register.tsx, Board.tsx
  src/components/Whiteboard.tsx    # Konva canvas
  src/services/echo.ts             # Authenticated Echo + Reverb
  src/services/api.ts
```
