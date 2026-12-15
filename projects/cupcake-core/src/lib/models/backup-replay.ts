export type BackupCrossAccountReplayPolicy = 'blocked' | 'admin_approval';

export type BackupReplayRequestStatus = 'pending' | 'approved' | 'denied' | 'expired' | 'used';

export interface BackupReplayRequest {
  id: number;
  requester: number;
  requesterUsername: string;
  sourceUsername: string;
  sourceUserId: number | null;
  backupCreatedAt: string | null;
  operationIds: string[];
  operationSummary: Record<string, number>;
  reason: string;
  status: BackupReplayRequestStatus;
  decidedBy: number | null;
  decidedByUsername: string | null;
  decidedAt: string | null;
  decisionNote: string;
  expiresAt: string | null;
  usedAt: string | null;
  createdAt: string;
}

export interface BackupReplayRequestQuery {
  status?: BackupReplayRequestStatus;
  limit?: number;
  offset?: number;
}

export interface PaginatedBackupReplayRequests {
  count: number;
  next: string | null;
  previous: string | null;
  results: BackupReplayRequest[];
}

export type DeletedResourceType =
  | 'project'
  | 'protocol'
  | 'section'
  | 'step'
  | 'step_reagent'
  | 'session'
  | 'time_keeper'
  | 'annotation'
  | 'reagent'
  | 'stored_reagent'
  | 'reagent_action'
  | 'instrument'
  | 'instrument_usage'
  | 'instrument_job';

export interface DeletedResourceQuery {
  type: DeletedResourceType;
  id: number;
}

export interface DeletedResource {
  type: DeletedResourceType;
  id: number;
  deletedAt: string;
  deletedBy: string | null;
}

export type ResourceAvailabilityStatus = 'available' | 'deleted' | 'unavailable';

export interface ResourceAvailability {
  type: DeletedResourceType;
  id: number;
  status: ResourceAvailabilityStatus;
  canChange: boolean;
  deletedAt: string | null;
  deletedBy: string | null;
  ownerId: number | null;
}
