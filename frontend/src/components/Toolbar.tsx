import { Link } from 'react-router-dom'
import type { BoardInfo } from '../types/board'
import type { Participant, ToolType } from '../types/whiteboard'

interface ToolbarProps {
  activeTool: ToolType
  onToolChange: (tool: ToolType) => void
  strokeColor: string
  onStrokeColorChange: (color: string) => void
  onClear: () => void
  onShare: () => void
  userCount: number
  roomId: string
  boardName: string
  userName: string
  participants: Participant[]
  board: BoardInfo | null
  wsConnected?: boolean
}

const tools: { id: ToolType; label: string }[] = [
  { id: 'pencil', label: 'Pencil' },
  { id: 'line', label: 'Line' },
  { id: 'rectangle', label: 'Rectangle' },
  { id: 'circle', label: 'Circle' },
  { id: 'text', label: 'Text' },
  { id: 'eraser', label: 'Eraser' },
]

const COLOR_PRESETS = [
  '#111827',
  '#dc2626',
  '#ea580c',
  '#ca8a04',
  '#16a34a',
  '#2563eb',
  '#7c3aed',
  '#db2777',
]

export default function Toolbar({
  activeTool,
  onToolChange,
  strokeColor,
  onStrokeColorChange,
  onClear,
  onShare,
  userCount,
  roomId,
  boardName,
  userName,
  participants,
  board,
  wsConnected,
}: ToolbarProps) {
  const canEdit = board?.canEdit ?? false
  const isOwner = board?.isOwner ?? false

  return (
    <div className="absolute top-4 left-1/2 z-10 flex max-w-[95vw] -translate-x-1/2 flex-wrap items-center gap-2 rounded-xl bg-white/95 px-4 py-2 shadow-lg ring-1 ring-gray-200 backdrop-blur">
      <Link to="/dashboard" className="text-sm font-medium text-blue-600 hover:underline">
        ← Boards
      </Link>

      <div className="mx-1 h-6 w-px bg-gray-200" />

      <span className="text-sm font-medium text-gray-900">{boardName || roomId}</span>

      {board && (
        <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${
          board.role === 'owner'
            ? 'bg-amber-100 text-amber-800'
            : board.role === 'editor'
              ? 'bg-blue-100 text-blue-800'
              : 'bg-gray-100 text-gray-700'
        }`}>
          {board.role}
        </span>
      )}

      <div className="mx-1 h-6 w-px bg-gray-200" />

      <span className="text-sm text-gray-600">{userName}</span>

      {canEdit && (
        <>
          <div className="mx-1 h-6 w-px bg-gray-200" />
          {tools.map((tool) => (
            <button
              key={tool.id}
              type="button"
              onClick={() => onToolChange(tool.id)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                activeTool === tool.id
                  ? 'bg-blue-600 text-white shadow'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {tool.label}
            </button>
          ))}

          <div className="mx-1 h-6 w-px bg-gray-200" />

          <div className="flex items-center gap-1.5" title="Stroke color">
            {COLOR_PRESETS.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => onStrokeColorChange(color)}
                className={`h-6 w-6 rounded-full border-2 transition ${
                  strokeColor === color ? 'border-blue-600 ring-2 ring-blue-200' : 'border-gray-300'
                }`}
                style={{ backgroundColor: color }}
                aria-label={`Color ${color}`}
              />
            ))}
            <input
              type="color"
              value={strokeColor}
              onChange={(e) => onStrokeColorChange(e.target.value)}
              className="h-7 w-8 cursor-pointer rounded border border-gray-300 bg-white p-0.5"
              title="Custom color"
            />
          </div>
        </>
      )}

      {!canEdit && (
        <span className="text-sm text-gray-500 italic">View only</span>
      )}

      {isOwner && (
        <>
          <div className="mx-1 h-6 w-px bg-gray-200" />
          <button
            type="button"
            onClick={onClear}
            className="rounded-lg bg-red-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-600"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={onShare}
            className="rounded-lg bg-green-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-green-700"
          >
            Share & members
          </button>
        </>
      )}

      <div className="mx-1 h-6 w-px bg-gray-200" />

      <span className="text-sm text-gray-500" title={participants.map((p) => p.userName).join(', ')}>
        {userCount} online
      </span>

      <span
        className={`h-2 w-2 rounded-full ${wsConnected ? 'bg-green-500' : 'bg-gray-300'}`}
        title={wsConnected ? 'Live sync connected' : 'Connecting...'}
      />
    </div>
  )
}
