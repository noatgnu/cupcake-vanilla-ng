import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';

import {
  BackupReplayRequest,
  BackupReplayRequestQuery,
  DeletedResource,
  DeletedResourceQuery,
  PaginatedBackupReplayRequests,
  ResourceAvailability
} from '../models/backup-replay';
import { BaseApiService } from './base-api';

@Injectable({ providedIn: 'root' })
export class BackupReplayService extends BaseApiService {

  private get base(): string {
    return `${this.apiUrl}/backup-replay-requests`;
  }

  listRequests(query: BackupReplayRequestQuery = {}): Observable<PaginatedBackupReplayRequests> {
    return this.get<PaginatedBackupReplayRequests>(`${this.base}/`, { params: this.buildHttpParams(query) });
  }

  getRequest(id: number): Observable<BackupReplayRequest> {
    return this.get<BackupReplayRequest>(`${this.base}/${id}/`);
  }

  approve(id: number, note = ''): Observable<BackupReplayRequest> {
    return this.post<BackupReplayRequest>(`${this.base}/${id}/approve/`, { note });
  }

  deny(id: number, note = ''): Observable<BackupReplayRequest> {
    return this.post<BackupReplayRequest>(`${this.base}/${id}/deny/`, { note });
  }

  lookupDeletedResources(items: DeletedResourceQuery[]): Observable<DeletedResource[]> {
    return this.post<{ results: DeletedResource[] }>(`${this.apiUrl}/deleted-resources/lookup/`, { items })
      .pipe(map(response => response.results));
  }

  checkResourceAvailability(items: DeletedResourceQuery[]): Observable<ResourceAvailability[]> {
    return this.post<{ results: ResourceAvailability[] }>(`${this.apiUrl}/resource-availability/`, { items })
      .pipe(map(response => response.results));
  }
}
