import type { BoardInfo } from './board'

/** Drawing tool modes available on the toolbar */
export type ToolType =
  | 'pencil'
  | 'line'
  | 'rectangle'
  | 'circle'
  | 'text'
  | 'eraser'

/** Shape types sent to / stored by the Laravel API */
export type DrawingType =
  | 'line'
  | 'straightLine'
  | 'rectangle'
  | 'circle'
  | 'text'
  | 'eraser'

export interface Drawing {
  id: string
  type: DrawingType
  points: number[]
  stroke: string
  strokeWidth: number
  text?: string
  userId?: number
  userName?: string
}

export interface WhiteboardDrawEventPayload {
  roomId: string
  drawing: Drawing
}

export interface BoardClearedPayload {
  roomId: string
}

export interface UserPresencePayload {
  roomId: string
  userId: string
  userName?: string
  userCount: number
}

export interface MemberRemovedPayload {
  roomId: string
  userId: number
}

export interface MemberRoleUpdatedPayload {
  roomId: string
  userId: number
  role: 'editor' | 'viewer'
  canEdit: boolean
}

export interface BoardDeletedPayload {
  roomId: string
}

export interface Participant {
  userId: number
  userName?: string
}

export interface JoinBoardResponse {
  roomId: string
  userId: string
  userName: string
  userCount: number
  board: BoardInfo
  drawings: Drawing[]
  participants: Participant[]
}
