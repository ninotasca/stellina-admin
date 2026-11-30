import { useRemoteResource } from '../../platform/state'
import { nimbleApi, type NimbleRecordType } from './api'

export function useNimbleDeals(page = 1, perPage = 50) {
  return useRemoteResource(`nimble:deals:protected:${page}:${perPage}`, signal => nimbleApi.listDeals({ page, per_page: perPage }, signal))
}

export function useNimbleContacts(type: Exclude<NimbleRecordType, 'all'>, page: number, perPage: number, query: string) {
  return useRemoteResource(`nimble:contacts:protected:${type}:${page}:${perPage}:${query}`,
    signal => nimbleApi.listContacts({ record_type: type, page, per_page: perPage, q: query || undefined }, signal))
}

