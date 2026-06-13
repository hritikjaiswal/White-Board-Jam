export type BoardRole = 'owner' | 'editor' | 'viewer'

export interface BoardMember {
  userId: number
  name: string
  email: string
  role: BoardRole
  joinedAt?: string
}

export interface BoardInfo {
  id: number
  slug: string
  name: string
  role: BoardRole
  isOwner: boolean
  canEdit: boolean
  shareToken: string | null
  memberCount: number
  members: BoardMember[]
}

export interface BoardSummary {
  id: number
  slug: string
  name: string
  role: BoardRole
  isOwner: boolean
  shareToken: string | null
  memberCount: number
  updatedAt?: string
}
