import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { BaseApiService } from '@noatgnu/cupcake-core';

import {
  ProtocolSection,
  PaginatedResponse,
  ProtocolStep
} from '../models';

export interface ProtocolSectionQueryParams {
  protocol?: number;
  order?: number;
  limit?: number;
  offset?: number;
  ordering?: string;
}

export interface ProtocolSectionCreateRequest {
  protocol: number;
  sectionDescription?: string;
  sectionDuration?: number;
  order: number;
}

export interface ProtocolSectionUpdateRequest {
  sectionDescription?: string;
  sectionDuration?: number;
  order?: number;
}

@Injectable({
  providedIn: 'root'
})
export class ProtocolSectionService extends BaseApiService {

  /**
   * Get all protocol sections with optional filtering
   */
  getProtocolSections(params?: ProtocolSectionQueryParams): Observable<PaginatedResponse<ProtocolSection>> {
    const httpParams = this.buildHttpParams(params);
    return this.get<PaginatedResponse<ProtocolSection>>(`${this.apiUrl}/sections/`, { params: httpParams });
  }

  getProtocolSection(id: number): Observable<ProtocolSection> {
    return this.get<ProtocolSection>(`${this.apiUrl}/sections/${id}/`);
  }

  createProtocolSection(section: ProtocolSectionCreateRequest): Observable<ProtocolSection> {
    return this.post<ProtocolSection>(`${this.apiUrl}/sections/`, section);
  }

  updateProtocolSection(id: number, section: ProtocolSectionUpdateRequest): Observable<ProtocolSection> {
    return this.put<ProtocolSection>(`${this.apiUrl}/sections/${id}/`, section);
  }

  patchProtocolSection(id: number, section: Partial<ProtocolSectionUpdateRequest>): Observable<ProtocolSection> {
    return this.patch<ProtocolSection>(`${this.apiUrl}/sections/${id}/`, section);
  }

  deleteProtocolSection(id: number): Observable<void> {
    return this.delete<void>(`${this.apiUrl}/sections/${id}/`);
  }

  /**
   * Get sections for a specific protocol
   */
  getSectionsByProtocol(protocolId: number): Observable<PaginatedResponse<ProtocolSection>> {
    return this.getProtocolSections({ protocol: protocolId });
  }

  getStepsInOrder(sectionId: number): Observable<ProtocolStep[]> {
    return this.get<ProtocolStep[]>(`${this.apiUrl}/sections/${sectionId}/steps_in_order/`);
  }

  getStepsByOrder(sectionId: number): Observable<ProtocolStep[]> {
    return this.get<ProtocolStep[]>(`${this.apiUrl}/sections/${sectionId}/steps_by_order/`);
  }

  getFirstStep(sectionId: number): Observable<ProtocolStep | null> {
    return this.get<ProtocolStep | { message: string }>(`${this.apiUrl}/sections/${sectionId}/first_step/`)
      .pipe(map(result => ('id' in result ? result as ProtocolStep : null)));
  }

  getLastStep(sectionId: number): Observable<ProtocolStep | null> {
    return this.get<ProtocolStep | { message: string }>(`${this.apiUrl}/sections/${sectionId}/last_step/`)
      .pipe(map(result => ('id' in result ? result as ProtocolStep : null)));
  }

  reorderSectionSteps(sectionId: number): Observable<{ message: string }> {
    return this.post<{ message: string }>(`${this.apiUrl}/sections/${sectionId}/reorder_steps/`, {});
  }

  moveSectionToOrder(sectionId: number, order: number): Observable<{ message: string; section: ProtocolSection }> {
    return this.post<{ message: string; section: ProtocolSection }>(`${this.apiUrl}/sections/${sectionId}/move_to_order/`, { order });
  }
}
