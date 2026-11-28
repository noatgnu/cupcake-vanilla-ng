import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { BaseApiService } from '@noatgnu/cupcake-core';

import { PaginatedResponse, UserBlock } from '../models';

/**
 * The users the signed-in user has blocked. Neither can start threads with, add to threads or notify the other,
 * and the blocked user's messages and notifications are hidden.
 */
@Injectable({
  providedIn: 'root'
})
export class UserBlockService extends BaseApiService {

  getBlocks(params?: { limit?: number; offset?: number }): Observable<PaginatedResponse<UserBlock>> {
    return this.get<PaginatedResponse<UserBlock>>(`${this.apiUrl}/blocks/`, { params: this.buildHttpParams(params) });
  }

  block(userId: number): Observable<UserBlock> {
    return this.post<UserBlock>(`${this.apiUrl}/blocks/`, { blocked: userId });
  }

  unblock(blockId: number): Observable<void> {
    return this.delete<void>(`${this.apiUrl}/blocks/${blockId}/`);
  }
}
