import { Component, OnInit, OnDestroy, signal, computed, ViewChild, ElementRef, ChangeDetectionStrategy, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { NgbModule, NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { DragDropModule, CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs';
import {
  MetadataTable,
  MetadataColumn,
  SamplePool,
  ColumnType
} from '../../models';
import { MetadataExportRequest } from '@noatgnu/cupcake-core';
import {
  MetadataTableService,
  AsyncExportService,
  SamplePoolService,
  ChunkedUploadService,
  MetadataColumnService,
  OfficialColumnCacheService,
  loadIncludeAnnotationTool,
  saveIncludeAnnotationTool
} from '../../services';
import { ExcelExportOptions } from '../excel-export-modal/excel-export-modal';
import { MetadataValueEditConfig } from '../metadata-value-edit-modal/metadata-value-edit-modal';
import { SchemaSelectionResult } from '../schema-selection-modal/schema-selection-modal';
import { AsyncTaskUIService } from '../async-task-ui';
import {
  MetadataValueEditModal,
  MetadataTableEditModal,
  ExcelExportModalComponent,
  ColumnEditModal,
  SchemaSelectionModal,
  MetadataColumnAutofillModal,
  MetadataColumnAutofillConfig,
  MetadataColumnHistoryModal,
  ColumnHistoryModalConfig,
  ColumnOverrideImportModal,
  ColumnOverrideImportModalConfig,
} from '../';
import { SamplePoolDetailsModal } from '../sample-pool-details-modal/sample-pool-details-modal';
import { SearchReplaceModal, SearchReplaceConfig } from '../search-replace-modal/search-replace-modal';
import { SamplePoolEditModal } from '../sample-pool-edit-modal/sample-pool-edit-modal';
import { SamplePoolCreateModal } from '../sample-pool-create-modal/sample-pool-create-modal';
import { ToastService, ConfirmDialogService } from '@noatgnu/cupcake-core';
import { DualScrollDirective } from '../../directives/dual-scroll';

@Component({
  selector: 'ccv-metadata-table-details',
  standalone: true,
  imports: [CommonModule, RouterModule, NgbModule, DragDropModule, DualScrollDirective],
  templateUrl: './metadata-table-details.html',
  styleUrl: './metadata-table-details.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MetadataTableDetails implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  @ViewChild('fileInput') fileInput!: ElementRef<HTMLInputElement>;
  @ViewChild('excelInput') excelInput!: ElementRef<HTMLInputElement>;

  Math = Math;
  onColumnFilterChange(value: string): void {
    this.columnFilter.set(value);
  }

  clearColumnFilter(): void {
    this.columnFilter.set('');
  }

  get filteredColumnCount(): number {
    return this.sortedColumns().length;
  }

  get totalColumnCount(): number {
    const columns = this.table()?.columns || [];
    return columns.filter(col => col && col.name).length;
  }

  sortBy(field: string): void {
    const currentField = this.sortField();
    const currentDirection = this.sortDirection();

    if (currentField === field) {
      this.sortDirection.set(currentDirection === 'asc' ? 'desc' : 'asc');
    } else {
      this.sortField.set(field);
      this.sortDirection.set('asc');
    }
  }

  getSortIcon(field: string): string {
    const currentField = this.sortField();
    const currentDirection = this.sortDirection();

    if (currentField !== field) {
      return 'bi-arrow-down-up';
    }

    return currentDirection === 'asc' ? 'bi-sort-alpha-down' : 'bi-sort-alpha-up';
  }

  isSorted(field: string): boolean {
    return this.sortField() === field;
  }

  @Input() readonlyMode = false;
  @Input() set preloadedTable(value: MetadataTable | null) {
    if (value) {
      this.table.set(value);
      this.isLoading.set(false);
      const naturalOrder = [...(value.columns || [])].sort((a, b) => (a.columnPosition || 0) - (b.columnPosition || 0));
      this.dragColumnsForList.set(naturalOrder);
    }
  }

  isLoading = signal(false);
  overrideSampleCount = signal(false);
  applySchemaTemplates = signal(false);
  includeAnnotationTool = signal(loadIncludeAnnotationTool());
  table = signal<MetadataTable | null>(null);
  tableId = signal<number | null>(null);
  viewMode = signal<'list' | 'table'>('table');
  currentPage = signal(1);
  pageSize = signal(10);
  columnFilter = signal('');

  sortField = signal<string>('');
  sortDirection = signal<'asc' | 'desc'>('asc');
  effectiveCanEdit = computed(() => !this.readonlyMode && (this.table()?.canEdit ?? false));
  shareUrl = computed(() => {
    const token = this.table()?.shareToken;
    if (!token) return null;
    return `${window.location.origin}${window.location.pathname}#/shared/${token}`;
  });

  hasColumns = computed(() => {
    const table = this.table();
    return table?.columns && table.columns.length > 0;
  });
  hasPools = computed(() => {
    const table = this.table();
    return table?.samplePools && table.samplePools.length > 0;
  });
  sortedColumns = computed(() => {
    const columns = this.table()?.columns || [];
    const filter = this.columnFilter().toLowerCase();

    return [...columns]
      .filter(col => col && col.name) 
      .filter(col => !filter || col.name.toLowerCase().includes(filter))
      .sort((a, b) => (a.columnPosition || 0) - (b.columnPosition || 0));
  });
  
  dragColumnsForList = signal<MetadataColumn[]>([]);

  /**
   * The columns shown in the list view: filtered by name and sorted by the chosen field.
   */
  listColumns = computed(() => {
    const filter = this.columnFilter().toLowerCase();
    const field = this.sortField();
    const direction = this.sortDirection() === 'asc' ? 1 : -1;
    const columns = this.dragColumnsForList().filter(col => !filter || col.name.toLowerCase().includes(filter));
    if (!field || field === 'position') {
      return field ? [...columns].sort((a, b) => ((a.columnPosition || 0) - (b.columnPosition || 0)) * direction) : columns;
    }
    const key = (col: MetadataColumn): string => (field === 'name' ? col.name : field === 'type' ? col.type : col.value) || '';
    return [...columns].sort((a, b) => key(a).localeCompare(key(b)) * direction);
  });

  /**
   * Whether the list view shows the columns in their real order, so they can be dragged to reorder them.
   */
  listInNaturalOrder = computed(() => !this.columnFilter() && (!this.sortField() || (this.sortField() === 'position' && this.sortDirection() === 'asc')));

  sortedPools = computed(() => {
    const pools = this.table()?.samplePools || [];
    return [...pools].sort((a, b) => a.poolName.localeCompare(b.poolName));
  });

  poolTableRows = computed(() => {
    const table = this.table();
    if (!table || !this.hasPools() || !this.hasColumns()) return [];

    const rows: any[] = [];
    this.sortedPools().forEach(pool => {
      const row: any = {
        _poolName: pool.poolName,
        _poolId: pool.id,
        _poolData: pool
      };

      this.sortedColumns().forEach(column => {
        let value = '';

        const poolColumn = pool.metadataColumns?.find((pc: any) =>
          (pc.id && column.id && pc.id === column.id) || pc.name === column.name
        );
        if (poolColumn) {
          value = poolColumn.value || '';
        }

        row[`col_${column.id}`] = value;
      });

      rows.push(row);
    });

    return rows;
  });

  paginatedRows = computed(() => {
    const table = this.table();
    if (!table || !this.hasColumns()) return [];

    const columns = this.sortedColumns();
    const page = this.currentPage();
    const size = this.pageSize();
    const start = (page - 1) * size;
    const end = Math.min(start + size, table.sampleCount);

    const rows: any[] = [];
    for (let i = start; i < end; i++) {
      const sampleIndex = i + 1;
      const row: any = { _sampleIndex: sampleIndex };
      columns.forEach(column => {
        row[`col_${column.id}`] = this.getSampleColumnValue(column, sampleIndex);
      });
      rows.push(row);
    }
    return rows;
  });

  totalPages = computed(() => {
    const table = this.table();
    if (!table) return 0;
    return Math.ceil(table.sampleCount / this.pageSize());
  });

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private metadataTableService: MetadataTableService,
    private asyncExportService: AsyncExportService,
    private chunkedUploadService: ChunkedUploadService,
    private samplePoolService: SamplePoolService,
    private metadataColumnService: MetadataColumnService,
    private toastService: ToastService,
    private asyncTaskService: AsyncTaskUIService,
    private modalService: NgbModal,
    private officialColumnCache: OfficialColumnCacheService,
    private confirmDialog: ConfirmDialogService
  ) {}

  ngOnInit(): void {
    if (this.table()) {
      return;
    }
    this.route.params.subscribe(params => {
      const id = Number(params['id']);
      const mode = params['mode'] as 'list' | 'table' || 'table';

      if (id && !isNaN(id)) {
        this.tableId.set(id);
        this.viewMode.set(mode);
        this.loadTable(id);
        this.setupAsyncTaskRefreshListener(id);
      } else {
        this.toastService.error('Invalid table ID');
        this.navigateBack();
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private setupAsyncTaskRefreshListener(tableId: number): void {
    this.asyncTaskService.metadataTableRefresh$.pipe(
      takeUntil(this.destroy$)
    ).subscribe((refreshedTableId: number) => {
      if (refreshedTableId === tableId) {
        this.toastService.info('Refreshing table data after successful import');
        this.loadTable(tableId);
      }
    });
  }

  private loadTable(id: number): void {
    this.isLoading.set(true);

    this.metadataTableService.getMetadataTable(id).subscribe({
      next: (table) => {
        this.isLoading.set(false);
        this.table.set(table);
        const naturalOrder = [...(table.columns || [])].sort((a, b) => (a.columnPosition || 0) - (b.columnPosition || 0));
        this.dragColumnsForList.set(naturalOrder);
      },
      error: (error) => {
        this.isLoading.set(false);
        const errorMsg = error?.error?.detail || 'Table not found';
        this.toastService.error(errorMsg);
        if (error.status === 404) {
          this.navigateBack();
        }
      }
    });
  }

  navigateBack(): void {
    this.router.navigate(['/metadata-tables']);
  }

  switchToListMode(): void {
    const tableId = this.tableId();
    if (tableId) {
      this.router.navigate(['/metadata-tables', tableId, 'list']);
    } else {
      this.viewMode.set('list');
    }
  }

  switchToTableMode(): void {
    const tableId = this.tableId();
    if (tableId) {
      this.router.navigate(['/metadata-tables', tableId, 'table']);
    } else {
      this.viewMode.set('table');
    }
  }

  onPageChange(page: number): void {
    this.currentPage.set(page);
  }

  onPageSizeChange(size: number): void {
    this.pageSize.set(size);
    this.currentPage.set(1); // Reset to first page when changing page size
  }

  generateShareLink(): void {
    const table = this.table();
    if (!table) return;
    this.metadataTableService.generateShareToken(table.id).subscribe({
      next: (response) => {
        this.table.set({ ...table, shareToken: response.shareToken });
        this.toastService.success('Share link generated.');
      },
      error: () => this.toastService.error('Failed to generate share link.')
    });
  }

  async revokeShareLink(): Promise<void> {
    const table = this.table();
    if (!table) return;
    if (await this.confirmDialog.confirm({ message: 'Revoke the share link? Anyone with the current link will lose access.' })) {
      this.metadataTableService.revokeShareToken(table.id).subscribe({
        next: () => {
          this.table.set({ ...table, shareToken: null });
          this.toastService.success('Share link revoked.');
        },
        error: () => this.toastService.error('Failed to revoke share link.')
      });
    }
  }

  copyShareLink(): void {
    const url = this.shareUrl();
    if (!url) return;
    navigator.clipboard.writeText(url).then(
      () => this.toastService.success('Link copied to clipboard.'),
      () => this.toastService.error('Could not copy to clipboard.')
    );
  }

  editTable(): void {
    const table = this.table();
    if (!table || !table.canEdit) return;

    const modalRef = this.modalService.open(MetadataTableEditModal, {
      size: 'lg',
      centered: true
    });

    modalRef.componentInstance.table = table;

    modalRef.componentInstance.tableSaved.subscribe((updatedTable: MetadataTable) => {
      // Update the local table data
      this.table.set(updatedTable);
      this.toastService.success(`Table "${updatedTable.name}" updated successfully!`);
    });

    modalRef.result.catch(() => {
      // Modal was dismissed - no action needed
    });
  }

  triggerFileInput(): void {
    this.fileInput.nativeElement.click();
  }

  triggerExcelInput(): void {
    this.excelInput.nativeElement.click();
  }

  async importSdrf(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;

    const file = input.files[0];
    const table = this.table();
    if (!table) return;

    if (!file.name.toLowerCase().endsWith('.txt') && !file.name.toLowerCase().endsWith('.tsv')) {
      this.toastService.error('Please select a valid SDRF file (.txt or .tsv)');
      input.value = '';
      return;
    }

    if (await this.confirmDialog.confirm({ message: `Import SDRF data into table "${table.name}"?\n\nThis will add new columns and may modify existing data.` })) {
      input.value = '';
      this.isLoading.set(true);

      this.chunkedUploadService.uploadFileInChunks(
        file,
        1024 * 1024,
        {
          metadataTableId: table.id,
          createPools: true,
          replaceExisting: false,
          overrideSampleCount: this.overrideSampleCount(),
          applySchemaTemplates: this.applySchemaTemplates(),
          onProgress: (_progress) => {}
        }
      ).subscribe({
        next: (result) => {
          this.isLoading.set(false);
          if (result?.taskId) {
            this.toastService.success(`SDRF import task queued successfully! Task ID: ${result.taskId}`);
            this.asyncTaskService.monitorTask(result.taskId);
          } else {
            this.toastService.success('SDRF file imported successfully!');
            this.loadTable(table.id);
          }
        },
        error: (error) => {
          this.isLoading.set(false);
          const errorMsg = error?.error?.detail || error?.error?.message || 'Failed to import SDRF file';
          this.toastService.error(errorMsg);
        }
      });
    } else {
      input.value = '';
    }
  }

  async importExcel(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;

    const file = input.files[0];
    const table = this.table();
    if (!table) return;

    if (!file.name.toLowerCase().endsWith('.xlsx') && !file.name.toLowerCase().endsWith('.xls')) {
      this.toastService.error('Please select a valid Excel file (.xlsx or .xls)');
      input.value = '';
      return;
    }

    if (await this.confirmDialog.confirm({ message: `Import Excel data into table "${table.name}"?\n\nThis will update existing columns and may modify data.` })) {
      input.value = '';
      this.isLoading.set(true);

      this.chunkedUploadService.uploadFileInChunks(
        file,
        1024 * 1024,
        {
          metadataTableId: table.id,
          createPools: true,
          replaceExisting: false,
          overrideSampleCount: this.overrideSampleCount(),
          onProgress: (_progress) => {}
        }
      ).subscribe({
        next: (result) => {
          this.isLoading.set(false);
          if (result?.taskId) {
            this.toastService.success(`Excel import task queued successfully! Task ID: ${result.taskId}`);
            this.asyncTaskService.monitorTask(result.taskId);
          } else {
            this.toastService.success('Excel file imported successfully!');
            this.loadTable(table.id);
          }
        },
        error: (error) => {
          this.isLoading.set(false);
          const errorMsg = error?.error?.detail || error?.error?.message || 'Failed to import Excel file';
          this.toastService.error(errorMsg);
        }
      });
    } else {
      input.value = '';
    }
  }

  setIncludeAnnotationTool(include: boolean): void {
    this.includeAnnotationTool.set(include);
    saveIncludeAnnotationTool(include);
  }

  exportToSdrf(format: 'sdrf' | 'excel' = 'sdrf'): void {
    const table = this.table();
    if (!table || !table.columns || table.columns.length === 0) {
      this.toastService.error('No columns available for export');
      return;
    }

    if (format === 'excel') {
      // Show Excel export options modal
      const modalRef = this.modalService.open(ExcelExportModalComponent, {
        size: 'lg',
        backdrop: 'static'
      });

      if (table.labGroup) {
        modalRef.componentInstance.contextLabGroup = { id: table.labGroup, name: table.labGroupName || 'This lab group' };
      }
      modalRef.result.then((options: ExcelExportOptions) => {
        this.performExcelExport(table, options);
      }).catch(() => {
        // Modal was dismissed - no action needed
      });
    } else {
      // Direct SDRF export
      this.performSdrfExport(table);
    }
  }

  private performExcelExport(table: MetadataTable, options: ExcelExportOptions): void {
    const columnIds = table.columns!.map(col => col.id!);

    // Prepare lab group IDs based on options
    let labGroupIds: number[] | undefined = undefined;
    if (options.includeLabGroups === 'selected') {
      labGroupIds = options.selectedLabGroupIds;
    } else if (options.includeLabGroups === 'all') {
      // Pass empty array to signal "include all lab groups"
      labGroupIds = [];
    }
    // For 'none', labGroupIds stays undefined

    this.asyncTaskService.queueExcelExport({
      metadataTableId: table.id,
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
        const errorMsg = error?.error?.detail || error?.error?.message || 'Failed to queue Excel export';
        this.toastService.error(errorMsg);
      }
    });
  }

  private performSdrfExport(table: MetadataTable): void {
    const columnIds = table.columns!.map(col => col.id!);

    this.asyncTaskService.queueSdrfExport({
      metadataTableId: table.id,
      metadataColumnIds: columnIds,
      sampleNumber: table.sampleCount,
      exportFormat: 'sdrf',
      includePools: true,
      includeAnnotationTool: this.includeAnnotationTool()
    }).subscribe({
      next: (response) => {
        this.toastService.success(`SDRF export queued successfully! Task ID: ${response.taskId}`);
      },
      error: (error) => {
        const errorMsg = error?.error?.detail || error?.error?.message || 'Failed to queue SDRF export';
        this.toastService.error(errorMsg);
      }
    });
  }

  private handleExportRequest(exportRequest: any, format: 'excel' | 'sdrf'): void {
    exportRequest.subscribe({
      next: (response: { taskId: string; message: string }) => {
        this.isLoading.set(false);
        this.toastService.success(`${format.toUpperCase()} export task queued successfully! Task ID: ${response.taskId}`);

        // Start monitoring tasks if not already started
      },
      error: (error: any) => {
        this.isLoading.set(false);
        const errorMsg = error?.error?.detail || 'Failed to export table';
        this.toastService.error(errorMsg);
      }
    });
  }

  async deleteTable(): Promise<void> {
    const table = this.table();
    if (!table) return;

    if (await this.confirmDialog.confirm({ message: `Are you sure you want to delete the table "${table.name}"?\n\nThis action cannot be undone.` })) {
      this.isLoading.set(true);
      this.metadataTableService.deleteMetadataTable(table.id).subscribe({
        next: () => {
          this.toastService.success(`Table "${table.name}" deleted successfully!`);
          this.navigateBack();
        },
        error: (error) => {
          this.isLoading.set(false);
          const errorMsg = error?.error?.detail || error?.message || 'Failed to delete table. Please try again.';
          this.toastService.error(errorMsg);
        }
      });
    }
  }

  getTableStatusBadge(): string {
    const table = this.table();
    if (!table) return '';
    if (table.isPublished) return 'Published';
    if (table.isLocked) return 'Locked';
    return 'Draft';
  }

  getTableStatusClass(): string {
    const table = this.table();
    if (!table) return '';
    if (table.isPublished) return 'bg-success';
    if (table.isLocked) return 'bg-warning';
    return 'bg-secondary';
  }

  getColumnTypeIcon(column: MetadataColumn): string {
    const type = column.type?.toLowerCase() || '';
    if (type.includes(ColumnType.CHARACTERISTICS)) return 'bi-tags';
    if (type.includes(ColumnType.FACTOR_VALUE.replace('_', ' '))) return 'bi-sliders';
    if (type.includes(ColumnType.COMMENT)) return 'bi-chat-left-text';
    if (type.includes(ColumnType.SOURCE_NAME.replace('_', ' '))) return 'bi-diagram-3';
    if (type === ColumnType.SPECIAL) return 'bi-star';
    return 'bi-circle';
  }

  getColumnTypeClass(column: MetadataColumn): string {
    const type = column.type?.toLowerCase() || '';
    if (type.includes(ColumnType.CHARACTERISTICS)) return 'text-primary';
    if (type.includes(ColumnType.FACTOR_VALUE.replace('_', ' '))) return 'text-success';
    if (type.includes(ColumnType.COMMENT)) return 'text-info';
    if (type.includes(ColumnType.SOURCE_NAME.replace('_', ' '))) return 'text-warning';
    if (type === ColumnType.SPECIAL) return 'text-danger';
    return 'text-muted';
  }

  getColumnHeaderClass(column: MetadataColumn): string {
    let baseClass = '';
    const type = column.type?.toLowerCase() || '';
    if (type.includes(ColumnType.CHARACTERISTICS)) baseClass = 'bg-primary-subtle text-primary-emphasis';
    else if (type.includes(ColumnType.FACTOR_VALUE.replace('_', ' '))) baseClass = 'bg-success-subtle text-success-emphasis';
    else if (type.includes(ColumnType.COMMENT)) baseClass = 'bg-info-subtle text-info-emphasis';
    else if (type.includes(ColumnType.SOURCE_NAME.replace('_', ' '))) baseClass = 'bg-warning-subtle text-warning-emphasis';
    else if (type === ColumnType.SPECIAL) baseClass = 'bg-danger-subtle text-danger-emphasis';
    else baseClass = 'bg-body-secondary text-body';

    // Add hidden column styling
    if (column.hidden) {
      baseClass += ' opacity-50 text-decoration-line-through';
    }

    return baseClass;
  }

  getShortColumnName(column: MetadataColumn): string {
    if (column.displayName) {
      return column.displayName;
    }

    let name = column.name;

    // Handle different column types
    const type = column.type?.toLowerCase() || '';

    if (type.includes(ColumnType.CHARACTERISTICS)) {
      name = name.replace(/^characteristics\s*\[/i, '').replace(/\]$/, '');
    } else if (type.includes(ColumnType.FACTOR_VALUE.replace('_', ' '))) {
      name = name.replace(/^factor\s*value\s*\[/i, '').replace(/\]$/, '');
    } else if (type.includes(ColumnType.COMMENT)) {
      name = name.replace(/^comment\s*\[/i, '').replace(/\]$/, '');
    } else if (type === ColumnType.SPECIAL) {
      // Special columns have no prefix or brackets - use name as is
      return name;
    }

    // Remove any remaining square brackets for other types
    name = name.replace(/[\[\]]/g, '');

    // Clean up extra spaces
    name = name.trim();

    return name || column.name; // Fallback to original name if cleaning results in empty string
  }

  hasModifiers(column: MetadataColumn): boolean {
    return !!(column.modifiers && Array.isArray(column.modifiers) && column.modifiers.length > 0);
  }

  getColumnValueDisplay(column: MetadataColumn): string {
    const defaultValue = column.value || '';
    if (!this.hasModifiers(column)) {
      return defaultValue || 'No default value';
    }
    return defaultValue ? `Default: ${defaultValue}` : 'Default: (empty)';
  }

  getModifiersDisplay(column: MetadataColumn): string[] {
    if (!this.hasModifiers(column)) {
      return [];
    }
    return column.modifiers!.map(modifier =>
      `Samples ${modifier.samples}: "${modifier.value}"`
    );
  }

  // Sample Pool Methods
  getPoolSampleCount(pool: SamplePool): number {
    return pool.pooledOnlySamples.length + pool.pooledAndIndependentSamples.length;
  }

  getPoolSampleDisplay(pool: SamplePool): string {
    const pooledOnly = pool.pooledOnlySamples.length;
    const pooledAndIndependent = pool.pooledAndIndependentSamples.length;
    const total = pooledOnly + pooledAndIndependent;

    if (pooledOnly > 0 && pooledAndIndependent > 0) {
      return `${total} samples (${pooledOnly} pool-only, ${pooledAndIndependent} shared)`;
    } else if (pooledOnly > 0) {
      return `${pooledOnly} pool-only samples`;
    } else if (pooledAndIndependent > 0) {
      return `${pooledAndIndependent} shared samples`;
    } else {
      return '0 samples';
    }
  }

  getPoolSamples(pool: SamplePool): string {
    const allSamples = [...pool.pooledOnlySamples, ...pool.pooledAndIndependentSamples].sort((a, b) => a - b);
    if (allSamples.length === 0) return 'None';

    // Group consecutive numbers into ranges
    const ranges: string[] = [];
    let start = allSamples[0];
    let end = allSamples[0];

    for (let i = 1; i < allSamples.length; i++) {
      if (allSamples[i] === end + 1) {
        end = allSamples[i];
      } else {
        ranges.push(start === end ? start.toString() : `${start}-${end}`);
        start = end = allSamples[i];
      }
    }
    ranges.push(start === end ? start.toString() : `${start}-${end}`);

    return ranges.join(', ');
  }

  getPoolTypeIcon(pool: SamplePool): string {
    return pool.isReference ? 'bi-star-fill' : 'bi-layers';
  }

  getPoolTypeClass(pool: SamplePool): string {
    return pool.isReference ? 'text-warning' : 'text-primary';
  }

  getPoolTypeLabel(pool: SamplePool): string {
    return pool.isReference ? 'Reference Pool' : 'Sample Pool';
  }

  viewPoolDetails(pool: SamplePool): void {
    const modalRef = this.modalService.open(SamplePoolDetailsModal, {
      size: 'lg',
      centered: true
    });

    modalRef.componentInstance.pool = pool;
  }

  editPool(pool: SamplePool): void {
    const table = this.table();
    if (!table || !table.canEdit) return;

    const modalRef = this.modalService.open(SamplePoolEditModal, {
      size: 'lg',
      centered: true
    });

    modalRef.componentInstance.pool = pool;
    modalRef.componentInstance.maxSampleCount = table.sampleCount;

    modalRef.componentInstance.poolSaved.subscribe((updatedPool: SamplePool) => {
      // Reload the entire table to sync all pool-related changes
      this.loadTable(table.id);
      this.toastService.success(`Pool "${updatedPool.poolName}" updated successfully!`);
    });
  }

  /**
   * Replace one value with another across the table's columns, chosen in the Search & Replace dialog.
   */
  openSearchReplace(): void {
    const table = this.table();
    if (!table?.id) return;
    const config: SearchReplaceConfig = {
      context: 'table',
      tableId: table.id,
      tableName: table.name,
      columns: this.sortedColumns()
    };
    const modalRef = this.modalService.open(SearchReplaceModal, { size: 'lg', backdrop: 'static' });
    modalRef.componentInstance.config = config;
    modalRef.result.then((result: { action: string; data: { oldValue: string; newValue: string; columnId?: number; columnName?: string; updatePools?: boolean } }) => {
      if (result?.action !== 'replace') return;
      this.isLoading.set(true);
      this.metadataTableService.replaceColumnValue(table.id, result.data).subscribe({
        next: (replaced) => {
          this.toastService.success(`Replaced "${replaced.oldValue}" with "${replaced.newValue}" in ${replaced.columnsUpdated} of ${replaced.columnsChecked} columns.`);
          this.loadTable(table.id);
        },
        error: () => {
          this.isLoading.set(false);
          this.toastService.error('Failed to replace the value');
        }
      });
    }).catch(() => {});
  }

  createPool(): void {
    const table = this.table();
    if (!table || !table.canEdit) return;

    const modalRef = this.modalService.open(SamplePoolCreateModal, {
      size: 'xl',
      centered: true,
      backdrop: 'static'
    });

    modalRef.componentInstance.metadataTable = table;

    modalRef.componentInstance.poolCreated.subscribe((createdPool: SamplePool) => {
      // Reload the entire table to sync all pool-related changes
      this.loadTable(table.id);
      this.toastService.success(`Pool "${createdPool.poolName}" created successfully!`);
    });

    modalRef.result.catch(() => {
      // Modal was dismissed - no action needed
    });
  }

  async deletePool(pool: SamplePool): Promise<void> {
    const table = this.table();
    if (!table || !pool.id) return;

    if (await this.confirmDialog.confirm({ message: `Are you sure you want to delete the pool "${pool.poolName}"?\n\nThis action cannot be undone.` })) {
      this.samplePoolService.deleteSamplePool(pool.id).subscribe({
        next: () => {
          this.loadTable(table.id);
          this.toastService.success(`Pool "${pool.poolName}" deleted successfully!`);
        },
        error: () => {
          this.toastService.error(`Failed to delete pool "${pool.poolName}"`);
        }
      });
    }
  }

  // Metadata value editing methods
  editColumnValue(column: MetadataColumn): void {
    const table = this.table();
    if (!table || !table.canEdit || !column.id) return;

    const sampleData = Array.from({ length: table.sampleCount }, (_, i) => {
      const index = i + 1;
      return {
        index,
        value: this.getSampleColumnValue(column, index),
        sourceName: `Sample ${index}`
      };
    });

    const columnConfig = this.officialColumnCache.getMergedColumnConfig(column.name);

    const config: MetadataValueEditConfig = {
      columnId: column.id,
      columnName: column.name,
      columnType: column.type,
      ontologyType: column.ontologyType,
      enableTypeahead: true,
      currentValue: column.value,
      context: 'table',
      tableId: table.id,
      labGroupId: table.labGroup,
      labGroupName: table.labGroupName,
      enableMultiSampleEdit: true,
      sampleData: sampleData,
      maxSampleCount: table.sampleCount,
      inputType: columnConfig?.inputType,
      units: columnConfig?.units
    };

    const modalRef = this.modalService.open(MetadataValueEditModal, {
      size: 'xl',
      backdrop: 'static'
    });

    modalRef.componentInstance.config = config;

    modalRef.componentInstance.valueSaved.subscribe((result: string | { value: string; sampleIndices: number[] }) => {
      let apiData: any;

      if (typeof result === 'string') {
        // Simple string value - update default
        apiData = {
          value: result,
          value_type: 'default'
        };
      } else {
        // Multi-sample edit - update specific samples
        apiData = {
          value: result.value,
          sample_indices: result.sampleIndices,
          value_type: 'sample_specific'
        };
      }

      // Use the API to update the column value
      const requestData = {
        value: typeof result === 'string' ? result : result.value,
        sampleIndices: typeof result === 'string' ? undefined : result.sampleIndices,
        valueType: typeof result === 'string' ? 'default' as const : 'sample_specific' as const
      };

      this.metadataColumnService.updateColumnValue(column.id!, requestData).subscribe({
        next: (response) => {
          // Update the local column data with the returned column
          const currentTable = this.table();
          if (currentTable && currentTable.columns && response.column) {
            const updatedColumns = currentTable.columns.map(col =>
              col.id === column.id ? response.column : col
            );
            this.table.set({ ...currentTable, columns: updatedColumns });
          }
          this.toastService.success('Column value updated successfully!');
          modalRef.componentInstance.onClose();
        },
        error: (error) => {
          this.toastService.error('Failed to update column value');
        }
      });
    });
  }

  // Toggle column hidden property
  toggleColumnHidden(column: MetadataColumn): void {
    const table = this.table();
    if (!table || !table.canEdit || !column.id) return;

    const newHiddenValue = !column.hidden;

    this.metadataColumnService.patchMetadataColumn(column.id, { hidden: newHiddenValue }).subscribe({
      next: (updatedColumn) => {
        // Update the local column data
        const currentTable = this.table();
        if (currentTable && currentTable.columns) {
          const updatedColumns = currentTable.columns.map(col =>
            col.id === column.id ? updatedColumn : col
          );
          this.table.set({ ...currentTable, columns: updatedColumns });

          // Reload the table data to sync pool columns
          this.loadTable(table.id);
        }
        this.toastService.success(`Column "${column.name}" visibility updated successfully!`);
      },
      error: (error) => {
        this.toastService.error('Failed to update column visibility');
      }
    });
  }

  autofillColumnValues(column: MetadataColumn): void {
    const table = this.table();
    if (!table || !table.canEdit || !column.id) return;

    const config: MetadataColumnAutofillConfig = {
      column: column,
      metadataTableId: table.id!,
      sampleCount: table.sampleCount,
      selectedSampleIndices: [],
      allColumns: table.columns || []
    };

    const modalRef = this.modalService.open(MetadataColumnAutofillModal, {
      size: 'xl',
      backdrop: 'static'
    });

    modalRef.componentInstance.config = config;

    modalRef.result.then((result: { success: boolean; updatedCount?: number; failedCount?: number }) => {
      this.loadTable(table.id);
      if (result.success) {
        this.toastService.success(`Auto-filled ${result.updatedCount ?? 0} sample(s) for "${column.name}"`);
      } else {
        this.toastService.warning(
          `Auto-filled ${result.updatedCount ?? 0} sample(s), ${result.failedCount ?? 0} failed for "${column.name}"`
        );
      }
    }).catch(() => {});
  }

  expandedColumnId = signal<number | null>(null);

  /**
   * Show or hide a column's details under its row in the list view.
   */
  viewColumnDetails(column: MetadataColumn): void {
    this.expandedColumnId.update(id => id === column.id ? null : column.id);
  }

  // Edit column settings
  editColumnSettings(column: MetadataColumn): void {
    const table = this.table();
    if (!table || !table.canEdit || !column.id) return;

    const modalRef = this.modalService.open(ColumnEditModal, {
      size: 'lg',
      backdrop: 'static',
      keyboard: false
    });

    // Configure modal for editing existing column
    modalRef.componentInstance.column = column;
    modalRef.componentInstance.templateId = null;
    modalRef.componentInstance.isEdit = true;

    // Handle column save
    modalRef.componentInstance.columnSaved.subscribe((columnData: Partial<MetadataColumn>) => {
      this.updateColumnSettings(column.id!, columnData);
      modalRef.componentInstance.onClose();
    });
  }

  // Open column history modal
  openColumnHistory(column: MetadataColumn): void {
    if (!column.id) return;

    const config: ColumnHistoryModalConfig = {
      columnId: column.id,
      columnName: column.displayName || column.name
    };

    const modalRef = this.modalService.open(MetadataColumnHistoryModal, {
      size: 'lg',
      backdrop: 'static'
    });

    modalRef.componentInstance.config = config;
  }

  openColumnOverrideImportModal(): void {
    const table = this.table();
    if (!table) return;

    const config: ColumnOverrideImportModalConfig = {
      tableId: table.id,
      tableName: table.name,
      sampleCount: table.sampleCount,
    };

    const modalRef = this.modalService.open(ColumnOverrideImportModal, {
      size: 'lg',
      backdrop: 'static',
    });

    modalRef.componentInstance.config = config;

    modalRef.result
      .then((result) => {
        if (result) {
          this.toastService.success(`Import applied: ${result.columnsUpdated} column(s) updated`);
          this.loadTable(table.id);
        }
      })
      .catch(() => {});
  }

  // Update column settings
  private updateColumnSettings(columnId: number, columnData: Partial<MetadataColumn>): void {
    this.metadataColumnService.patchMetadataColumn(columnId, columnData).subscribe({
      next: (updatedColumn) => {
        // Update the local column data
        const currentTable = this.table();
        if (currentTable && currentTable.columns) {
          const updatedColumns = currentTable.columns.map(col =>
            col.id === columnId ? updatedColumn : col
          );
          this.table.set({ ...currentTable, columns: updatedColumns });
        }
        this.toastService.success(`Column "${updatedColumn.name}" updated successfully!`);

        // Reload the table to sync any changes
        this.loadTable(currentTable!.id);
      },
      error: (error) => {
        this.toastService.error('Failed to update column settings');
      }
    });
  }

  // Pool metadata value editing method
  editPoolColumnValue(pool: SamplePool, column: any): void {
    const table = this.table();
    if (!table || !table.canEdit) return;

    // Find the pool's metadata column that corresponds to this table column
    const poolColumn = pool.metadataColumns?.find(pc => pc.name === column.name);
    if (!poolColumn || !poolColumn.id) return;

    const poolColumnConfig = this.officialColumnCache.getMergedColumnConfig(poolColumn.name);

    const config: MetadataValueEditConfig = {
      columnId: poolColumn.id,
      columnName: poolColumn.name,
      columnType: poolColumn.type,
      ontologyType: poolColumn.ontologyType,
      enableTypeahead: true,
      currentValue: poolColumn.value,
      context: 'pool',
      tableId: table.id,
      labGroupId: table.labGroup,
      labGroupName: table.labGroupName,
      poolId: pool.id,
      inputType: poolColumnConfig?.inputType,
      units: poolColumnConfig?.units
    };

    const modalRef = this.modalService.open(MetadataValueEditModal, {
      size: 'lg',
      backdrop: 'static'
    });

    modalRef.componentInstance.config = config;
    modalRef.componentInstance.valueSaved.subscribe((newValue: string) => {
      this.metadataColumnService.patchMetadataColumn(poolColumn.id!, { value: newValue }).subscribe({
        next: () => {
          const currentTable = this.table();
          if (currentTable && currentTable.samplePools) {
            const updatedPools = currentTable.samplePools.map(p => {
              if (p.id === pool.id) {
                const updatedMetadataColumns = p.metadataColumns.map((mc: MetadataColumn) =>
                  mc.id === poolColumn.id ? { ...mc, value: newValue } : mc
                );
                return { ...p, metadataColumns: updatedMetadataColumns };
              }
              return p;
            });
            this.table.set({ ...currentTable, samplePools: updatedPools });
          }
          this.toastService.success('Pool column value updated successfully!');
          modalRef.componentInstance.onClose();
        },
        error: () => this.toastService.error('Failed to save the pool value')
      });
    });
  }

  // Sample-specific metadata value editing method
  editSampleColumnValue(column: MetadataColumn, sampleIndex: number): void {
    const table = this.table();
    if (!table || !table.canEdit || !column.id) return;

    // Get current value for this sample (could be default or modified)
    const currentValue = this.getSampleColumnValue(column, sampleIndex);

    const sampleColumnConfig = this.officialColumnCache.getMergedColumnConfig(column.name);

    const config: MetadataValueEditConfig = {
      columnId: column.id,
      columnName: column.name,
      columnType: column.type,
      ontologyType: column.ontologyType,
      enableTypeahead: true,
      currentValue: currentValue,
      context: 'table',
      tableId: table.id,
      labGroupId: table.labGroup,
      labGroupName: table.labGroupName,
      inputType: sampleColumnConfig?.inputType,
      units: sampleColumnConfig?.units
    };

    const modalRef = this.modalService.open(MetadataValueEditModal, {
      size: 'lg',
      backdrop: 'static'
    });

    modalRef.componentInstance.config = config;
    modalRef.componentInstance.valueSaved.subscribe((newValue: string) => {
      // Use the API to update the sample-specific value
      this.metadataColumnService.updateColumnValue(column.id!, {
        value: newValue,
        sampleIndices: [sampleIndex],
        valueType: 'sample_specific'
      }).subscribe({
        next: (response) => {
          // Update the local column data with the returned column
          const currentTable = this.table();
          if (currentTable && currentTable.columns && response.column) {
            const updatedColumns = currentTable.columns.map(col =>
              col.id === column.id ? response.column : col
            );
            this.table.set({ ...currentTable, columns: updatedColumns });
          }
          this.toastService.success(`Sample ${sampleIndex} value updated successfully!`);
          modalRef.componentInstance.onClose();
        },
        error: (error) => {
          this.toastService.error(`Failed to update sample ${sampleIndex} value`);
        }
      });
    });
  }

  // Helper method to get current value for a specific sample
  private getSampleColumnValue(column: MetadataColumn, sampleIndex: number): string {
    // Check if this sample has a specific modifier
    if (column.modifiers && column.modifiers.length > 0) {
      for (const modifier of column.modifiers) {
        if (modifier?.samples) {
          const sampleRanges = modifier.samples.split(',').map((s: string) => s.trim()).filter((s: string) => s.length > 0);
          for (const range of sampleRanges) {
            if (range.includes('-')) {
              const parts = range.split('-').map((n: string) => n.trim());
              if (parts.length === 2) {
                const start = parseInt(parts[0]);
                const end = parseInt(parts[1]);
                if (!isNaN(start) && !isNaN(end) && sampleIndex >= start && sampleIndex <= end) {
                  return modifier.value || '';
                }
              }
            } else {
              const sampleNum = parseInt(range);
              if (!isNaN(sampleNum) && sampleNum === sampleIndex) {
                return modifier.value || '';
              }
            }
          }
        }
      }
    }
    // Return default value if no modifier found
    return column.value || '';
  }


  async removeColumn(column: MetadataColumn): Promise<void> {
    const table = this.table();
    if (!table || !table.canEdit || !column.id) return;

    if (await this.confirmDialog.confirm({ message: `Are you sure you want to remove the column "${column.name}"?\n\nThis action cannot be undone and will remove all data in this column.` })) {
      this.metadataColumnService.deleteMetadataColumn(column.id).subscribe({
        next: () => {
          const currentTable = this.table();
          if (currentTable && currentTable.columns) {
            const updatedColumns = currentTable.columns.filter(col => col.id !== column.id);
            this.table.set({ ...currentTable, columns: updatedColumns });
          }
          this.toastService.success(`Column "${column.name}" removed successfully!`);
        },
        error: () => {
          this.toastService.error(`Failed to remove column "${column.name}"`);
        }
      });
    }
  }

  /**
   * Open modal to add a new column with automatic reordering
   */
  openAddColumnModal(): void {
    const modalRef = this.modalService.open(ColumnEditModal, {
      size: 'lg',
      backdrop: 'static',
      keyboard: false
    });

    // Configure modal for adding new column
    modalRef.componentInstance.column = null;
    modalRef.componentInstance.templateId = null;
    modalRef.componentInstance.isEdit = false;

    // Handle column save
    modalRef.componentInstance.columnSaved.subscribe((columnData: Partial<MetadataColumn>) => {
      this.addColumnWithAutoReorder(columnData);
      modalRef.componentInstance.onClose();
    });
  }

  /**
   * Add a new column using the new API with automatic reordering
   */
  private addColumnWithAutoReorder(columnData: Partial<MetadataColumn>): void {
    const currentTable = this.table();
    if (!currentTable) {
      this.toastService.error('No table selected');
      return;
    }

    this.isLoading.set(true);

    this.metadataTableService.addColumnWithAutoReorder(currentTable.id, {
      columnData: columnData
    }).subscribe({
      next: (response: { message: string; column: MetadataColumn; reordered: boolean; schemaIdsUsed: number[] }) => {
        // Update the local table data with the new column
        const updatedColumns = [...(currentTable.columns || []), response.column];
        this.table.set({ ...currentTable, columns: updatedColumns });

        // Show success message with reordering info
        let message = `Column "${response.column.name}" added successfully!`;
        if (response.reordered) {
          message += ` Columns reordered using ${response.schemaIdsUsed.length} schema(s).`;
        }

        this.toastService.success(message);

        // Refresh the table to get the latest column positions
        this.loadTable(currentTable.id);
      },
      error: (error: any) => {
        this.toastService.error('Failed to add column');
      },
      complete: () => {
        this.isLoading.set(false);
      }
    });
  }

  /**
   * Reorder columns by schema selection
   */
  reorderColumns(): void {
    const currentTable = this.table();
    if (!currentTable) {
      this.toastService.error('No table selected');
      return;
    }

    const modalRef = this.modalService.open(SchemaSelectionModal, {
      size: 'lg',
      backdrop: 'static'
    });

    modalRef.componentInstance.title = 'Reorder Columns by Schema';
    modalRef.componentInstance.description = `Select schemas to reorder columns in "${currentTable.name}". Columns will be arranged based on the selected schema order.`;

    modalRef.result.then((result: SchemaSelectionResult) => {
      if (result && result.selectedSchemaIds) {
        this.performColumnReorder(currentTable.id, result.selectedSchemaIds);
      }
    }).catch(() => {
      // Modal was dismissed - no action needed
    });
  }

  /**
   * Perform the actual column reordering with async task monitoring
   */
  private performColumnReorder(tableId: number, schemaIds: number[]): void {
    this.isLoading.set(true);

    this.metadataTableService.reorderColumnsBySchemaAsync(tableId, schemaIds).subscribe({
      next: (response) => {
        this.toastService.success(`Column reorder task queued successfully! Task ID: ${response.taskId}`);
        
        // Mark task for monitoring and start real-time updates (same pattern as imports)
        this.asyncTaskService.monitorTask(response.taskId);
        
        this.isLoading.set(false);
      },
      error: (error) => {
        this.toastService.error('Failed to start column reordering');
        this.isLoading.set(false);
      }
    });
  }

  onColumnDrop(event: CdkDragDrop<MetadataColumn[]>): void {
    if (event.previousIndex === event.currentIndex || !this.listInNaturalOrder()) return;

    const currentTable = this.table();
    if (!currentTable?.canEdit) return;

    const dragColumns = [...this.dragColumnsForList()];
    moveItemInArray(dragColumns, event.previousIndex, event.currentIndex);
    
    // Update columnPosition for all columns in the new order
    dragColumns.forEach((col, index) => {
      col.columnPosition = index;
    });
    
    this.dragColumnsForList.set(dragColumns);

    // Update the main table data too
    const updatedTableColumns = [...(currentTable.columns || [])];
    dragColumns.forEach((dragCol, index) => {
      const tableColIndex = updatedTableColumns.findIndex(col => col.id === dragCol.id);
      if (tableColIndex !== -1) {
        updatedTableColumns[tableColIndex] = { ...updatedTableColumns[tableColIndex], columnPosition: index };
      }
    });
    
    this.table.update(table => table ? { ...table, columns: updatedTableColumns } : null);

    const draggedColumn = dragColumns[event.currentIndex];
    const newPosition = event.currentIndex;

    this.metadataTableService.reorderColumn(currentTable.id, draggedColumn.id, newPosition).subscribe({
      next: () => {
        this.toastService.success('Column reordered successfully');
        this.loadTable(currentTable.id);
      },
      error: () => {
        this.toastService.error('Failed to reorder column');
        this.loadTable(currentTable.id);
      }
    });
  }
}
