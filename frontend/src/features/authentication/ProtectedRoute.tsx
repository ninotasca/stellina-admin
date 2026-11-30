import type { ReactElement } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../platform/auth/auth-context'
import { ViewState } from '../../platform/ui'
import { AuthLayout } from './Login'

export default function ProtectedRoute({ children, requireAdmin = false }: { children: ReactElement; requireAdmin?: boolean }) {
  const { status, isAuthenticated, isAdmin, loading, message, refresh } = useAuth()
  const location = useLocation()
  if (loading) return <AuthLayout><ViewState kind="loading" title="Checking your access" /></AuthLayout>
  if (status === 'unavailable') return <AuthLayout><ViewState kind="unavailable" title="Authentication is unavailable"
    message={message ?? undefined} action={<button type="button" onClick={() => void refresh()}>Try again</button>} /></AuthLayout>
  if (status === 'disabled') return <AuthLayout state="disabled"><ViewState kind="unavailable" title="Authentication is disabled" message="Stellina is not accepting sign-ins right now." /></AuthLayout>
  if (status === 'forbidden' || (isAuthenticated && requireAdmin && !isAdmin)) {
    return <AuthLayout><ViewState kind="forbidden" message="This account does not have permission to open this page."
      action={<Link className="ta-control" to="/sign-out">Sign out</Link>} /></AuthLayout>
  }
  if (!isAuthenticated) {
    const returnTo = location.pathname + location.search + location.hash
    return <Navigate to={`/login?returnTo=${encodeURIComponent(returnTo)}`} replace />
  }
  return children
}
