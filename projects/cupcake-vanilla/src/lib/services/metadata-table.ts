import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { BaseApiService } from '@noatgnu/cupcake-core';

import {
  MetadataTable,
  MetadataTableCreateRequest,
  MetadataTableUpdateRequest,
  MetadataTableQueryResponse,
  MetadataColumn,
  PaginatedResponse,
  SampleCountValidationRequest,
  SampleCountValidationResponse,
  SampleCountConfirmationError,
  SamplesRemovedResponse,
  AdvancedAutofillRequest,
  AdvancedAutofillResponse,
  ColumnOverrideMappingEntry,
  ColumnOverrideImportOptions,
  ColumnOverrideSuggestResult,
  ColumnOverridePreviewResult,
  ColumnOverrideCommitResult,
  ShareTokenResponse,
  CombineTablesRequest,
  CombineTablesRowwiseRequest,
  CombineTablesResponse,
} from '../models';

export interface MetadataTableQueryParams {
  search?: string;
  ownerId?: number;
  labGroupId?: number;
  isPublished?: boolean;
  isLocked?: boolean;
  showShared?: boolean;
  adminView?: boolean;
  limit?: number;
  offset?: number;
  ordering?: string;
  columnName?: string;
  columnValue?: string;
  columnType?: string;
  columnMatch?: 'contains' | 'exact';
}

@Injectable({
  providedIn: 'root'
})
export class MetadataTableService extends BaseApiService {

  /**
   * Get all metadata tables with optional filtering
   */
  getMetadataTables(params?: MetadataTableQueryParams): Observable<MetadataTableQueryResponse> {
    const httpParams = this.buildHttpParams(params);
    return this.get<MetadataTableQueryResponse>(`${this.apiUrl}/metadata-tables/`, { params: httpParams });
  }

  /**
   * Get a single metadata table by ID
   */
  getMetadataTable(id: number): Observable<MetadataTable> {
    return this.get<MetadataTable>(`${this.apiUrl}/metadata-tables/${id}/`);
  }

  /**
   * Create a new metadata table
   */
  createMetadataTable(table: MetadataTableCreateRequest): Observable<MetadataTable> {
    return this.post<MetadataTable>(`${this.apiUrl}/metadata-tables/`, table);
  }

  /**
   * Update an existing metadata table
   */
  updateMetadataTable(id: number, table: MetadataTableUpdateRequest): Observable<MetadataTable> {
    return this.put<MetadataTable>(`${this.apiUrl}/metadata-tables/${id}/`, table);
  }

  /**
   * Partially update a metadata table
   */
  patchMetadataTable(id: number, table: Partial<MetadataTableUpdateRequest>): Observable<MetadataTable> {
    return this.patch<MetadataTable>(`${this.apiUrl}/metadata-tables/${id}/`, table);
  }

  /**
   * Delete a metadata table
   */
  deleteMetadataTable(id: number): Observable<void> {
    return this.delete<void>(`${this.apiUrl}/metadata-tables/${id}/`);
  }

  /**
   * Add a column to the metadata table
   */
  addColumn(id: number, columnData: any, position?: number): Observable<{ message: string; column: MetadataColumn }> {
    return this.post<{ message: string; column: MetadataColumn }>(`${this.apiUrl}/metadata-tables/${id}/add_column/`, {
      column_data: columnData,
      position
    });
  }

  /**
   * Add a column with automatic reordering
   */
  addColumnWithAutoReorder(id: number, request: { columnData: any }): Observable<{ message: string; column: MetadataColumn; reordered: boolean; schemaIdsUsed: number[] }> {
    return this.post<{ message: string; column: MetadataColumn; reordered: boolean; schemaIdsUsed: number[] }>(`${this.apiUrl}/metadata-tables/${id}/add_column_with_auto_reorder/`, request);
  }

  /**
   * Remove a column from the metadata table
   */
  removeColumn(id: number, columnId: number): Observable<{ message: string }> {
    return this.post<{ message: string }>(`${this.apiUrl}/metadata-tables/${id}/remove_column/`, {
      column_id: columnId
    });
  }

  /**
   * Reorder a column in the metadata table
   */
  reorderColumn(id: number, columnId: number, newPosition: number): Observable<{ message: string }> {
    return this.post<{ message: string }>(`${this.apiUrl}/metadata-tables/${id}/reorder_column/`, {
      column_id: columnId,
      new_position: newPosition
    });
  }

  /**
   * Normalize column positions
   */
  normalizeColumnPositions(id: number): Observable<{ message: string }> {
    return this.post<{ message: string }>(`${this.apiUrl}/metadata-tables/${id}/normalize_column_positions/`, {});
  }

  /**
   * Start async reordering of table columns by schema
   */
  reorderColumnsBySchemaAsync(id: number, schemaIds?: number[]): Observable<{
    taskId: string;
    message: string;
    metadataTableId: number;
    schemaIds: number[];
  }> {
    return this.post<{
      taskId: string;
      message: string;
      metadataTableId: number;
      schemaIds: number[];
    }>(`${this.apiUrl}/metadata-tables/${id}/reorder_columns_by_schema_async/`, {
      schemaIds: schemaIds || []
    });
  }

  /**
   * Get all tables (admin only)
   */
  getAdminAllTables(): Observable<MetadataTable[]> {
    return this.get<MetadataTable[]>(`${this.apiUrl}/metadata-tables/admin_all_tables/`);
  }

  /**
   * Search metadata tables
   */
  searchMetadataTables(query: string): Observable<MetadataTableQueryResponse> {
    return this.getMetadataTables({ search: query });
  }

  /**
   * Find tables that contain a column matching the given name and/or value
   */
  findByColumnContent(params: {
    columnName?: string;
    columnValue?: string;
    columnType?: string;
    columnMatch?: 'contains' | 'exact';
    showShared?: boolean;
    limit?: number;
    offset?: number;
  }): Observable<MetadataTableQueryResponse> {
    return this.getMetadataTables(params);
  }

  /**
   * Get metadata tables by owner
   */
  getMetadataTablesByOwner(ownerId: number): Observable<MetadataTableQueryResponse> {
    return this.getMetadataTables({ ownerId: ownerId });
  }

  /**
   * Get shared metadata tables
   */
  getSharedMetadataTables(): Observable<MetadataTableQueryResponse> {
    return this.getMetadataTables({ showShared: true });
  }

  /**
   * Combine columns column-wise
   */
  combineColumnwise(request: CombineTablesRequest): Observable<CombineTablesResponse> {
    return this.post<CombineTablesResponse>(`${this.apiUrl}/metadata-tables/combine_columnwise/`, request);
  }

  /**
   * Combine columns row-wise
   */
  combineRowwise(request: CombineTablesRowwiseRequest): Observable<CombineTablesResponse> {
    return this.post<CombineTablesResponse>(`${this.apiUrl}/metadata-tables/combine_rowwise/`, request);
  }

  validateSampleCountChange(id: number, request: SampleCountValidationRequest): Observable<SampleCountValidationResponse> {
    return this.post<SampleCountValidationResponse>(`${this.apiUrl}/metadata-tables/${id}/validate_sample_count_change/`, request);
  }

  updateSampleCount(id: number, newSampleCount: number, confirmed: boolean = false): Observable<{ message: string; oldSampleCount: number; newSampleCount: number; cleanupPerformed: boolean }> {
    return this.post<{ message: string; oldSampleCount: number; newSampleCount: number; cleanupPerformed: boolean }>(`${this.apiUrl}/metadata-tables/${id}/update_sample_count/`, {
      newSampleCount,
      confirmed
    });
  }

  /**
   * Remove the given 1-based samples, numbering the remaining ones in their current order.
   */
  removeSamples(id: number, sampleIndices: number[]): Observable<SamplesRemovedResponse> {
    return this.post<SamplesRemovedResponse>(`${this.apiUrl}/metadata-tables/${id}/remove_samples/`, { sampleIndices });
  }

  /**
   * Replace all occurrences of a specific value across columns in this table
   */
  replaceColumnValue(id: number, request: {
    oldValue: string;
    newValue: string;
    columnId?: number;
    columnName?: string;
    updatePools?: boolean;
  }): Observable<{
    message: string;
    oldValue: string;
    newValue: string;
    columnsChecked: number;
    columnsUpdated: number;
    modifiersMerged: number;
    modifiersDeleted: number;
    samplesRevertedToDefault: number;
    poolColumnsUpdated: number;
  }> {
    return this.post(`${this.apiUrl}/metadata-tables/${id}/replace_column_value/`, request);
  }

  /**
   * Bulk delete columns from a metadata table
   */
  bulkDeleteColumns(id: number, request: {
    columnIds: number[];
  }): Observable<{
    message: string;
    deletedCount: number;
    deletedColumns: Array<{id: number; name: string}>;
    permissionDeniedColumns: Array<{id: number; name: string}>;
  }> {
    return this.post(`${this.apiUrl}/metadata-tables/${id}/bulk_delete_columns/`, request);
  }

  /**
   * Bulk update staff-only status for columns
   */
  bulkUpdateStaffOnly(id: number, request: {
    columnIds: number[];
    staffOnly: boolean;
  }): Observable<{
    message: string;
    updatedCount: number;
    updatedColumns: Array<{id: number; name: string; staffOnly: boolean}>;
    permissionDeniedColumns: Array<{id: number; name: string}>;
    staffOnly: boolean;
  }> {
    return this.post(`${this.apiUrl}/metadata-tables/${id}/bulk_update_staff_only/`, request);
  }

  advancedAutofill(id: number, request: AdvancedAutofillRequest): Observable<AdvancedAutofillResponse> {
    return this.post<AdvancedAutofillResponse>(`${this.apiUrl}/metadata-tables/${id}/advanced_autofill/`, request);
  }

  suggestColumnMapping(tableId: number, file: File, algorithm: 'name' | 'position' | 'none'): Observable<ColumnOverrideSuggestResult> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('algorithm', algorithm);
    return this.post<ColumnOverrideSuggestResult>(`${this.apiUrl}/metadata-tables/${tableId}/suggest_column_mapping/`, formData);
  }

  previewColumnOverride(tableId: number, file: File, mapping: ColumnOverrideMappingEntry[], options: ColumnOverrideImportOptions): Observable<ColumnOverridePreviewResult> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('column_mapping', JSON.stringify(mapping));
    formData.append('update_value', String(options.updateValue));
    formData.append('update_modifiers', String(options.updateModifiers));
    formData.append('normalize_ontology', 'false');
    return this.post<ColumnOverridePreviewResult>(`${this.apiUrl}/metadata-tables/${tableId}/preview_column_override/`, formData);
  }

  commitColumnOverride(tableId: number, file: File, mapping: ColumnOverrideMappingEntry[], options: ColumnOverrideImportOptions): Observable<ColumnOverrideCommitResult> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('column_mapping', JSON.stringify(mapping));
    formData.append('update_value', String(options.updateValue));
    formData.append('update_modifiers', String(options.updateModifiers));
    formData.append('normalize_ontology', String(options.normalizeOntology ?? true));
    return this.post<ColumnOverrideCommitResult>(`${this.apiUrl}/metadata-tables/${tableId}/commit_column_override/`, formData);
  }

  /**
   * Generate a new share token for a metadata table (owner only)
   */
  generateShareToken(tableId: number): Observable<ShareTokenResponse> {
    return this.post<ShareTokenResponse>(`${this.apiUrl}/metadata-tables/${tableId}/generate_share_token/`, {});
  }

  /**
   * Revoke the share token for a metadata table (owner only)
   */
  revokeShareToken(tableId: number): Observable<void> {
    return this.delete<void>(`${this.apiUrl}/metadata-tables/${tableId}/revoke_share_token/`);
  }

  /**
   * Retrieve a shared table by its public token (no authentication required)
   */
  getSharedTable(token: string): Observable<MetadataTable> {
    return this.get<MetadataTable>(`${this.apiUrl}/shared-tables/${token}/`);
  }
}