import { createPointsCommentsApi } from './points-comments.generated';
import { stellinaProtectedApiClient } from '../../platform/http/index';
import type {
  CommissionEvent,
  CommissionEventCreate,
  CommissionEventUpdate,
  CommissionEventWithLineItems,
  CommissionLineItem,
  CommissionLineItemCreate,
  CommissionNote,
  PointsComment,
  PointsCommentPage,
  CommissionPoints,
  CommissionPointsCreate,
  CommissionPointsRow,
  CommissionPointsUpdate,
  HotelConsidered,
  HotelConsideredCreate,
  HotelConsideredUpdate,
  ProjectionSummary,
  BookingStatus,
} from './types';
import { publicConfig } from '../../platform/config/index';

const INCLUDE_TEST_BOOKINGS = publicConfig.switches.includeTestBookings;

const testBookingParams = () => (INCLUDE_TEST_BOOKINGS ? { include_test_bookings: true } : undefined);

const apiClient = stellinaProtectedApiClient;
const pointsCommentsApi = createPointsCommentsApi(apiClient);

export interface ProjectionParams {
  grouping?: 'quarter' | 'month' | 'year';
  statuses?: BookingStatus[];
  start?: string;
  end?: string;
  weight_definite?: number;
  weight_tentative?: number;
  weight_prospect?: number;
}

export const commissionApi = {
  // Events
  listEvents: async (signal?: AbortSignal): Promise<CommissionEventWithLineItems[]> => {
    const res = await apiClient.get('/commissions/events', { params: testBookingParams(), signal });
    return res.data;
  },
  getEvent: async (id: string, signal?: AbortSignal): Promise<CommissionEventWithLineItems> => {
    const res = await apiClient.get(`/commissions/events/${id}`, { params: testBookingParams(), signal });
    return res.data;
  },
  createEvent: async (payload: CommissionEventCreate): Promise<CommissionEventWithLineItems> => {
    const res = await apiClient.post('/commissions/events', payload);
    return res.data;
  },
  updateEvent: async (id: string, payload: CommissionEventUpdate): Promise<CommissionEvent> => {
    const res = await apiClient.put(`/commissions/events/${id}`, payload);
    return res.data;
  },
  deleteEvent: async (id: string): Promise<void> => {
    await apiClient.delete(`/commissions/events/${id}`);
  },

  // Hotels considered
  listHotels: async (eventId: string): Promise<HotelConsidered[]> => {
    const res = await apiClient.get(`/commissions/events/${eventId}/hotels`);
    return res.data;
  },
  addHotel: async (eventId: string, payload: HotelConsideredCreate): Promise<HotelConsidered> => {
    const res = await apiClient.post(`/commissions/events/${eventId}/hotels`, payload);
    return res.data;
  },
  updateHotel: async (hotelId: string, payload: HotelConsideredUpdate): Promise<HotelConsidered> => {
    const res = await apiClient.put(`/commissions/hotels/${hotelId}`, payload);
    return res.data;
  },
  deleteHotel: async (hotelId: string): Promise<void> => {
    await apiClient.delete(`/commissions/hotels/${hotelId}`);
  },

  // Notes (timestamped, append-only)
  listEventNotes: async (eventId: string, signal?: AbortSignal): Promise<CommissionNote[]> => {
    const res = await apiClient.get(`/commissions/events/${eventId}/notes`, { signal });
    return res.data;
  },
  addEventNote: async (eventId: string, body: string): Promise<CommissionNote> => {
    const res = await apiClient.post(`/commissions/events/${eventId}/notes`, { body });
    return res.data;
  },
  listLineItemNotes: async (lineItemId: string, signal?: AbortSignal): Promise<CommissionNote[]> => {
    const res = await apiClient.get(`/commissions/line-items/${lineItemId}/notes`, { signal });
    return res.data;
  },
  listHotelNotes: async (hotelId: string): Promise<CommissionNote[]> => {
    const res = await apiClient.get(`/commissions/hotels/${hotelId}/notes`);
    return res.data;
  },
  addHotelNote: async (hotelId: string, body: string): Promise<CommissionNote> => {
    const res = await apiClient.post(`/commissions/hotels/${hotelId}/notes`, { body });
    return res.data;
  },

  addLineItemNote: async (lineItemId: string, body: string): Promise<CommissionNote> => {
    const res = await apiClient.post(`/commissions/line-items/${lineItemId}/notes`, { body });
    return res.data;
  },
  pointsCommentCounts: async (pointIds: string[], signal?: AbortSignal): Promise<Record<string, number>> => {
    return pointsCommentsApi.pointsCommentCounts({ payload: { point_record_ids: pointIds } }, signal);
  },
  listPointsComments: async (pointId: string, signal?: AbortSignal, before?: string): Promise<PointsCommentPage> => {
    return pointsCommentsApi.listPointsComments({ point_id: pointId, before }, signal);
  },
  addPointsComment: async (pointId: string, body: string, submissionId: string, signal?: AbortSignal): Promise<PointsComment> => {
    return pointsCommentsApi.addPointsComment({ point_id: pointId, payload: { body, submission_id: submissionId } }, signal);
  },
  updateNote: async (noteId: string, body: string): Promise<CommissionNote> => {
    const res = await apiClient.put(`/commissions/notes/${noteId}`, { body });
    return res.data;
  },
  deleteNote: async (noteId: string): Promise<void> => {
    await apiClient.delete(`/commissions/notes/${noteId}`);
  },

  // Points (rewards / loyalty)
  listAllPoints: async (): Promise<CommissionPointsRow[]> => {
    const res = await apiClient.get('/commissions/points', { params: testBookingParams() });
    return res.data;
  },
  listEventPoints: async (eventId: string, signal?: AbortSignal): Promise<CommissionPoints[]> => {
    const res = await apiClient.get(`/commissions/events/${eventId}/points`, { signal });
    return res.data;
  },
  ensureHotelPoints: async (eventId: string, lineId: string, signal?: AbortSignal): Promise<CommissionPoints> => {
    const res = await apiClient.post(`/commissions/events/${eventId}/hotel-lines/${lineId}/points`, null, { signal });
    return res.data;
  },
  addPoint: async (eventId: string, payload: CommissionPointsCreate): Promise<CommissionPoints> => {
    const res = await apiClient.post(`/commissions/events/${eventId}/points`, payload);
    return res.data;
  },
  updatePoint: async (pointId: string, payload: CommissionPointsUpdate): Promise<CommissionPoints> => {
    const res = await apiClient.put(`/commissions/points/${pointId}`, payload);
    return res.data;
  },
  deletePoint: async (pointId: string): Promise<void> => {
    await apiClient.delete(`/commissions/points/${pointId}`);
  },

  // Line items
  addLineItem: async (eventId: string, payload: CommissionLineItemCreate): Promise<CommissionLineItem> => {
    const res = await apiClient.post(`/commissions/events/${eventId}/line-items`, payload);
    return res.data;
  },
  updateLineItem: async (id: string, payload: CommissionLineItemCreate): Promise<CommissionLineItem> => {
    const res = await apiClient.put(`/commissions/line-items/${id}`, payload);
    return res.data;
  },
  deleteLineItem: async (id: string): Promise<void> => {
    await apiClient.delete(`/commissions/line-items/${id}`);
  },

  // Projections
  projections: async (params: ProjectionParams = {}, signal?: AbortSignal): Promise<ProjectionSummary> => {
    const search = new URLSearchParams();
    if (params.grouping) search.set('grouping', params.grouping);
    if (params.start) search.set('start', params.start);
    if (params.end) search.set('end', params.end);
    if (params.statuses) params.statuses.forEach((s) => search.append('statuses', s));
    if (params.weight_definite !== undefined) search.set('weight_definite', String(params.weight_definite));
    if (params.weight_tentative !== undefined) search.set('weight_tentative', String(params.weight_tentative));
    if (params.weight_prospect !== undefined) search.set('weight_prospect', String(params.weight_prospect));
    if (INCLUDE_TEST_BOOKINGS) search.set('include_test_bookings', 'true');
    const qs = search.toString();
    const res = await apiClient.get(`/commissions/projections${qs ? `?${qs}` : ''}`, { signal });
    return res.data;
  },
};
