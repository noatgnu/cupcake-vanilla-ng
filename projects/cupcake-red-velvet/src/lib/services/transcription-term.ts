import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { BaseApiService } from '@noatgnu/cupcake-core';

import {
  PaginatedResponse,
  TranscriptionTerm,
  TranscriptionTermCreateRequest,
  TranscriptionTermQueryParams,
  TranscriptionTermUpdateRequest
} from '../models';

@Injectable({
  providedIn: 'root'
})
export class TranscriptionTermService extends BaseApiService {
  getTranscriptionTerms(params?: TranscriptionTermQueryParams): Observable<PaginatedResponse<TranscriptionTerm>> {
    const httpParams = this.buildHttpParams(params);
    return this.get<PaginatedResponse<TranscriptionTerm>>(`${this.apiUrl}/transcription-terms/`, { params: httpParams });
  }

  getTranscriptionTerm(id: number): Observable<TranscriptionTerm> {
    return this.get<TranscriptionTerm>(`${this.apiUrl}/transcription-terms/${id}/`);
  }

  createTranscriptionTerm(term: TranscriptionTermCreateRequest): Observable<TranscriptionTerm> {
    return this.post<TranscriptionTerm>(`${this.apiUrl}/transcription-terms/`, term);
  }

  updateTranscriptionTerm(id: number, term: TranscriptionTermUpdateRequest): Observable<TranscriptionTerm> {
    return this.patch<TranscriptionTerm>(`${this.apiUrl}/transcription-terms/${id}/`, term);
  }

  deleteTranscriptionTerm(id: number): Observable<void> {
    return this.delete<void>(`${this.apiUrl}/transcription-terms/${id}/`);
  }

  getGlobalTerms(): Observable<PaginatedResponse<TranscriptionTerm>> {
    return this.getTranscriptionTerms({ scope: 'global' });
  }

  getProjectTerms(projectId: number): Observable<PaginatedResponse<TranscriptionTerm>> {
    return this.getTranscriptionTerms({ scope: 'project', project: projectId });
  }

  getProtocolTerms(protocolId: number): Observable<PaginatedResponse<TranscriptionTerm>> {
    return this.getTranscriptionTerms({ scope: 'protocol', protocol: protocolId });
  }
}
