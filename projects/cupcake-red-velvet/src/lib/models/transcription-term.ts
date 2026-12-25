import { BaseTimestampedModel } from './base';

export type TranscriptionTermScope = 'global' | 'project' | 'protocol';

export interface TranscriptionTerm extends BaseTimestampedModel {
  id: number;
  text: string;
  spokenForm: string;
  scope: TranscriptionTermScope;
  project: number | null;
  protocol: number | null;
  owner: number;
  ownerUsername: string;
  canEdit: boolean;
}

export interface TranscriptionTermCreateRequest {
  text: string;
  spokenForm?: string;
  scope: TranscriptionTermScope;
  project?: number | null;
  protocol?: number | null;
}

export interface TranscriptionTermUpdateRequest {
  text?: string;
  spokenForm?: string;
}

export interface TranscriptionTermQueryParams {
  scope?: TranscriptionTermScope;
  project?: number;
  protocol?: number;
  limit?: number;
  offset?: number;
}
