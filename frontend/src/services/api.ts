import type { AuthResponse, User } from '../types/auth'
import type { BoardInfo, BoardSummary } from '../types/board'
import type { Drawing, JoinBoardResponse } from '../types/whiteboard'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api'

function authHeaders(token?: string | null): HeadersInit {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  return headers
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...authHeaders(token),
      ...(options.headers ?? {}),
    },
  })

  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as { message?: string; errors?: Record<string, string[]> }
    const message = body.errors
      ? Object.values(body.errors).flat().join(' ')
      : body.message ?? `API error: ${response.status}`
    throw new Error(message)
  }

  return response.json() as Promise<T>
}

export async function sendOtpRequest(
  email: string,
  name?: string,
): Promise<{ success: boolean; userExists: boolean; message: string }> {
  return request('/otp/send', {
    method: 'POST',
    body: JSON.stringify({ email, name: name || undefined }),
  })
}

export async function verifyOtpRequest(email: string, otp: string): Promise<AuthResponse> {
  return request<AuthResponse>('/otp/verify', {
    method: 'POST',
    body: JSON.stringify({ email, otp }),
  })
}

export async function logoutUser(token: string): Promise<void> {
  await request('/logout', { method: 'POST' }, token)
}

export async function fetchMe(token: string): Promise<User> {
  const response = await request<{ user: User }>('/me', {}, token)
  return response.user
}

// --- Board management ---

export async function fetchMyBoards(token: string): Promise<BoardSummary[]> {
  const response = await request<{ boards: BoardSummary[] }>('/boards', {}, token)
  return response.boards
}

export async function createBoard(name: string, token: string): Promise<BoardInfo> {
  const response = await request<{ board: BoardInfo }>('/boards', {
    method: 'POST',
    body: JSON.stringify({ name }),
  }, token)
  return response.board
}

export async function fetchBoard(slug: string, token: string): Promise<BoardInfo> {
  const response = await request<{ board: BoardInfo }>(`/boards/${slug}`, {}, token)
  return response.board
}

export async function joinBoardViaShare(shareToken: string, token: string): Promise<BoardInfo> {
  const response = await request<{ board: BoardInfo }>(`/boards/join/${shareToken}`, {
    method: 'POST',
  }, token)
  return response.board
}

export async function removeBoardMember(slug: string, userId: number, token: string): Promise<BoardInfo> {
  const response = await request<{ board: BoardInfo }>(`/boards/${slug}/members/${userId}`, { method: 'DELETE' }, token)
  return response.board
}

export async function deleteBoard(slug: string, token: string): Promise<void> {
  await request(`/boards/${slug}`, { method: 'DELETE' }, token)
}

export async function updateBoardMemberRole(
  slug: string,
  userId: number,
  role: 'editor' | 'viewer',
  token: string,
): Promise<BoardInfo> {
  const response = await request<{ board: BoardInfo }>(`/boards/${slug}/members/${userId}`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  }, token)
  return response.board
}

export async function regenerateShareLink(slug: string, token: string): Promise<string> {
  const response = await request<{ shareToken: string }>(`/boards/${slug}/share/regenerate`, {
    method: 'POST',
  }, token)
  return response.shareToken
}

// --- Live whiteboard session ---

export async function joinBoard(roomId: string, token: string): Promise<JoinBoardResponse> {
  return request<JoinBoardResponse>('/board/join', {
    method: 'POST',
    body: JSON.stringify({ roomId }),
  }, token)
}

export async function leaveBoard(roomId: string, token: string): Promise<void> {
  await request('/board/leave', {
    method: 'POST',
    body: JSON.stringify({ roomId }),
  }, token)
}

export async function sendDrawing(
  roomId: string,
  drawing: Omit<Drawing, 'id'> & { id?: string },
  token: string,
): Promise<void> {
  await request('/board/draw', {
    method: 'POST',
    body: JSON.stringify({ roomId, ...drawing }),
  }, token)
}

export async function clearBoard(roomId: string, token: string): Promise<void> {
  await request('/board/clear', {
    method: 'POST',
    body: JSON.stringify({ roomId }),
  }, token)
}

export function buildShareUrl(shareToken: string): string {
  return `${window.location.origin}/invite/${shareToken}`
}
