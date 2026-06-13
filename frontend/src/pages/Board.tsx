import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import SharePanel from '../components/SharePanel'
import Toolbar from '../components/Toolbar'
import Whiteboard from '../components/Whiteboard'
import { useAuth } from '../context/AuthContext'
import { clearBoard, joinBoard, leaveBoard } from '../services/api'
import { getEcho } from '../services/echo'
import type { BoardInfo } from '../types/board'
import type {
  BoardClearedPayload,
  BoardDeletedPayload,
  Drawing,
  MemberRemovedPayload,
  MemberRoleUpdatedPayload,
  Participant,
  ToolType,
  UserPresencePayload,
  WhiteboardDrawEventPayload,
} from '../types/whiteboard'

/**
 * Real-time flow:
 * 1. User joins board via API (POST /api/board/join)
 * 2. Echo subscribes to private channel `board.{slug}`
 * 3. User 1 draws → API saves → WhiteboardDrawEvent broadcast via Reverb
 * 4. User 2's Echo receives `.WhiteboardDrawEvent` → canvas updates
 *
 * Important: listeners must use a leading dot (e.g. `.WhiteboardDrawEvent`)
 * because Laravel events use broadcastAs() custom names.
 */
export default function Board() {
  const { roomId = '' } = useParams<{ roomId: string }>()
  const { user, token } = useAuth()
  const navigate = useNavigate()

  const [board, setBoard] = useState<BoardInfo | null>(null)
  const [drawings, setDrawings] = useState<Drawing[]>([])
  const [activeTool, setActiveTool] = useState<ToolType>('pencil')
  const [strokeColor, setStrokeColor] = useState('#111827')
  const [userCount, setUserCount] = useState(1)
  const [participants, setParticipants] = useState<Participant[]>([])
  const [showShare, setShowShare] = useState(false)
  const [accessError, setAccessError] = useState('')
  const [wsConnected, setWsConnected] = useState(false)

  const handleDrawingAdded = useCallback((drawing: Drawing) => {
    setDrawings((prev) => {
      if (prev.some((item) => item.id === drawing.id)) {
        return prev
      }
      return [...prev, drawing]
    })
  }, [])

  const handleClear = useCallback(async () => {
    if (!token || !board?.isOwner) return

    setDrawings([])
    try {
      await clearBoard(roomId, token)
    } catch (error) {
      console.error('Failed to clear board:', error)
    }
  }, [roomId, token, board?.isOwner])

  useEffect(() => {
    if (!token || !user || !roomId) return

    let isMounted = true
    const echo = getEcho()

    const setup = async () => {
      try {
        const response = await joinBoard(roomId, token)
        if (!isMounted) return

        setBoard(response.board)
        setDrawings(response.drawings)
        setUserCount(response.userCount)
        setParticipants(response.participants)
        setAccessError('')

        // Subscribe after API join confirms board access
        const channel = echo.private(`board.${roomId}`)

        channel
          .subscribed(() => {
            if (isMounted) setWsConnected(true)
          })
          .error((error: unknown) => {
            console.error('WebSocket channel error:', error)
            if (isMounted) setWsConnected(false)
          })

        // Leading dot required when Laravel uses broadcastAs()
        channel.listen('.WhiteboardDrawEvent', (event: WhiteboardDrawEventPayload) => {
          handleDrawingAdded(event.drawing)
        })

        channel.listen('.BoardCleared', (_event: BoardClearedPayload) => {
          setDrawings([])
        })

        channel.listen('.UserJoined', (event: UserPresencePayload) => {
          setUserCount(event.userCount)
          setParticipants((prev) => {
            const exists = prev.some((p) => String(p.userId) === event.userId)
            if (exists) return prev
            return [...prev, { userId: Number(event.userId), userName: event.userName }]
          })
        })

        channel.listen('.UserLeft', (event: UserPresencePayload) => {
          setUserCount(event.userCount)
          setParticipants((prev) => prev.filter((p) => String(p.userId) !== event.userId))
        })

        channel.listen('.MemberRemoved', (event: MemberRemovedPayload) => {
          if (Number(event.userId) === user.id) {
            setAccessError('You were removed from this board.')
            echo.leave(`board.${roomId}`)
          }
        })

        channel.listen('.MemberRoleUpdated', (event: MemberRoleUpdatedPayload) => {
          setBoard((prev) => {
            if (!prev) return prev

            const members = prev.members.map((member) =>
              member.userId === event.userId ? { ...member, role: event.role } : member,
            )

            if (Number(event.userId) !== user.id) {
              return { ...prev, members }
            }

            return {
              ...prev,
              members,
              role: event.role,
              canEdit: event.canEdit,
            }
          })
        })

        channel.listen('.BoardDeleted', (_event: BoardDeletedPayload) => {
          setAccessError('This board was deleted.')
          echo.leave(`board.${roomId}`)
        })
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Access denied.'
        if (isMounted) setAccessError(message)
      }
    }

    void setup()

    return () => {
      isMounted = false
      setWsConnected(false)
      echo.leave(`board.${roomId}`)
      void leaveBoard(roomId, token)
    }
  }, [roomId, token, user, handleDrawingAdded])

  if (accessError) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 bg-gray-50 px-4">
        <p className="text-center text-gray-700">{accessError}</p>
        <p className="text-center text-sm text-gray-500">
          Ask the board owner to share an invite link with you.
        </p>
        <button
          type="button"
          onClick={() => navigate('/dashboard')}
          className="rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700"
        >
          Back to my boards
        </button>
      </div>
    )
  }

  return (
    <div className="relative h-full w-full">
      <Toolbar
        activeTool={activeTool}
        onToolChange={setActiveTool}
        strokeColor={strokeColor}
        onStrokeColorChange={setStrokeColor}
        onClear={handleClear}
        onShare={() => setShowShare(true)}
        userCount={userCount}
        roomId={roomId}
        boardName={board?.name ?? ''}
        userName={user?.name ?? ''}
        participants={participants}
        board={board}
        wsConnected={wsConnected}
      />

      {showShare && board && token && (
        <SharePanel
          board={board}
          token={token}
          onBoardUpdate={(updated) => {
            setBoard(updated)
          }}
          onClose={() => setShowShare(false)}
        />
      )}

      <Whiteboard
        roomId={roomId}
        drawings={drawings}
        onDrawingAdded={handleDrawingAdded}
        activeTool={activeTool}
        strokeColor={strokeColor}
        token={token ?? ''}
        canEdit={board?.canEdit ?? false}
      />
    </div>
  )
}
