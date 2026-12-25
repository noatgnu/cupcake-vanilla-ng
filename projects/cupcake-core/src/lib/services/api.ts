import { Injectable, inject } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { ResourceService } from './resource';
import {
  SiteConfig,
  AuthConfig,
  RegistrationStatus,
  User,
  UserCreateRequest,
  UserRegistrationRequest,
  UserResponse,
  UserListResponse,
  PasswordChangeRequest,
  PasswordChangeResponse,
  AdminPasswordResetRequest,
  PasswordResetRequest,
  PasswordResetConfirmRequest,
  UserProfileUpdateRequest,
  EmailChangeRequest,
  EmailChangeConfirmRequest,
  Annotation,
  AnnotationFolder,
  AnnotationCreateRequest,
  AnnotationUpdateRequest,
  AnnotationFolderCreateRequest,
  AnnotationFolderUpdateRequest,
  ResourcePermission,
  ResourcePermissionCreateRequest,
  ResourcePermissionUpdateRequest,
  BulkPermissionRequest,
  RemoteHost,
  RemoteHostCreateRequest,
  RemoteHostUpdateRequest,
  AnnotationFolderContents
} from '../models';
import { BaseApiService } from './base-api';

@Injectable({
  providedIn: 'root'
})
export class ApiService extends BaseApiService {
  private resourceService = inject(ResourceService);

  public override get<T>(url: string, options?: object): Observable<T> {
    return super.get<T>(url, options);
  }

  public override post<T>(url: string, body: unknown, options?: object): Observable<T> {
    return super.post<T>(url, body, options);
  }

  public override put<T>(url: string, body: unknown, options?: object): Observable<T> {
    return super.put<T>(url, body, options);
  }

  public override patch<T>(url: string, body: unknown, options?: object): Observable<T> {
    return super.patch<T>(url, body, options);
  }

  public override delete<T>(url: string, options?: object): Observable<T> {
    return super.delete<T>(url, options);
  }

  // USER PROFILE
  getUserProfile(): Observable<{user: User}> {
    return this.get<{user: User}>(`${this.apiUrl}/auth/profile/`);
  }


  // ===================================================================
  // SITE CONFIGURATION METHODS
  // ===================================================================

  getSiteConfig(): Observable<SiteConfig[]> {
    return this.get<{ results: SiteConfig[] }>(`${this.apiUrl}/site-config/`).pipe(
      map(response => response.results)
    );
  }

  updateSiteConfig(id: number, config: Partial<SiteConfig>): Observable<SiteConfig> {
    return this.patch<SiteConfig>(`${this.apiUrl}/site-config/${id}/`, config);
  }

  // ===================================================================
  // USER MANAGEMENT METHODS
  // ===================================================================

  // Admin-only user management
  getUsers(params?: {
    isStaff?: boolean;
    isActive?: boolean;
    search?: string;
    limit?: number;
    offset?: number;
  }): Observable<UserListResponse> {
    let httpParams = new HttpParams();
    if (params?.isStaff !== undefined) httpParams = httpParams.set('is_staff', params.isStaff.toString());
    if (params?.isActive !== undefined) httpParams = httpParams.set('is_active', params.isActive.toString());
    if (params?.search) httpParams = httpParams.set('search', params.search);
    if (params?.limit) httpParams = httpParams.set('limit', params.limit.toString());
    if (params?.offset !== undefined) httpParams = httpParams.set('offset', params.offset.toString());

    return this.get<UserListResponse>(`${this.apiUrl}/users/`, { params: httpParams });
  }

  getUser(id: number): Observable<User> {
    return this.get<User>(`${this.apiUrl}/users/${id}/`);
  }

  createUser(userData: UserCreateRequest): Observable<UserResponse> {
    return this.post<UserResponse>(`${this.apiUrl}/users/admin_create/`, userData);
  }

  updateUser(id: number, userData: Partial<User>): Observable<User> {
    return this.patch<User>(`${this.apiUrl}/users/${id}/`, userData);
  }

  deleteUser(id: number): Observable<void> {
    return this.delete<void>(`${this.apiUrl}/users/${id}/`);
  }

  // Public user registration
  registerUser(userData: UserRegistrationRequest): Observable<UserResponse> {
    return this.post<UserResponse>(`${this.apiUrl}/users/register/`, userData);
  }

  // Authentication configuration
  getAuthConfig(): Observable<AuthConfig> {
    return this.get<AuthConfig>(`${this.apiUrl}/users/auth_config/`);
  }

  getRegistrationStatus(): Observable<RegistrationStatus> {
    return this.get<RegistrationStatus>(`${this.apiUrl}/users/registration_status/`);
  }

  // ===================================================================
  // PASSWORD MANAGEMENT METHODS
  // ===================================================================

  // User password change (authenticated user)
  changePassword(passwordData: PasswordChangeRequest): Observable<PasswordChangeResponse> {
    return this.post<PasswordChangeResponse>(`${this.apiUrl}/users/change_password/`, passwordData);
  }

  // User profile update
  updateProfile(profileData: UserProfileUpdateRequest): Observable<UserResponse> {
    return this.post<UserResponse>(`${this.apiUrl}/users/update_profile/`, profileData);
  }

  // Email change with verification
  requestEmailChange(emailData: EmailChangeRequest): Observable<{message: string, new_email: string}> {
    return this.post<{message: string, new_email: string}>(`${this.apiUrl}/users/request_email_change/`, emailData);
  }

  confirmEmailChange(confirmData: EmailChangeConfirmRequest): Observable<{message: string}> {
    return this.post<{message: string}>(`${this.apiUrl}/users/confirm_email_change/`, confirmData);
  }

  // Admin password reset
  resetUserPassword(userId: number, passwordData: AdminPasswordResetRequest): Observable<PasswordChangeResponse> {
    return this.post<PasswordChangeResponse>(`${this.apiUrl}/users/${userId}/reset_password/`, passwordData);
  }

  // Password reset request (forgot password)
  requestPasswordReset(resetData: PasswordResetRequest): Observable<PasswordChangeResponse> {
    return this.post<PasswordChangeResponse>(`${this.apiUrl}/users/request_password_reset/`, resetData);
  }

  // Confirm password reset with token
  confirmPasswordReset(confirmData: PasswordResetConfirmRequest): Observable<PasswordChangeResponse> {
    return this.post<PasswordChangeResponse>(`${this.apiUrl}/users/confirm_password_reset/`, confirmData);
  }

  // ===================================================================
  // ACCOUNT LINKING METHODS
  // ===================================================================

  // Link ORCID to current user account
  linkOrcid(orcidData: { orcidId: string; verificationCode?: string }): Observable<any> {
    return this.post<any>(`${this.apiUrl}/users/link_orcid/`, orcidData);
  }

  // Unlink ORCID from current user account
  unlinkOrcid(): Observable<PasswordChangeResponse> {
    return this.delete<PasswordChangeResponse>(`${this.apiUrl}/users/unlink_orcid/`);
  }

  // Detect duplicate accounts
  detectDuplicateAccounts(searchData: {
    email?: string;
    orcidId?: string;
    firstName?: string;
    lastName?: string;
  }): Observable<any> {
    return this.post<any>(`${this.apiUrl}/users/detect_duplicates/`, searchData);
  }

  // Request account merge
  requestAccountMerge(mergeData: {
    duplicateUserId: number;
    reason: string;
  }): Observable<any> {
    return this.post<any>(`${this.apiUrl}/users/request_merge/`, mergeData);
  }

  // ANNOTATION MANAGEMENT

  getAnnotationFolders(params?: {
    search?: string;
    parentFolder?: number;
    isSharedDocumentFolder?: boolean;
    labGroup?: number;
    limit?: number;
    offset?: number;
  }): Observable<{count: number, results: AnnotationFolder[]}> {
    const httpParams = this.buildHttpParams(params);
    return this.get<any>(`${this.apiUrl}/annotation-folders/`, { params: httpParams }).pipe(
      map(response => ({
        ...response,
        results: response.results.map((folder: any) => this.resourceService.transformLegacyResource(folder))
      }))
    );
  }

  getAnnotationFolder(id: number): Observable<AnnotationFolder> {
    return this.get<any>(`${this.apiUrl}/annotation-folders/${id}/`).pipe(
      map(response => this.resourceService.transformLegacyResource(response))
    );
  }

  createAnnotationFolder(folderData: AnnotationFolderCreateRequest): Observable<AnnotationFolder> {
    return this.post<any>(`${this.apiUrl}/annotation-folders/`, folderData).pipe(
      map(response => this.resourceService.transformLegacyResource(response))
    );
  }

  updateAnnotationFolder(id: number, folderData: AnnotationFolderUpdateRequest): Observable<AnnotationFolder> {
    return this.patch<any>(`${this.apiUrl}/annotation-folders/${id}/`, folderData).pipe(
      map(response => this.resourceService.transformLegacyResource(response))
    );
  }

  deleteAnnotationFolder(id: number): Observable<void> {
    return this.delete<void>(`${this.apiUrl}/annotation-folders/${id}/`);
  }

  getRootAnnotationFolders(params?: { isSharedDocumentFolder?: boolean; search?: string; limit?: number; offset?: number }): Observable<{count: number, results: AnnotationFolder[]}> {
    return this.get<{count: number, results: any[]}>(`${this.apiUrl}/annotation-folders/root_folders/`,
      { params: this.buildHttpParams(params) }).pipe(
      map(response => ({
        ...response,
        results: response.results.map(folder => this.resourceService.transformLegacyResource<AnnotationFolder>(folder))
      }))
    );
  }

  getAnnotationFolderContents(id: number): Observable<AnnotationFolderContents> {
    return this.get<{ folders: any[]; annotations: any[] }>(`${this.apiUrl}/annotation-folders/${id}/children/`).pipe(
      map(response => ({
        folders: response.folders.map(folder => this.resourceService.transformLegacyResource<AnnotationFolder>(folder)),
        annotations: response.annotations.map(annotation => this.resourceService.transformLegacyResource<Annotation>(annotation))
      }))
    );
  }

  createChildAnnotationFolder(parentId: number, folderData: AnnotationFolderCreateRequest): Observable<AnnotationFolder> {
    return this.post<any>(`${this.apiUrl}/annotation-folders/${parentId}/create_child_folder/`,
      folderData).pipe(
      map(response => this.resourceService.transformLegacyResource<AnnotationFolder>(response))
    );
  }

  getAnnotationsByFolder(folderId: number, params?: { annotationType?: string; scratched?: boolean; limit?: number; offset?: number }): Observable<{count: number, results: Annotation[]}> {
    return this.get<{count: number, results: any[]}>(`${this.apiUrl}/annotations/by_folder/`,
      { params: this.buildHttpParams({ folderId, ...params }) }).pipe(
      map(response => ({
        ...response,
        results: response.results.map(annotation => this.resourceService.transformLegacyResource<Annotation>(annotation))
      }))
    );
  }

  toggleAnnotationScratch(id: number): Observable<{ message: string; scratched: boolean }> {
    return this.post<{ message: string; scratched: boolean }>(`${this.apiUrl}/annotations/${id}/toggle_scratch/`, {});
  }

  /**
   * WARNING: This method accesses the base annotation endpoint and should only be used
   * for standalone annotations that are NOT attached to parent resources.
   *
   * For annotations attached to parent resources, use the specialized services instead:
   * - Instrument annotations: Use InstrumentService from @noatgnu/cupcake-macaron
   * - StoredReagent annotations: Use ReagentService from @noatgnu/cupcake-macaron
   * - Session annotations: Use SessionService from @noatgnu/cupcake-red-velvet
   *
   * These specialized services ensure proper permission checking through parent resources.
   */
  getAnnotations(params?: {
    search?: string;
    annotationType?: string;
    folder?: number;
    transcribed?: boolean;
    scratched?: boolean;
    labGroup?: number;
    limit?: number;
    offset?: number;
  }): Observable<{count: number, results: Annotation[]}> {
    const httpParams = this.buildHttpParams(params);
    return this.get<any>(`${this.apiUrl}/annotations/`, { params: httpParams }).pipe(
      map(response => ({
        ...response,
        results: response.results.map((annotation: any) => this.resourceService.transformLegacyResource(annotation))
      }))
    );
  }

  /**
   * WARNING: This method accesses the base annotation endpoint and should only be used
   * for standalone annotations that are NOT attached to parent resources.
   *
   * For annotations attached to parent resources, use the specialized services instead:
   * - Instrument annotations: Use InstrumentService.getInstrumentAnnotation()
   * - StoredReagent annotations: Use ReagentService.getStoredReagentAnnotation()
   * - Session annotations: Use SessionService (session folder annotations)
   *
   * The backend enforces parent resource permissions, but using specialized services
   * provides cleaner access control and better context.
   */
  getAnnotation(id: number): Observable<Annotation> {
    return this.get<any>(`${this.apiUrl}/annotations/${id}/`).pipe(
      map(response => this.resourceService.transformLegacyResource(response))
    );
  }

  /**
   * WARNING: This method accesses the base annotation endpoint and should only be used
   * for standalone annotations that are NOT attached to parent resources.
   *
   * For creating annotations attached to parent resources, use specialized upload methods:
   * - Instrument annotations: Use InstrumentService.uploadAnnotation()
   * - StoredReagent annotations: Use ReagentService.uploadAnnotation()
   * - Session/Step annotations: Use the appropriate chunked upload service
   *
   * These specialized methods provide chunked upload support, progress tracking,
   * and automatic binding to parent resources with proper permission enforcement.
   */
  createAnnotation(annotationData: AnnotationCreateRequest): Observable<Annotation> {
    const formData = new FormData();
    Object.keys(annotationData).forEach(key => {
      const value = (annotationData as any)[key];
      if (value !== undefined && value !== null) {
        const field = key.replace(/([A-Z])/g, '_$1').toLowerCase();
        if (key === 'file' && value instanceof File) {
          formData.append(field, value);
        } else {
          formData.append(field, value.toString());
        }
      }
    });
    return this.post<any>(`${this.apiUrl}/annotations/`, formData).pipe(
      map(response => this.resourceService.transformLegacyResource(response))
    );
  }

  /**
   * WARNING: This method accesses the base annotation endpoint and should only be used
   * for standalone annotations that are NOT attached to parent resources.
   *
   * For annotations attached to parent resources, the backend enforces parent resource
   * permissions. However, using specialized services provides better context and access control.
   */
  updateAnnotation(id: number, annotationData: AnnotationUpdateRequest): Observable<Annotation> {
    return this.patch<any>(`${this.apiUrl}/annotations/${id}/`, annotationData).pipe(
      map(response => this.resourceService.transformLegacyResource(response))
    );
  }

  /**
   * WARNING: This method accesses the base annotation endpoint and should only be used
   * for standalone annotations that are NOT attached to parent resources.
   *
   * For deleting annotations attached to parent resources, use specialized services:
   * - Instrument annotations: Use InstrumentService.deleteInstrumentAnnotation()
   * - StoredReagent annotations: Use ReagentService.deleteStoredReagentAnnotation()
   * - Session annotations: Use appropriate session/step annotation delete methods
   *
   * The backend enforces parent resource permissions, but using specialized services
   * provides clearer intent and better access control context.
   */
  deleteAnnotation(id: number): Observable<void> {
    return this.delete<void>(`${this.apiUrl}/annotations/${id}/`);
  }

  // RESOURCE PERMISSIONS

  getResourcePermissions(params?: {
    user?: number;
    resourceContentType?: number;
    resourceObjectId?: number;
    role?: string;
    limit?: number;
    offset?: number;
  }): Observable<{count: number, results: ResourcePermission[]}> {
    const httpParams = this.buildHttpParams(params);
    return this.get<any>(`${this.apiUrl}/resource-permissions/`, { params: httpParams }).pipe(
      map(response => ({
        ...response,
        results: response.results.map((permission: any) => this.resourceService.transformLegacyResource(permission))
      }))
    );
  }

  getResourcePermission(id: number): Observable<ResourcePermission> {
    return this.get<any>(`${this.apiUrl}/resource-permissions/${id}/`).pipe(
      map(response => this.resourceService.transformLegacyResource(response))
    );
  }

  createResourcePermission(permissionData: ResourcePermissionCreateRequest): Observable<ResourcePermission> {
    return this.post<any>(`${this.apiUrl}/resource-permissions/`, permissionData).pipe(
      map(response => this.resourceService.transformLegacyResource(response))
    );
  }

  updateResourcePermission(id: number, permissionData: ResourcePermissionUpdateRequest): Observable<ResourcePermission> {
    return this.patch<any>(`${this.apiUrl}/resource-permissions/${id}/`, permissionData).pipe(
      map(response => this.resourceService.transformLegacyResource(response))
    );
  }

  deleteResourcePermission(id: number): Observable<void> {
    return this.delete<void>(`${this.apiUrl}/resource-permissions/${id}/`);
  }

  createBulkPermissions(bulkData: BulkPermissionRequest): Observable<{created: ResourcePermission[], errors: any[]}> {
    return this.post<any>(`${this.apiUrl}/resource-permissions/bulk_create/`, bulkData).pipe(
      map(response => ({
        ...response,
        created: response.created.map((permission: any) => this.resourceService.transformLegacyResource(permission))
      }))
    );
  }

  getResourcePermissionsByResource(resourceContentType: number, resourceObjectId: number): Observable<ResourcePermission[]> {
    const httpParams = this.buildHttpParams({ resourceContentType, resourceObjectId });
    return this.get<any[]>(`${this.apiUrl}/resource-permissions/by_resource/`, { params: httpParams }).pipe(
      map(permissions => permissions.map(permission => this.resourceService.transformLegacyResource(permission)))
    );
  }

  // REMOTE HOST MANAGEMENT

  getRemoteHosts(params?: {
    search?: string;
    hostName?: string;
    hostProtocol?: string;
    limit?: number;
    offset?: number;
  }): Observable<{count: number, results: RemoteHost[]}> {
    const httpParams = this.buildHttpParams(params);
    return this.get<any>(`${this.apiUrl}/remote-hosts/`, { params: httpParams }).pipe(
      map(response => ({
        ...response,
        results: response.results.map((host: any) => this.resourceService.transformLegacyResource(host))
      }))
    );
  }

  getRemoteHost(id: number): Observable<RemoteHost> {
    return this.get<any>(`${this.apiUrl}/remote-hosts/${id}/`).pipe(
      map(response => this.resourceService.transformLegacyResource(response))
    );
  }

  createRemoteHost(hostData: RemoteHostCreateRequest): Observable<RemoteHost> {
    return this.post<any>(`${this.apiUrl}/remote-hosts/`, hostData).pipe(
      map(response => this.resourceService.transformLegacyResource(response))
    );
  }

  updateRemoteHost(id: number, hostData: RemoteHostUpdateRequest): Observable<RemoteHost> {
    return this.patch<any>(`${this.apiUrl}/remote-hosts/${id}/`, hostData).pipe(
      map(response => this.resourceService.transformLegacyResource(response))
    );
  }

  deleteRemoteHost(id: number): Observable<void> {
    return this.delete<void>(`${this.apiUrl}/remote-hosts/${id}/`);
  }

  testRemoteHostConnection(id: number): Observable<{success: boolean, message: string}> {
    return this.post<{success: boolean, message: string}>(`${this.apiUrl}/remote-hosts/${id}/test_connection/`, {});
  }
}
