import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { BaseApiService } from '@noatgnu/cupcake-core';

import {
  ProtocolRating,
  ProtocolRatingRequest,
  PaginatedResponse
} from '../models';

export interface ProtocolRatingQueryParams {
  protocol?: number;
  user?: number;
  complexityRating?: number;
  durationRating?: number;
  limit?: number;
  offset?: number;
  ordering?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ProtocolRatingService extends BaseApiService {

  /**
   * Get all protocol ratings with optional filtering
   */
  getProtocolRatings(params?: ProtocolRatingQueryParams): Observable<PaginatedResponse<ProtocolRating>> {
    const httpParams = this.buildHttpParams(params);
    return this.get<PaginatedResponse<ProtocolRating>>(`${this.apiUrl}/ratings/`, { params: httpParams });
  }

  /**
   * Get a single protocol rating by ID
   */
  getProtocolRating(id: number): Observable<ProtocolRating> {
    return this.get<ProtocolRating>(`${this.apiUrl}/ratings/${id}/`);
  }

  /**
   * Create a new protocol rating
   */
  createProtocolRating(rating: ProtocolRatingRequest): Observable<ProtocolRating> {
    return this.post<ProtocolRating>(`${this.apiUrl}/ratings/`, rating);
  }

  /**
   * Update an existing protocol rating
   */
  updateProtocolRating(id: number, rating: ProtocolRatingRequest): Observable<ProtocolRating> {
    return this.put<ProtocolRating>(`${this.apiUrl}/ratings/${id}/`, rating);
  }

  /**
   * Partially update a protocol rating
   */
  patchProtocolRating(id: number, rating: Partial<ProtocolRatingRequest>): Observable<ProtocolRating> {
    return this.patch<ProtocolRating>(`${this.apiUrl}/ratings/${id}/`, rating);
  }

  /**
   * Delete a protocol rating
   */
  deleteProtocolRating(id: number): Observable<void> {
    return this.delete<void>(`${this.apiUrl}/ratings/${id}/`);
  }

  /**
   * Get ratings for a specific protocol
   */
  getRatingsByProtocol(protocolId: number): Observable<PaginatedResponse<ProtocolRating>> {
    return this.getProtocolRatings({ protocol: protocolId });
  }

  /**
   * Get ratings by a specific user
   */
  getRatingsByUser(userId: number): Observable<PaginatedResponse<ProtocolRating>> {
    return this.getProtocolRatings({ user: userId });
  }

  /**
   * Get ratings by complexity level
   */
  getRatingsByComplexity(complexity: number): Observable<PaginatedResponse<ProtocolRating>> {
    return this.getProtocolRatings({ complexityRating: complexity });
  }

  /**
   * Get ratings by duration level
   */
  getRatingsByDuration(duration: number): Observable<PaginatedResponse<ProtocolRating>> {
    return this.getProtocolRatings({ durationRating: duration });
  }

  getMyRatings(): Observable<ProtocolRating[]> {
    return this.get<ProtocolRating[]>(`${this.apiUrl}/ratings/my_ratings/`);
  }

  rateProtocol(protocolId: number, complexityRating: number, durationRating: number): Observable<{ message: string; rating: ProtocolRating }> {
    return this.post<{ message: string; rating: ProtocolRating }>(`${this.apiUrl}/ratings/rate_protocol/`,
      { protocolId, complexityRating, durationRating });
  }
}
