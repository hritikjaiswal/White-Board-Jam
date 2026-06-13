import { type FormEvent, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { buildShareUrl, createBoard, deleteBoard, fetchMyBoards } from '../services/api'
import type { BoardSummary } from '../types/board'

export default function Dashboard() {
  const { user, token, logout } = useAuth()
  const navigate = useNavigate()

  const [boards, setBoards] = useState<BoardSummary[]>([])
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null)
  const [deletingSlug, setDeletingSlug] = useState<string | null>(null)

  useEffect(() => {
    if (!token) return

    const load = async () => {
      try {
        const data = await fetchMyBoards(token)
        setBoards(data)
      } catch {
        setError('Failed to load boards.')
      } finally {
        setLoading(false)
      }
    }

    void load()
  }, [token])

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault()
    if (!token || !name.trim()) return

    setCreating(true)
    setError('')

    try {
      const board = await createBoard(name.trim(), token)
      setName('')
      navigate(`/board/${board.slug}`)
    } catch {
      setError('Failed to create board.')
    } finally {
      setCreating(false)
    }
  }

  const copyShareHint = (slug: string) => {
    setCopiedSlug(slug)
    setTimeout(() => setCopiedSlug(null), 2000)
  }

  const handleDelete = async (board: BoardSummary) => {
    if (!token) return
    if (!window.confirm(`Delete "${board.name}" permanently? This cannot be undone.`)) return

    setDeletingSlug(board.slug)
    setError('')

    try {
      await deleteBoard(board.slug, token)
      setBoards((prev) => prev.filter((b) => b.slug !== board.slug))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete board.')
    } finally {
      setDeletingSlug(null)
    }
  }

  return (
    <div className="min-h-full bg-gray-50">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4">
          <div>
            <h1 className="text-xl font-bold text-gray-900">My Whiteboards</h1>
            <p className="text-sm text-gray-500">Signed in as {user?.name}</p>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="rounded-lg bg-gray-200 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-300"
          >
            Logout
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8">
        <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">Create a new board</h2>
          <p className="mt-1 text-sm text-gray-500">
            You will be the owner and can share an invite link with others.
          </p>

          <form onSubmit={handleCreate} className="mt-4 flex gap-3">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Board name"
              required
              className="flex-1 rounded-lg border border-gray-300 px-3 py-2 focus:border-blue-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={creating}
              className="rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {creating ? 'Creating...' : 'Create'}
            </button>
          </form>
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        </section>

        <section className="mt-8">
          <h2 className="text-lg font-semibold text-gray-900">Your boards</h2>

          {loading ? (
            <p className="mt-4 text-gray-500">Loading...</p>
          ) : boards.length === 0 ? (
            <p className="mt-4 rounded-xl bg-white p-6 text-gray-500 ring-1 ring-gray-200">
              No boards yet. Create one above, or open an invite link shared with you.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {boards.map((board) => (
                <li
                  key={board.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4 shadow-sm ring-1 ring-gray-200"
                >
                  <div>
                    <p className="font-medium text-gray-900">{board.name}</p>
                    <p className="text-sm text-gray-500">
                      <span className={`mr-2 rounded px-1.5 py-0.5 text-xs font-medium ${
                        board.role === 'owner'
                          ? 'bg-amber-100 text-amber-800'
                          : board.role === 'editor'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-gray-100 text-gray-700'
                      }`}>
                        {board.role}
                      </span>
                      {board.memberCount} member{board.memberCount !== 1 ? 's' : ''}
                    </p>
                  </div>

                  <div className="flex gap-2">
                    {board.isOwner && board.shareToken && (
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(buildShareUrl(board.shareToken!))
                          copyShareHint(board.slug)
                        }}
                        className="rounded-lg bg-gray-100 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-200"
                      >
                        {copiedSlug === board.slug ? 'Copied!' : 'Copy invite link'}
                      </button>
                    )}
                    <Link
                      to={`/board/${board.slug}`}
                      className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
                    >
                      Open
                    </Link>
                    {board.isOwner && (
                      <button
                        type="button"
                        disabled={deletingSlug === board.slug}
                        onClick={() => void handleDelete(board)}
                        className="rounded-lg bg-red-100 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-200 disabled:opacity-60"
                      >
                        {deletingSlug === board.slug ? 'Deleting...' : 'Delete'}
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  )
}
