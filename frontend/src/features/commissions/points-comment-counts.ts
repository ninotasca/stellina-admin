import { useAuth } from '../../platform/auth/auth-context'
import { useRemoteResource } from '../../platform/state'
import { commissionApi } from './api'

export function usePointsCommentCounts(pointIds: string[]) {
  const { user, isAuthenticated } = useAuth()
  const ids = [...new Set(pointIds)].sort()
  return useRemoteResource(`commissions:points-counts:protected:${user?.id}:${JSON.stringify(ids)}`, async signal => {
    if (!isAuthenticated || !user) throw new Error('Sign in to read comments.')
    const counts: Record<string, number> = {}
    for (let i = 0; i < ids.length; i += 100) {
      Object.assign(counts, await commissionApi.pointsCommentCounts(ids.slice(i, i + 100), signal))
    }
    return counts
  })
}
