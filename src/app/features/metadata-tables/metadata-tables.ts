import { Component, OnInit, OnDestroy, signal, computed, effect, ChangeDetectionStrategy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ReactiveFormsModule, FormBuilder, FormGroup } from '@angular/forms';
import { NgbModule, NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged, takeUntil } from 'rxjs';
import {
  MetadataTable,
  MetadataTableQueryResponse,
  LabGroup,
  LabGroupQueryResponse
} from '../../shared/models';
import { User, LabGroupService, MetadataValidationConfig, ConfirmDialogService } from '@noatgnu/cupcake-core';
import { MetadataTableService, MetadataTableQueryParams, loadIncludeAnnotationTool, saveIncludeAnnotationTool } from '@noatgnu/cupcake-vanilla';
import { NavigationState } from '../../shared/services/navigation-state';
import { ToastService } from '@noatgnu/cupcake-core';
import { AsyncTaskUIService, MetadataValidationModal, ExcelExportModalComponent, ExcelExportOptions, MetadataTableEditModal, OpenInExcel } from '@noatgnu/cupcake-vanilla';
import { environment } from '../../../environments/environment';
import { AuthService } from '@noatgnu/cupcake-core';

@Component({
  selector: 'app-metadata-tables',
  standalone: true,
  imports: [CommonModule, RouterModule, ReactiveFormsModule, NgbModule, OpenInExcel],
  templateUrl: './metadata-tables.html',
  styleUrl: './metadata-tables.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MetadataTablesComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  
  private fb = inject(FormBuilder);
  private labGroupService = inject(LabGroupService);
  private metadataTableService = inject(MetadataTableService);
  private navigationState = inject(NavigationState);
  private asyncTaskService = inject(AsyncTaskUIService);
  private toastService = inject(ToastService);
  private modalService = inject(NgbModal);
  private authService = inject(AuthService);
  private confirmDialog = inject(ConfirmDialogService);

  searchForm: FormGroup;

  private searchParams = signal({
    search: '',
    labGroupId: null as number | null,
    isLocked: null as boolean | null,
    isPublished: null as boolean | null,
    showShared: true,
    adminView: false,
    limit: 12,
    offset: 0,
    columnName: '',
    columnValue: '',
    columnType: '',
    columnMatchExact: false
  });

  private labGroupParams = signal({
    limit: 10,
    offset: 0
  });

  isLoading = signal(false);
  includeAnnotationTool = signal(loadIncludeAnnotationTool());
  selectedLabGroup = signal<LabGroup | null>(null);
  currentPage = signal(1);
  pageSize = signal(12);
  totalItems = signal(0);

  labGroupsCurrentPage = signal(1);
  labGroupsPageSize = signal(10);
  labGroupsTotalItems = signal(0);

  tablesData = signal<MetadataTableQueryResponse>({ count: 0, results: [] });
  labGroupsData = signal<LabGroupQueryResponse>({ count: 0, results: [] });

  selectedTables = signal<Set<number>>(new Set());
  selectAllChecked = signal<boolean>(false);
  selectAllIndeterminate = signal<boolean>(false);

  currentUser = this.authService.currentUser;
  isStaff = computed(() => this.currentUser()?.isStaff === true);
  showSharedTables = signal(true);
  showAdminView = signal(false);

  hasTables = computed(() => this.tablesData().results.length > 0);
  hasLabGroups = computed(() => this.labGroupsData().results.length > 0);
  showTablesPagination = computed(() => this.tablesData().count > this.pageSize());
  showLabGroupsPagination = computed(() => this.labGroupsData().count > this.labGroupsPageSize());
  hasSelectedTables = computed(() => this.selectedTables().size > 0);
  selectedTablesCount = computed(() => this.selectedTables().size);

  constructor() {
    this.searchForm = this.fb.group({
      search: [''],
      labGroupId: [null],
      isLocked: [null],
      isPublished: [null],
      showShared: [true],
      adminView: [false],
      columnName: [''],
      columnValue: [''],
      columnType: [''],
      columnMatchExact: [false]
    });

    effect(() => {
      const params = this.searchParams();
      this.loadTablesWithParams(params);
    });

    effect(() => {
      const showShared = this.showSharedTables();
      const adminView = this.showAdminView();

      this.searchParams.update(params => ({
        ...params,
        showShared: showShared,
        adminView: adminView,
        offset: 0
      }));
    });

    effect(() => {
      const params = this.labGroupParams();
      this.loadLabGroupsWithParams(params);
    });

    effect(() => {
      this.tablesData(); // React to changes
      this.updateSelectAllState();
    });
  }

  ngOnInit(): void {
    this.setupSearch();
    this.loadInitialData();
    this.setupAsyncTaskRefreshListener();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private setupAsyncTaskRefreshListener(): void {
    this.asyncTaskService.metadataTableRefresh$.pipe(
      takeUntil(this.destroy$)
    ).subscribe((tableId: number) => {
      console.log(`Import task completed for table ${tableId}, refreshing tables list`);
      this.toastService.info('Refreshing table data after successful import');
      this.refreshTables();
    });
  }

  private loadInitialData() {
    this.labGroupParams.set({
      limit: this.labGroupsPageSize(),
      offset: 0
    });

    this.searchParams.set({
      search: '',
      labGroupId: null,
      isLocked: null,
      isPublished: null,
      showShared: this.showSharedTables(),
      adminView: this.showAdminView(),
      limit: this.pageSize(),
      offset: 0,
      columnName: '',
      columnValue: '',
      columnType: '',
      columnMatchExact: false
    });
  }

  private loadLabGroupsWithParams(params: { limit: number; offset: number }) {
    this.labGroupService.getMyLabGroups(params).subscribe({
      next: (response) => {
        this.labGroupsTotalItems.set(response.count);
        this.labGroupsData.set(response);
      },
      error: (error) => {
        console.error('Error loading lab groups:', error);
        this.labGroupsData.set({ count: 0, results: [] });
      }
    });
  }

  private setupSearch() {
    this.searchForm.valueChanges.pipe(
      debounceTime(300),
      distinctUntilChanged()
    ).subscribe(formValue => {
      this.currentPage.set(1);

      this.searchParams.set({
        search: formValue.search || '',
        labGroupId: formValue.labGroupId || null,
        isLocked: formValue.isLocked,
        isPublished: formValue.isPublished,
        showShared: this.showSharedTables(),
        adminView: this.showAdminView(),
        limit: this.pageSize(),
        offset: 0,
        columnName: formValue.columnName || '',
        columnValue: formValue.columnValue || '',
        columnType: formValue.columnType || '',
        columnMatchExact: formValue.columnMatchExact || false
      });
    });
  }

  private loadTablesWithParams(params: any): void {
    this.isLoading.set(true);

    const requestParams: MetadataTableQueryParams = {
      search: params.search || undefined,
      labGroupId: params.labGroupId || undefined,
      isLocked: params.isLocked ?? undefined,
      isPublished: params.isPublished ?? undefined,
      showShared: params.showShared || false,
      adminView: params.adminView || undefined,
      limit: params.limit,
      offset: params.offset,
      columnName: params.columnName || undefined,
      columnValue: params.columnValue || undefined,
      columnType: params.columnType || undefined,
      columnMatch: (params.columnName || params.columnValue) ? (params.columnMatchExact ? 'exact' : 'contains') : undefined
    };

    this.metadataTableService.getMetadataTables(requestParams).subscribe({
      next: (response: MetadataTableQueryResponse) => {
        this.isLoading.set(false);
        this.totalItems.set(response.count);
        this.tablesData.set(response);
      },
      error: (error: any) => {
        this.isLoading.set(false);
        console.error('Error loading metadata tables:', error);
        this.tablesData.set({ count: 0, results: [] });
      }
    });
  }

  onLabGroupChange(event: Event) {
    const target = event.target as HTMLSelectElement;
    const value = target.value;
    const id = value === 'null' ? null : Number(value);
    const labGroup = id ? this.findLabGroupById(id) : null;
    this.selectedLabGroup.set(labGroup);
    this.currentPage.set(1);

    this.searchParams.update(params => ({
      ...params,
      labGroupId: id,
      offset: 0
    }));
  }

  private findLabGroupById(id: number): LabGroup | null {
    const labGroups = this.labGroupsData();
    return labGroups.results.find((group: LabGroup) => group.id === id) || null;
  }

  onPageChange(page: number) {
    this.currentPage.set(page);
    this.searchParams.update(params => ({
      ...params,
      offset: (page - 1) * this.pageSize()
    }));
  }

  onLabGroupsPageChange(page: number) {
    this.labGroupsCurrentPage.set(page);
    this.labGroupParams.set({
      limit: this.labGroupsPageSize(),
      offset: (page - 1) * this.labGroupsPageSize()
    });
  }

  async deleteTable(table: MetadataTable): Promise<void> {
    if (await this.confirmDialog.confirm({ message: `Are you sure you want to delete the table "${table.name}"?\n\nThis action cannot be undone.` })) {
      this.isLoading.set(true);
      this.metadataTableService.deleteMetadataTable(table.id!).subscribe({
        next: () => {
          this.toastService.success(`Table "${table.name}" deleted successfully!`);
          this.refreshTables();
        },
        error: (error) => {
          this.isLoading.set(false);
          const errorMsg = error?.error?.detail || error?.message || 'Failed to delete table. Please try again.';
          this.toastService.error(errorMsg);
        }
      });
    }
  }

  private refreshTables() {
    this.searchParams.update(params => ({ ...params }));
  }

  navigateToTemplates(): void {
    this.navigationState.setNavigationType('template');
  }

  getTableStatusBadge(table: MetadataTable): string {
    if (table.isPublished) return 'Published';
    if (table.isLocked) return 'Locked';
    return 'Draft';
  }

  getTableStatusClass(table: MetadataTable): string {
    if (table.isPublished) return 'bg-success';
    if (table.isLocked) return 'bg-warning';
    return 'bg-secondary';
  }

  /**
   * Toggle selection of all visible tables
   */
  toggleSelectAll(event: Event): void {
    const isChecked = (event.target as HTMLInputElement).checked;
    const currentSelected = this.selectedTables();
    const visibleTables = this.tablesData().results;

    if (isChecked) {
      const newSelection = new Set(currentSelected);
      visibleTables.forEach(table => {
        if (table.id) newSelection.add(table.id);
      });
      this.selectedTables.set(newSelection);
    } else {
      const newSelection = new Set(currentSelected);
      visibleTables.forEach(table => {
        if (table.id) newSelection.delete(table.id);
      });
      this.selectedTables.set(newSelection);
    }

    this.updateSelectAllState();
  }

  /**
   * Toggle selection of a specific table
   */
  toggleTableSelection(table: MetadataTable, event: Event): void {
    event.stopPropagation();
    const isChecked = (event.target as HTMLInputElement).checked;
    const currentSelected = this.selectedTables();
    const newSelection = new Set(currentSelected);

    if (table.id) {
      if (isChecked) {
        newSelection.add(table.id);
      } else {
        newSelection.delete(table.id);
      }
    }

    this.selectedTables.set(newSelection);
    this.updateSelectAllState();
  }

  /**
   * Check if a table is selected
   */
  isTableSelected(table: MetadataTable): boolean {
    return table.id ? this.selectedTables().has(table.id) : false;
  }

  /**
   * Update select all checkbox state
   */
  private updateSelectAllState(): void {
    const visibleTables = this.tablesData().results;
    const visibleTableIds = visibleTables.map(t => t.id).filter(id => id !== undefined) as number[];
    const selectedCount = visibleTableIds.filter(id => this.selectedTables().has(id)).length;

    this.selectAllChecked.set(selectedCount === visibleTableIds.length && visibleTableIds.length > 0);
    this.selectAllIndeterminate.set(selectedCount > 0 && selectedCount < visibleTableIds.length);
  }

  /**
   * Clear all selections
   */
  clearSelection(): void {
    this.selectedTables.set(new Set());
    this.updateSelectAllState();
  }

  setIncludeAnnotationTool(include: boolean): void {
    this.includeAnnotationTool.set(include);
    saveIncludeAnnotationTool(include);
  }

  /**
   * Bulk export SDRF files for selected tables
   */
  bulkExportSdrf(): void {
    const selectedIds = Array.from(this.selectedTables());

    if (selectedIds.length === 0) {
      this.toastService.warning('Please select at least one table to export');
      return;
    }

    const request = {
      metadataTableIds: selectedIds,
      includePools: true,
      validateSdrf: false,
      includeAnnotationTool: this.includeAnnotationTool()
    };

    this.asyncTaskService.queueBulkSdrfExport(request).subscribe({
      next: (response) => {
        this.toastService.success(`Bulk SDRF export started! Task ID: ${response.taskId}`);
        this.clearSelection();
      },
      error: (error) => {
        console.error('Error starting bulk export:', error);
        const errorMsg = error?.error?.detail || 'Failed to start bulk export';
        this.toastService.error(errorMsg);
      }
    });
  }

  /**
   * Bulk export Excel templates for selected tables
   */
  bulkExportExcel(): void {
    const selectedIds = Array.from(this.selectedTables());

    if (selectedIds.length === 0) {
      this.toastService.warning('Please select at least one table to export');
      return;
    }

    const request = {
      metadataTableIds: selectedIds,
      include_pools: true
    };

    this.asyncTaskService.queueBulkExcelExport(request).subscribe({
      next: (response) => {
        this.toastService.success(`Bulk Excel export started! Task ID: ${response.taskId}`);
        this.clearSelection();
      },
      error: (error) => {
        console.error('Error starting bulk export:', error);
        const errorMsg = error?.error?.detail || 'Failed to start bulk export';
        this.toastService.error(errorMsg);
      }
    });
  }

  /**
   * Open validation modal for a specific table
   */
  validateTable(table: MetadataTable): void {
    if (!table.id) {
      this.toastService.error('Cannot validate table: table ID is missing');
      return;
    }

    const config: MetadataValidationConfig = {
      metadataTableId: table.id,
      metadataTableName: table.name
    };

    const modalRef = this.modalService.open(MetadataValidationModal, {
      size: 'lg',
      backdrop: 'static',
      keyboard: false
    });

    modalRef.componentInstance.config = config;

    modalRef.result.then(
      (result) => {
        if (result && result.success) {
          console.log('Validation started:', result);
        }
      },
      (dismissed) => {
        // Modal was dismissed
        console.log('Validation modal dismissed');
      }
    );
  }

  /**
   * Export a single table in the specified format
   */
  exportTable(table: MetadataTable, format: 'sdrf' | 'excel' = 'sdrf'): void {
    if (!table.id) {
      this.toastService.error('Cannot export table: table ID is missing');
      return;
    }

    if (!table.columns || table.columns.length === 0) {
      this.toastService.error('No columns available for export');
      return;
    }

    if (format === 'excel') {
      const modalRef = this.modalService.open(ExcelExportModalComponent, {
        size: 'lg',
        backdrop: 'static'
      });

      modalRef.result.then((options: ExcelExportOptions) => {
        this.performExcelExport(table, options);
      }).catch(() => {
      });
    } else {
      this.performSdrfExport(table);
    }
  }

  private performExcelExport(table: MetadataTable, options: ExcelExportOptions): void {
    const columnIds = table.columns!
      .filter(col => col && col.id != null)
      .map(col => col.id!);

    if (columnIds.length === 0) {
      this.toastService.error('No valid columns available for export');
      return;
    }

    let labGroupIds: number[] | undefined = undefined;
    if (options.includeLabGroups === 'selected') {
      labGroupIds = options.selectedLabGroupIds;
    } else if (options.includeLabGroups === 'all') {
      labGroupIds = [];
    }

    if (environment.features?.asyncTasks) {
      this.asyncTaskService.queueExcelExport({
        metadataTableId: table.id!,
        metadataColumnIds: columnIds,
        sampleNumber: table.sampleCount,
        exportFormat: 'excel',
        includePools: options.includePools,
        labGroupIds: labGroupIds
      }).subscribe({
        next: (response) => {
          this.toastService.success(`Excel export queued successfully! Task ID: ${response.taskId}`);
        },
        error: (error) => {
          console.error('Error queuing Excel export:', error);
          const errorMsg = error?.error?.detail || error?.error?.message || 'Failed to queue Excel export';
          this.toastService.error(errorMsg);
        }
      });
    } else {
      this.toastService.info('Synchronous Excel export not implemented');
    }
  }

  private performSdrfExport(table: MetadataTable): void {
    // Filter out columns without IDs and extract valid column IDs
    const columnIds = table.columns!
      .filter(col => col && col.id != null)
      .map(col => col.id!);

    if (columnIds.length === 0) {
      this.toastService.error('No valid columns available for export');
      return;
    }

    // Use async export if enabled
    if (environment.features?.asyncTasks) {
      this.asyncTaskService.queueSdrfExport({
        metadataTableId: table.id!,
        metadataColumnIds: columnIds,
        sampleNumber: table.sampleCount,
        exportFormat: 'sdrf',
        includePools: true,
        includeAnnotationTool: this.includeAnnotationTool()
      }).subscribe({
        next: (response) => {
          this.toastService.success(`SDRF export queued successfully! Task ID: ${response.taskId}`);
          // Start monitoring tasks if not already started
        },
        error: (error) => {
          console.error('Error queuing SDRF export:', error);
          const errorMsg = error?.error?.detail || error?.error?.message || 'Failed to queue SDRF export';
          this.toastService.error(errorMsg);
        }
      });
    } else {
      // Use synchronous export (fallback)
      this.toastService.info('Synchronous SDRF export not implemented');
    }
  }

  /**
   * Toggle showing shared tables that the user has access to
   */
  toggleSharedTables(): void {
    const newValue = !this.showSharedTables();
    this.showSharedTables.set(newValue);
    this.currentPage.set(1);
  }

  toggleAdminView(): void {
    const currentUser = this.authService.getCurrentUser();
    if (!currentUser) {
      this.toastService.error('User not authenticated');
      return;
    }
    if (!currentUser.isStaff) {
      this.toastService.error('Admin access required');
      return;
    }
    const newValue = !this.showAdminView();
    this.showAdminView.set(newValue);
    this.currentPage.set(1);
    if (newValue) {
      this.showSharedTables.set(false);
    }
  }

  getCurrentViewDescription(): string {
    if (this.showAdminView()) {
      return 'Showing all tables (admin view)';
    } else if (this.showSharedTables()) {
      return 'Showing your tables and shared tables';
    } else {
      return 'Showing only your tables';
    }
  }

  /**
   * Create a new metadata table
   */
  createNewTable(): void {
    const modalRef = this.modalService.open(MetadataTableEditModal, {
      size: 'lg',
      backdrop: 'static',
      keyboard: false
    });

    modalRef.componentInstance.isCreateMode = true;

    modalRef.componentInstance.tableSaved.subscribe((newTable: MetadataTable) => {
      this.toastService.success(`Table "${newTable.name}" created successfully!`);
      this.refreshTables();
      modalRef.close();
    });
  }

  /**
   * Edit an existing metadata table
   */
  editTable(table: MetadataTable): void {
    const modalRef = this.modalService.open(MetadataTableEditModal, {
      size: 'lg',
      backdrop: 'static',
      keyboard: false
    });

    modalRef.componentInstance.isCreateMode = false;
    modalRef.componentInstance.table = table;

    modalRef.componentInstance.tableSaved.subscribe((updatedTable: MetadataTable) => {
      this.toastService.success(`Table "${updatedTable.name}" updated successfully!`);
      this.refreshTables();
      modalRef.close();
    });
  }
}
