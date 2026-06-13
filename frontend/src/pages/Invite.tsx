import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { joinBoardViaShare } from '../services/api'

export default function Invite() {
  const { shareToken = '' } = useParams<{ shareToken: string }>()
  const { token, user } = useAuth()
  const navigate = useNavigate()

  const [error, setError] = useState('')
  const [joining, setJoining] = useState(false)

  useEffect(() => {
    if (!token || !shareToken) return

    const accept = async () => {
      setJoining(true)
      try {
        const board = await joinBoardViaShare(shareToken, token)
        navigate(`/board/${board.slug}`, { replace: true })
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not join board.')
        setJoining(false)
      }
    }

    void accept()
  }, [token, shareToken, navigate])

  const location = useLocation()

  if (!user) {
    return (
      <div className="flex min-h-full flex-col items-center justify-center gap-4 bg-gray-50 px-4">
        <p className="text-gray-600">Sign in to accept this board invite.</p>
        <Link
          to="/login"
          state={{ from: location.pathname }}
          className="rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700"
        >
          Sign in
        </Link>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex min-h-full flex-col items-center justify-center gap-4 bg-gray-50 px-4">
        <p className="text-red-600">{error}</p>
        <Link to="/dashboard" className="text-blue-600 hover:underline">Go to dashboard</Link>
      </div>
    )
  }

  return (
    <div className="flex min-h-full items-center justify-center bg-gray-50 text-gray-600">
      {joining ? 'Joining board...' : 'Preparing invite...'}
    </div>
  )
}
