import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { BaseApiService } from '@noatgnu/cupcake-core';

import {
  PaginatedResponse,
  SessionAnnotationFolder
} from '../models';

export interface SessionAnnotationFolderQueryParams {
  session?: number;
  folder?: number;
  limit?: number;
  offset?: number;
  ordering?: string;
}

@Injectable({
  providedIn: 'root'
})
export class SessionAnnotationFolderService extends BaseApiService {
  getSessionAnnotationFolders(params?: SessionAnnotationFolderQueryParams): Observable<PaginatedResponse<SessionAnnotationFolder>> {
    return this.get<PaginatedResponse<SessionAnnotationFolder>>(`${this.apiUrl}/session-annotation-folders/`,
      { params: this.buildHttpParams(params) });
  }

  getSessionAnnotationFolder(id: number): Observable<SessionAnnotationFolder> {
    return this.get<SessionAnnotationFolder>(`${this.apiUrl}/session-annotation-folders/${id}/`);
  }

  attachFolderToSession(sessionId: number, folderId: number): Observable<SessionAnnotationFolder> {
    return this.post<SessionAnnotationFolder>(`${this.apiUrl}/session-annotation-folders/`, { session: sessionId, folder: folderId });
  }

  detachFolderFromSession(id: number): Observable<void> {
    return this.delete<void>(`${this.apiUrl}/session-annotation-folders/${id}/`);
  }
}
