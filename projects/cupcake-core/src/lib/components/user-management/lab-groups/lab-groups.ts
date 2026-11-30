import { Component, OnInit, signal, computed, effect, inject, ChangeDetectionStrategy, Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, NonNullableFormBuilder, FormGroup, Validators } from '@angular/forms';
import { NgbModule, NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { debounceTime, distinctUntilChanged, map, Subscription } from 'rxjs';
import { 
  LabGroup, 
  LabGroupQueryResponse,
  LabGroupCreateRequest,
  LabGroupMember,
  LabGroupInvitation,
  LabGroupInvitationCreateRequest,
  User
} from '../../../models';
import { LabGroupService } from '../../../services/lab-group';
import { ToastService } from '../../../services/toast';
import { ConfirmDialogService } from '../../../services/confirm-dialog';
import { AuthService } from '../../../services/auth';
import { UserManagementService } from '../../../services/user-management';

@Component({
  selector: 'ccc-lab-groups',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, NgbModule],
  templateUrl: './lab-groups.html',
  styleUrls: ['./lab-groups.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LabGroupsComponent implements OnInit {
  // Inject services using modern inject() syntax
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly labGroupService = inject(LabGroupService);
  private readonly modalService = inject(NgbModal);
  private readonly toastService = inject(ToastService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly authService = inject(AuthService);
  private readonly userManagementService = inject(UserManagementService);

  readonly isStaff = computed(() => !!this.authService.currentUser()?.isStaff);
  readonly memberSearch = signal('');
  readonly userResults = signal<User[]>([]);
  readonly selectedUserId = signal<number | null>(null);
  readonly isAdding = signal(false);

  // Forms
  searchForm: FormGroup;
  createGroupForm: FormGroup;
  inviteForm: FormGroup;
  createGroupFormInvalid!: Signal<boolean>;
  inviteFormInvalid!: Signal<boolean>;
  
  // Signals for reactive state management
  private searchParams = signal<{
    search: string;
    limit: number;
    offset: number;
  }>({
    search: '',
    limit: 10,
    offset: 0
  });

  // State signals
  isLoading = signal(false);
  isCreatingGroup = signal(false);
  isInviting = signal(false);
  currentPage = signal(1);
  pageSize = signal(10);
  totalItems = signal(0);
  
  // Data signals
  labGroupsData = signal<LabGroupQueryResponse>({ count: 0, results: [] });
  selectedGroup = signal<LabGroup | null>(null);
  groupMembers = signal<LabGroupMember[]>([]);
  pendingInvitations = signal<LabGroupInvitation[]>([]);
  myPendingInvitations = signal<LabGroupInvitation[]>([]);

  // UI state
  showCreateForm = signal(false);
  showInviteForm = signal(false);
  selectedGroupForMembers = signal<LabGroup | null>(null);

  // Member pagination
  memberTotal = signal(0);
  memberPage = signal(1);
  memberPageSize = signal(10);
  directMembersOnly = signal(false);

  // Computed values
  hasLabGroups = computed(() => this.labGroupsData().results.length > 0);
  hasMyPendingInvitations = computed(() => this.myPendingInvitations().length > 0);
  showPagination = computed(() => this.labGroupsData().count > this.pageSize());
  totalPages = computed(() => Math.ceil(this.labGroupsData().count / this.pageSize()));
  hasSearchValue = computed(() => (this.searchForm?.get('search')?.value || '').trim().length > 0);
  hasGroupMembers = computed(() => this.groupMembers().length > 0);
  hasPendingInvitations = computed(() => this.pendingInvitations().length > 0);
  canInviteToCurrentGroup = computed(() => this.selectedGroupForMembers()?.canInvite || false);
  canManageCurrentGroup = computed(() => this.selectedGroupForMembers()?.canManage || false);
  currentGroupName = computed(() => this.selectedGroupForMembers()?.name || '');
  groupMembersCount = computed(() => this.memberTotal());
  pendingInvitationsCount = computed(() => this.pendingInvitations().length);
  showMemberPagination = computed(() => this.memberTotal() > this.memberPageSize());
  memberTotalPages = computed(() => Math.ceil(this.memberTotal() / this.memberPageSize()));
  hasSubGroups = computed(() => (this.selectedGroupForMembers()?.subGroupsCount ?? 0) > 0);

  constructor() {
    this.searchForm = this.fb.group({
      search: ['']
    });

    this.createGroupForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(2)]],
      description: [''],
      allowMemberInvites: [true]
    });

    this.inviteForm = this.fb.group({
      invitedEmail: ['', [Validators.required, Validators.email]],
      message: ['']
    });
    this.createGroupFormInvalid = toSignal(
      this.createGroupForm.statusChanges.pipe(map(() => this.createGroupForm.invalid)),
      { initialValue: this.createGroupForm.invalid }
    );
    this.inviteFormInvalid = toSignal(
      this.inviteForm.statusChanges.pipe(map(() => this.inviteForm.invalid)),
      { initialValue: this.inviteForm.invalid }
    );

    // Effect to automatically reload lab groups when search params change
    effect(() => {
      const params = this.searchParams();
      this.loadLabGroupsWithParams(params);
    }, { allowSignalWrites: true });
  }

  ngOnInit() {
    this.setupSearch();
    this.loadInitialData();
    this.loadMyPendingInvitations();
  }

  private loadInitialData(): void {
    this.searchParams.set({
      search: '',
      limit: this.pageSize(),
      offset: 0
    });
  }

  private loadMyPendingInvitations(): void {
    this.labGroupService.getMyPendingInvitations().subscribe({
      next: (invitations) => {
        this.myPendingInvitations.set(invitations);
      },
      error: (error) => {
        console.error('Error loading my invitations:', error);
      }
    });
  }

  acceptMyInvitation(invitationId: number): void {
    this.isLoading.set(true);
    this.labGroupService.acceptLabGroupInvitation(invitationId).subscribe({
      next: (response) => {
        this.toastService.success(response.message);
        this.loadMyPendingInvitations();
        this.refreshLabGroups();
        this.isLoading.set(false);
      },
      error: (error) => {
        this.isLoading.set(false);
        const errorMsg = error?.error?.detail || error?.message || 'Failed to accept invitation.';
        this.toastService.error(errorMsg);
      }
    });
  }

  async rejectMyInvitation(invitationId: number): Promise<void> {
    if (await this.confirmDialog.confirm({ message: 'Are you sure you want to reject this invitation?' })) {
      this.isLoading.set(true);
      this.labGroupService.rejectLabGroupInvitation(invitationId).subscribe({
        next: (response) => {
          this.toastService.success(response.message);
          this.loadMyPendingInvitations();
          this.isLoading.set(false);
        },
        error: (error) => {
          this.isLoading.set(false);
          const errorMsg = error?.error?.detail || error?.message || 'Failed to reject invitation.';
          this.toastService.error(errorMsg);
        }
      });
    }
  }

  private setupSearch(): void {
    this.searchForm.valueChanges.pipe(
      debounceTime(300),
      distinctUntilChanged()
    ).subscribe(formValue => {
      this.currentPage.set(1);
      
      this.searchParams.set({
        search: formValue.search?.trim() || '',
        limit: this.pageSize(),
        offset: 0
      });
    });
  }

  private loadLabGroupsWithParams(params: { search: string; limit: number; offset: number }): void {
    this.isLoading.set(true);
    
    this.labGroupService.getLabGroups({
      search: params.search || undefined,
      limit: params.limit,
      offset: params.offset
    }).subscribe({
      next: (response: LabGroupQueryResponse) => {
        this.isLoading.set(false);
        this.totalItems.set(response.count);
        this.labGroupsData.set(response);
      },
      error: (error) => {
        this.isLoading.set(false);
        this.labGroupsData.set({ count: 0, results: [] });
        console.error('Error loading lab groups:', error);
      }
    });
  }

  onPageChange(page: number): void {
    this.currentPage.set(page);
    this.searchParams.update(params => ({
      ...params,
      offset: (page - 1) * this.pageSize()
    }));
  }

  toggleCreateForm(): void {
    this.showCreateForm.update(show => !show);
    if (!this.showCreateForm()) {
      this.createGroupForm.reset({
        name: '',
        description: '',
        allowMemberInvites: true
      });
    }
  }

  createLabGroup(): void {
    if (this.createGroupForm.valid) {
      this.isCreatingGroup.set(true);
      const formValue = this.createGroupForm.value as LabGroupCreateRequest;
      
      this.labGroupService.createLabGroup(formValue).subscribe({
        next: (newGroup: LabGroup) => {
          this.isCreatingGroup.set(false);
          this.toastService.success(`Lab group "${newGroup.name}" created successfully!`);
          this.toggleCreateForm();
          this.refreshLabGroups();
        },
        error: (error) => {
          this.isCreatingGroup.set(false);
          const errorMsg = error?.error?.detail || error?.message || 'Failed to create lab group. Please try again.';
          this.toastService.error(errorMsg);
          console.error('Error creating lab group:', error);
        }
      });
    }
  }

  viewGroupMembers(group: LabGroup): void {
    this.selectedGroupForMembers.set(group);
    this.memberPage.set(1);
    this.directMembersOnly.set(false);
    this.loadGroupMembers(group.id);
    this.loadPendingInvitations(group.id);
  }

  private loadGroupMembers(groupId: number): void {
    const offset = (this.memberPage() - 1) * this.memberPageSize();
    this.labGroupService.getLabGroupMembers(groupId, {
      directOnly: this.directMembersOnly(),
      limit: this.memberPageSize(),
      offset: offset
    }).subscribe({
      next: (response) => {
        this.groupMembers.set(response.results);
        this.memberTotal.set(response.count);
      },
      error: (error) => {
        this.groupMembers.set([]);
        this.memberTotal.set(0);
        console.error('Error loading group members:', error);
      }
    });
  }

  private loadPendingInvitations(groupId: number): void {
    this.labGroupService.getLabGroupInvitations({
      labGroup: groupId,
      status: 'pending'
    }).subscribe({
      next: (response) => {
        this.pendingInvitations.set(response.results);
      },
      error: (error) => {
        this.pendingInvitations.set([]);
        console.error('Error loading pending invitations:', error);
      }
    });
  }

  toggleInviteForm(): void {
    this.showInviteForm.update(show => !show);
    if (!this.showInviteForm()) {
      this.inviteForm.reset();
      this.selectedUserId.set(null);
    } else if (this.isStaff()) {
      this.searchUsers('');
    }
  }

  private userSearch?: Subscription;

  /**
   * Find active users to add to the group, for staff, cancelling a search still in progress so an older reply cannot
   * replace it.
   */
  searchUsers(query: string): void {
    this.memberSearch.set(query);
    this.userSearch?.unsubscribe();
    this.userSearch = this.userManagementService.getUsers({ search: query || undefined, isActive: true, limit: 10 }).subscribe({
      next: (response) => this.userResults.set(response.results),
      error: () => this.userResults.set([])
    });
  }

  /**
   * Add the chosen user to the open group directly, for staff.
   */
  addMember(): void {
    const group = this.selectedGroupForMembers();
    const userId = this.selectedUserId();
    if (!group || userId === null) return;
    this.isAdding.set(true);
    this.labGroupService.addMemberToLabGroup(group.id, userId).subscribe({
      next: () => {
        this.isAdding.set(false);
        this.toastService.success('Member added');
        this.toggleInviteForm();
        this.loadGroupMembers(group.id);
      },
      error: (error) => {
        this.isAdding.set(false);
        this.toastService.error(error?.error?.detail || 'Failed to add the member');
      }
    });
  }

  inviteMember(): void {
    if (this.inviteForm.valid && this.selectedGroupForMembers()) {
      this.isInviting.set(true);
      const groupId = this.selectedGroupForMembers()!.id;
      
      const inviteData: LabGroupInvitationCreateRequest = {
        labGroup: groupId,
        invitedEmail: this.inviteForm.value.invitedEmail,
        message: this.inviteForm.value.message || undefined
      };
      
      this.labGroupService.inviteUserToLabGroup(groupId, inviteData).subscribe({
        next: (invitation: LabGroupInvitation) => {
          this.isInviting.set(false);
          this.toastService.success(`Invitation sent to ${invitation.invitedEmail}!`);
          this.toggleInviteForm();
          this.loadPendingInvitations(groupId);
        },
        error: (error) => {
          this.isInviting.set(false);
          const errorMsg = error?.error?.detail || error?.message || 'Failed to send invitation. Please try again.';
          this.toastService.error(errorMsg);
          console.error('Error sending invitation:', error);
        }
      });
    }
  }

  async removeMember(userId: number): Promise<void> {
    const group = this.selectedGroupForMembers();
    if (!group) return;

    if (await this.confirmDialog.confirm({ message: `Are you sure you want to remove this member from "${group.name}"?` })) {
      this.labGroupService.removeMemberFromLabGroup(group.id, userId).subscribe({
        next: () => {
          this.loadGroupMembers(group.id);
          this.toastService.success('Member removed successfully!');
        },
        error: (error) => {
          const errorMsg = error?.error?.detail || error?.message || 'Failed to remove member. Please try again.';
          this.toastService.error(errorMsg);
        }
      });
    }
  }

  async cancelInvitation(invitationId: number): Promise<void> {
    if (await this.confirmDialog.confirm({ message: 'Are you sure you want to cancel this invitation?' })) {
      this.labGroupService.cancelLabGroupInvitation(invitationId).subscribe({
        next: () => {
          const group = this.selectedGroupForMembers();
          if (group) {
            this.loadPendingInvitations(group.id);
          }
          this.toastService.success('Invitation cancelled successfully!');
        },
        error: (error) => {
          const errorMsg = error?.error?.detail || error?.message || 'Failed to cancel invitation. Please try again.';
          this.toastService.error(errorMsg);
        }
      });
    }
  }

  async leaveGroup(group: LabGroup): Promise<void> {
    if (await this.confirmDialog.confirm({ message: `Are you sure you want to leave "${group.name}"?` })) {
      this.labGroupService.leaveLabGroup(group.id).subscribe({
        next: () => {
          this.refreshLabGroups();
          this.selectedGroupForMembers.set(null);
          this.toastService.success(`Successfully left "${group.name}"!`);
        },
        error: (error) => {
          const errorMsg = error?.error?.detail || error?.message || 'Failed to leave group. Please try again.';
          this.toastService.error(errorMsg);
        }
      });
    }
  }

  async deleteGroup(group: LabGroup): Promise<void> {
    if (await this.confirmDialog.confirm({ message: `Are you sure you want to delete the lab group "${group.name}"?\n\nThis action cannot be undone.` })) {
      this.labGroupService.deleteLabGroup(group.id).subscribe({
        next: () => {
          this.refreshLabGroups();
          this.selectedGroupForMembers.set(null);
          this.toastService.success(`Lab group "${group.name}" deleted successfully!`);
        },
        error: (error) => {
          const errorMsg = error?.error?.detail || error?.message || 'Failed to delete lab group. Please try again.';
          this.toastService.error(errorMsg);
        }
      });
    }
  }

  private refreshLabGroups(): void {
    this.searchParams.update(params => ({ ...params }));
  }

  closeGroupDetails(): void {
    this.selectedGroupForMembers.set(null);
    this.groupMembers.set([]);
    this.memberTotal.set(0);
    this.memberPage.set(1);
    this.pendingInvitations.set([]);
    this.showInviteForm.set(false);
  }

  toggleDirectMembersOnly(): void {
    this.directMembersOnly.update(v => !v);
    this.memberPage.set(1);
    const group = this.selectedGroupForMembers();
    if (group) {
      this.loadGroupMembers(group.id);
    }
  }

  onMemberPageChange(page: number): void {
    this.memberPage.set(page);
    const group = this.selectedGroupForMembers();
    if (group) {
      this.loadGroupMembers(group.id);
    }
  }
}
