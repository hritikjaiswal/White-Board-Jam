import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { BoardInfo, BoardMember, BoardRole } from '../types/board'
import {
  buildShareUrl,
  deleteBoard,
  regenerateShareLink,
  removeBoardMember,
  updateBoardMemberRole,
} from '../services/api'

interface SharePanelProps {
  board: BoardInfo
  token: string
  onBoardUpdate: (board: BoardInfo) => void
  onClose: () => void
}

const roleBadgeClass: Record<BoardRole, string> = {
  owner: 'bg-amber-100 text-amber-800',
  editor: 'bg-blue-100 text-blue-800',
  viewer: 'bg-gray-100 text-gray-700',
}

function formatJoinedAt(iso?: string): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function SharePanel({ board, token, onBoardUpdate, onClose }: SharePanelProps) {
  const navigate = useNavigate()
  const [copied, setCopied] = useState(false)
  const [loadingId, setLoadingId] = useState<number | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const shareUrl = board.shareToken ? buildShareUrl(board.shareToken) : ''

  const copyLink = async () => {
    if (!shareUrl) return
    await navigator.clipboard.writeText(shareUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleRegenerate = async () => {
    setLoadingId(-1)
    setError('')
    setSuccess('')
    try {
      const shareToken = await regenerateShareLink(board.slug, token)
      onBoardUpdate({ ...board, shareToken })
      setSuccess('New invite link generated.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to regenerate link.')
    } finally {
      setLoadingId(null)
    }
  }

  const handleRemove = async (member: BoardMember) => {
    if (!window.confirm(`Remove ${member.name} from this board?`)) return

    setLoadingId(member.userId)
    setError('')
    setSuccess('')
    try {
      const updated = await removeBoardMember(board.slug, member.userId, token)
      onBoardUpdate(updated)
      setSuccess(`${member.name} was removed.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove member.')
    } finally {
      setLoadingId(null)
    }
  }

  const handleDeleteBoard = async () => {
    if (!window.confirm(`Delete "${board.name}" permanently? This cannot be undone.`)) return

    setDeleting(true)
    setError('')
    try {
      await deleteBoard(board.slug, token)
      navigate('/dashboard')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete board.')
      setDeleting(false)
    }
  }

  const handleRoleChange = async (member: BoardMember, role: 'editor' | 'viewer') => {
    if (member.role === role) return

    setLoadingId(member.userId)
    setError('')
    setSuccess('')
    try {
      const updated = await updateBoardMemberRole(board.slug, member.userId, role, token)
      onBoardUpdate(updated)
      setSuccess(`${member.name} is now a ${role}.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update role.')
    } finally {
      setLoadingId(null)
    }
  }

  if (!board.isOwner) return null

  return (
    <div className="absolute right-4 top-20 z-20 flex max-h-[calc(100vh-6rem)] w-[28rem] flex-col rounded-xl bg-white shadow-xl ring-1 ring-gray-200">
      <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
        <h3 className="font-semibold text-gray-900">Share & members</h3>
        <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600">✕</button>
      </div>

      <div className="overflow-y-auto px-4 py-3">
        <section>
          <h4 className="text-sm font-medium text-gray-900">Invite link</h4>
          <p className="mt-1 text-xs text-gray-500">
            Share with others. They join as <strong>editor</strong> when signed in.
          </p>

          <div className="mt-2 flex gap-2">
            <input
              readOnly
              value={shareUrl}
              className="flex-1 rounded-lg border border-gray-300 bg-gray-50 px-2 py-1.5 text-xs text-gray-700"
            />
            <button
              type="button"
              onClick={() => void copyLink()}
              className="shrink-0 rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
            >
              {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>

          <button
            type="button"
            disabled={loadingId === -1}
            onClick={() => void handleRegenerate()}
            className="mt-2 text-xs text-gray-500 hover:text-gray-700"
          >
            Regenerate link
          </button>
        </section>

        <section className="mt-5 border-t border-gray-100 pt-4">
          <h4 className="text-sm font-medium text-gray-900">
            Members ({board.members.length})
          </h4>
          <p className="mt-1 text-xs text-gray-500">
            As owner, you can change roles or remove members.
          </p>

          <div className="mt-3 overflow-hidden rounded-lg border border-gray-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-xs text-gray-500">
                <tr>
                  <th className="px-3 py-2 font-medium">Member</th>
                  <th className="px-3 py-2 font-medium">Role</th>
                  <th className="px-3 py-2 font-medium">Joined</th>
                  <th className="px-3 py-2 font-medium" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {board.members.map((member) => (
                  <tr key={member.userId} className="bg-white">
                    <td className="px-3 py-2">
                      <p className="font-medium text-gray-900">{member.name}</p>
                      <p className="text-xs text-gray-500">{member.email}</p>
                    </td>
                    <td className="px-3 py-2">
                      {member.role === 'owner' ? (
                        <span className={`rounded px-2 py-0.5 text-xs font-medium ${roleBadgeClass.owner}`}>
                          owner
                        </span>
                      ) : (
                        <select
                          value={member.role}
                          disabled={loadingId === member.userId}
                          onChange={(e) => void handleRoleChange(member, e.target.value as 'editor' | 'viewer')}
                          className="rounded border border-gray-300 px-2 py-1 text-xs capitalize"
                        >
                          <option value="editor">Editor</option>
                          <option value="viewer">Viewer</option>
                        </select>
                      )}
                    </td>
                    <td className="px-3 py-2 text-xs text-gray-500 whitespace-nowrap">
                      {formatJoinedAt(member.joinedAt)}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {member.role !== 'owner' && (
                        <button
                          type="button"
                          disabled={loadingId === member.userId}
                          onClick={() => void handleRemove(member)}
                          className="text-xs font-medium text-red-500 hover:text-red-700"
                        >
                          Remove
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        {success && <p className="mt-3 text-sm text-green-600">{success}</p>}

        <section className="mt-5 border-t border-gray-100 pt-4">
          <h4 className="text-sm font-medium text-red-700">Danger zone</h4>
          <p className="mt-1 text-xs text-gray-500">
            Permanently delete this board and all drawings.
          </p>
          <button
            type="button"
            disabled={deleting}
            onClick={() => void handleDeleteBoard()}
            className="mt-2 rounded-lg bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
          >
            {deleting ? 'Deleting...' : 'Delete board'}
          </button>
        </section>
      </div>
    </div>
  )
}
