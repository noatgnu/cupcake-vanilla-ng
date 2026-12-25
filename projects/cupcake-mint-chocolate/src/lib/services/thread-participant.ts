import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { BaseApiService } from '@noatgnu/cupcake-core';

import {
  ThreadParticipant,
  PaginatedResponse
} from '../models';

export interface ThreadParticipantQueryParams {
  thread?: string;
  isModerator?: boolean;
  notificationsEnabled?: boolean;
  limit?: number;
  offset?: number;
  ordering?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ThreadParticipantService extends BaseApiService {
  getThreadParticipants(params?: ThreadParticipantQueryParams): Observable<PaginatedResponse<ThreadParticipant>> {
    return this.get<PaginatedResponse<ThreadParticipant>>(`${this.apiUrl}/participants/`, { params: this.buildHttpParams(params) });
  }

  getThreadParticipant(id: number): Observable<ThreadParticipant> {
    return this.get<ThreadParticipant>(`${this.apiUrl}/participants/${id}/`);
  }

  markRead(id: number): Observable<{ message: string; lastReadAt: string }> {
    return this.post<{ message: string; lastReadAt: string }>(`${this.apiUrl}/participants/${id}/mark_read/`, {});
  }

  updateNotificationSettings(id: number, notificationsEnabled: boolean): Observable<ThreadParticipant> {
    return this.post<ThreadParticipant>(`${this.apiUrl}/participants/${id}/update_settings/`, { notificationsEnabled });
  }

  getParticipantsForThread(threadId: string): Observable<PaginatedResponse<ThreadParticipant>> {
    return this.getThreadParticipants({ thread: threadId });
  }

  getModeratorsForThread(threadId: string): Observable<PaginatedResponse<ThreadParticipant>> {
    return this.getThreadParticipants({ thread: threadId, isModerator: true });
  }

  getRegularParticipantsForThread(threadId: string): Observable<PaginatedResponse<ThreadParticipant>> {
    return this.getThreadParticipants({ thread: threadId, isModerator: false });
  }

  getNotificationEnabledParticipants(threadId: string): Observable<PaginatedResponse<ThreadParticipant>> {
    return this.getThreadParticipants({ thread: threadId, notificationsEnabled: true });
  }

  getNotificationDisabledParticipants(threadId: string): Observable<PaginatedResponse<ThreadParticipant>> {
    return this.getThreadParticipants({ thread: threadId, notificationsEnabled: false });
  }
}
