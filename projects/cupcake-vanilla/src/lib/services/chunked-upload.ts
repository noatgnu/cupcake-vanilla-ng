import { Injectable, inject } from '@angular/core';
import { Observable, from, throwError } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { BaseApiService, SiteConfigService } from '@noatgnu/cupcake-core';
import jsSHA from 'jssha';

import {
  ChunkedUploadStatus,
  ChunkedUploadRequest,
  ChunkedUploadResponse,
  ChunkedUploadCompletionRequest,
  ChunkedUploadCompletionResponse
} from '../models';

@Injectable({
  providedIn: 'root'
})
export class ChunkedUploadService extends BaseApiService {
  private siteConfigService = inject(SiteConfigService);


  /**
   * Initialize or continue a chunked upload
   */
  uploadChunk(
    request: ChunkedUploadRequest,
    uploadId?: string,
    offset?: number,
    totalSize?: number
  ): Observable<ChunkedUploadResponse> {
    const fileSize = totalSize || request.file.size;
    const isChunkedUpload = offset !== undefined && totalSize !== undefined;

    const validation = this.siteConfigService.validateFileSize(fileSize, isChunkedUpload);
    if (!validation.valid) {
      return throwError(() => new Error(validation.message));
    }

    const formData = new FormData();
    formData.append('file', request.file);

    if (request.filename) {
      formData.append('filename', request.filename);
    }
    if (request.uploadSessionId) {
      formData.append('upload_session_id', request.uploadSessionId);
    }
    if (request.metadataTableId) {
      formData.append('metadata_table_id', request.metadataTableId.toString());
    }
    if (request.createPools !== undefined) {
      formData.append('create_pools', request.createPools.toString());
    }
    if (request.replaceExisting !== undefined) {
      formData.append('replace_existing', request.replaceExisting.toString());
    }
    if (request.overrideSampleCount !== undefined) {
      formData.append('override_sample_count', request.overrideSampleCount.toString());
    }
    if (request.importType) {
      formData.append('import_type', request.importType);
    }
    if (request.validateOnly !== undefined) {
      formData.append('validate_only', request.validateOnly.toString());
    }
    if (request.schemaNames?.length) {
      formData.append('schema_names', request.schemaNames.join(','));
    }
    if (request.skipOntology !== undefined) {
      formData.append('skip_ontology', request.skipOntology.toString());
    }
    if (request.useOlsCacheOnly !== undefined) {
      formData.append('use_ols_cache_only', request.useOlsCacheOnly.toString());
    }
    if (request.applySchemaTemplates !== undefined) {
      formData.append('apply_schema_templates', request.applySchemaTemplates.toString());
    }

    const url = uploadId
      ? `${this.apiUrl}/chunked-upload/${uploadId}/`
      : `${this.apiUrl}/chunked-upload/`;

    const httpOptions: any = {};

    if (isChunkedUpload) {
      const chunkEnd = offset + request.file.size - 1;
      httpOptions.headers = {
        'Content-Range': `bytes ${offset}-${chunkEnd}/${totalSize}`
      };
    }

    if (isChunkedUpload || uploadId) {
      return this.put<ChunkedUploadResponse>(url, formData, httpOptions);
    } else {
      return this.post<ChunkedUploadResponse>(url, formData, httpOptions);
    }
  }

  /**
   * Get chunked upload status
   */
  getUploadStatus(uploadId: string): Observable<ChunkedUploadStatus> {
    return this.get<ChunkedUploadStatus>(`${this.apiUrl}/chunked-upload/${uploadId}/`);
  }

  /**
   * Complete the chunked upload and process the file
   */
  completeUpload(uploadId: string, request?: ChunkedUploadCompletionRequest): Observable<ChunkedUploadCompletionResponse> {
    const formData = new FormData();

    if (request?.sha256) {
      formData.append('sha256', request.sha256);
    }
    if (request?.metadataTableId) {
      formData.append('metadata_table_id', request.metadataTableId.toString());
    }
    if (request?.createPools !== undefined) {
      formData.append('create_pools', request.createPools.toString());
    }
    if (request?.replaceExisting !== undefined) {
      formData.append('replace_existing', request.replaceExisting.toString());
    }
    if (request?.overrideSampleCount !== undefined) {
      formData.append('override_sample_count', request.overrideSampleCount.toString());
    }
    if (request?.importType) {
      formData.append('import_type', request.importType);
    }
    if (request?.validateOnly !== undefined) {
      formData.append('validate_only', request.validateOnly.toString());
    }
    if (request?.schemaNames?.length) {
      formData.append('schema_names', request.schemaNames.join(','));
    }
    if (request?.skipOntology !== undefined) {
      formData.append('skip_ontology', request.skipOntology.toString());
    }
    if (request?.useOlsCacheOnly !== undefined) {
      formData.append('use_ols_cache_only', request.useOlsCacheOnly.toString());
    }
    if (request?.applySchemaTemplates !== undefined) {
      formData.append('apply_schema_templates', request.applySchemaTemplates.toString());
    }

    return this.post<ChunkedUploadCompletionResponse>(`${this.apiUrl}/chunked-upload/${uploadId}/`, formData);
  }

  /**
   * Complete the chunked upload by uploading the entire file at once
   */
  completeUploadWithFile(request: ChunkedUploadRequest): Observable<ChunkedUploadCompletionResponse> {
    const hasher = new jsSHA('SHA-256', 'ARRAYBUFFER');
    const arrayBufferPromise = request.file.arrayBuffer();

    return from(arrayBufferPromise).pipe(
      switchMap((arrayBuffer) => {
        hasher.update(arrayBuffer);
        const hash = hasher.getHash('HEX');

        const formData = new FormData();
        formData.append('file', request.file);
        if (request.filename) {
          formData.append('filename', request.filename);
        }
        if (request.uploadSessionId) {
          formData.append('upload_session_id', request.uploadSessionId);
        }
        if (request.metadataTableId) {
          formData.append('metadata_table_id', request.metadataTableId.toString());
        }
        if (request.createPools !== undefined) {
          formData.append('create_pools', request.createPools.toString());
        }
        if (request.replaceExisting !== undefined) {
          formData.append('replace_existing', request.replaceExisting.toString());
        }
        if (request.overrideSampleCount !== undefined) {
          formData.append('override_sample_count', request.overrideSampleCount.toString());
        }
        if (request.importType) {
          formData.append('import_type', request.importType);
        }
        if (request.validateOnly !== undefined) {
          formData.append('validate_only', request.validateOnly.toString());
        }
        if (request.schemaNames?.length) {
          formData.append('schema_names', request.schemaNames.join(','));
        }
        if (request.skipOntology !== undefined) {
          formData.append('skip_ontology', request.skipOntology.toString());
        }
        if (request.useOlsCacheOnly !== undefined) {
          formData.append('use_ols_cache_only', request.useOlsCacheOnly.toString());
        }
        if (request.applySchemaTemplates !== undefined) {
          formData.append('apply_schema_templates', request.applySchemaTemplates.toString());
        }
        formData.append('sha256', hash);

        return this.post<ChunkedUploadCompletionResponse>(`${this.apiUrl}/chunked-upload/`, formData);
      })
    );

  }

  /**
   * Delete/cancel a chunked upload
   */
  cancelUpload(uploadId: string): Observable<void> {
    return this.delete<void>(`${this.apiUrl}/chunked-upload/${uploadId}/`);
  }

  /**
   * Helper method to upload a file in chunks with progress tracking
   */
  uploadFileInChunks(
    file: File,
    chunkSize: number = 1024 * 1024,
    options?: {
      metadataTableId?: number;
      createPools?: boolean;
      replaceExisting?: boolean;
      overrideSampleCount?: boolean;
      importType?: 'user_metadata' | 'staff_metadata' | 'both';
      uploadSessionId?: string;
      validateOnly?: boolean;
      schemaNames?: string[];
      skipOntology?: boolean;
      useOlsCacheOnly?: boolean;
      applySchemaTemplates?: boolean;
      onProgress?: (progress: number) => void;
    }
  ): Observable<ChunkedUploadCompletionResponse> {
    return new Observable(subscriber => {
      let uploadId: string | undefined;
      let offset = 0;
      const totalSize = file.size;
      const sha256 = new jsSHA('SHA-256', 'ARRAYBUFFER');
      if (totalSize <= chunkSize) {
        this.completeUploadWithFile({
          file: file,
          filename: file.name,
          uploadSessionId: options?.uploadSessionId,
          metadataTableId: options?.metadataTableId,
          createPools: options?.createPools,
          replaceExisting: options?.replaceExisting,
          overrideSampleCount: options?.overrideSampleCount,
          importType: options?.importType,
          validateOnly: options?.validateOnly,
          schemaNames: options?.schemaNames,
          skipOntology: options?.skipOntology,
          useOlsCacheOnly: options?.useOlsCacheOnly,
          applySchemaTemplates: options?.applySchemaTemplates
        }).subscribe({
          next: (result) => {
            subscriber.next(result);
            subscriber.complete();
          }
        })
        return;
      }
      const uploadNextChunk = () => {
        if (offset >= totalSize) {
          if (uploadId) {
            const calculatedHash = sha256.getHash('HEX');
            this.completeUpload(uploadId, {
              sha256: calculatedHash,
              metadataTableId: options?.metadataTableId,
              createPools: options?.createPools,
              replaceExisting: options?.replaceExisting,
              overrideSampleCount: options?.overrideSampleCount,
              importType: options?.importType,
              validateOnly: options?.validateOnly,
              schemaNames: options?.schemaNames,
              skipOntology: options?.skipOntology,
              useOlsCacheOnly: options?.useOlsCacheOnly,
              applySchemaTemplates: options?.applySchemaTemplates
            }).subscribe({
              next: (result) => {
                subscriber.next(result);
                subscriber.complete();
              },
              error: (error) => subscriber.error(error)
            });
          } else {
            subscriber.error(new Error('Upload failed: No upload ID'));
          }
          return;
        }

        const end = Math.min(offset + chunkSize, totalSize);
        const chunk = file.slice(offset, end);
        const chunkFile = new File([chunk], file.name, { type: file.type });

        chunk.arrayBuffer().then(arrayBuffer => {
          sha256.update(arrayBuffer);

          this.uploadChunk({
            file: chunkFile,
            filename: file.name,
            uploadSessionId: options?.uploadSessionId,
            metadataTableId: options?.metadataTableId,
            createPools: options?.createPools,
            replaceExisting: options?.replaceExisting,
            overrideSampleCount: options?.overrideSampleCount,
            importType: options?.importType,
            validateOnly: options?.validateOnly,
            schemaNames: options?.schemaNames,
            skipOntology: options?.skipOntology,
            useOlsCacheOnly: options?.useOlsCacheOnly,
            applySchemaTemplates: options?.applySchemaTemplates
          }, uploadId, offset, totalSize).subscribe({
            next: (response) => {
              uploadId = response.id;
              offset = response.offset;

              const progress = (offset / totalSize) * 100;
              if (options?.onProgress) {
                options.onProgress(progress);
              }

              uploadNextChunk();
            },
            error: (error) => subscriber.error(error)
          });
        }).catch(error => subscriber.error(error));
      };

      uploadNextChunk();
    });
  }
}
