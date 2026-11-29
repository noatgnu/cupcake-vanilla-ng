import { Component, Input, OnInit, signal, ChangeDetectionStrategy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NgbActiveModal, NgbNavModule } from '@ng-bootstrap/ng-bootstrap';
import { MetadataColumn, AdvancedAutofillRequest } from '../../models';
import { BasicAutofillComponent, BasicAutofillConfig, BasicAutofillResult } from './basic-autofill';
import { AdvancedAutofillComponent, AdvancedAutofillConfig } from './advanced-autofill';
import { MetadataColumnService } from '../../services/metadata-column';
import { MetadataTableService } from '../../services/metadata-table';

export interface MetadataColumnAutofillConfig {
  column: MetadataColumn;
  metadataTableId: number;
  sampleCount: number;
  selectedSampleIndices?: number[];
  allColumns?: MetadataColumn[];
}

@Component({
  selector: 'ccv-metadata-column-autofill-modal',
  standalone: true,
  imports: [CommonModule, NgbNavModule, BasicAutofillComponent, AdvancedAutofillComponent],
  templateUrl: './metadata-column-autofill-modal.html',
  styleUrl: './metadata-column-autofill-modal.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MetadataColumnAutofillModal implements OnInit {
  @Input() config!: MetadataColumnAutofillConfig;

  private metadataColumnService = inject(MetadataColumnService);
  private metadataTableService = inject(MetadataTableService);

  activeTab = signal<1 | 2>(1);
  error = signal<string | null>(null);
  basicConfig = signal<BasicAutofillConfig | null>(null);
  advancedConfig = signal<AdvancedAutofillConfig | null>(null);

  constructor(private activeModal: NgbActiveModal) {}

  ngOnInit(): void {
    this.basicConfig.set({
      column: this.config.column,
      sampleCount: this.config.sampleCount,
      selectedSampleIndices: this.config.selectedSampleIndices,
      allColumns: this.config.allColumns
    });

    this.advancedConfig.set({
      metadataTableId: this.config.metadataTableId,
      sampleCount: this.config.sampleCount,
      allColumns: this.config.allColumns
    });
  }

  /**
   * Save the basic fill's values to the column's samples, then close with the number of samples changed.
   */
  onBasicSubmit(result: BasicAutofillResult): void {
    const updates = result.values.map(item => ({ sampleIndex: item.sampleIndex, value: item.value }));
    this.error.set(null);
    this.metadataColumnService.bulkUpdateSampleValues(this.config.column.id!, updates).subscribe({
      next: (response) => this.activeModal.close({
        success: response.failedCount === 0,
        mode: 'basic',
        updatedCount: response.updatedCount,
        failedCount: response.failedCount
      }),
      error: () => {
        this.error.set('The values could not be saved.');
      }
    });
  }

  /**
   * Run the advanced fill on the table, then close with the number of samples changed.
   */
  onAdvancedSubmit(request: AdvancedAutofillRequest): void {
    this.error.set(null);
    this.metadataTableService.advancedAutofill(this.config.metadataTableId, request).subscribe({
      next: (response) => this.activeModal.close({
        success: true,
        mode: 'advanced',
        updatedCount: response.samplesModified
      }),
      error: () => {
        this.error.set('The auto-fill could not be applied.');
      }
    });
  }

  close(): void {
    this.activeModal.dismiss('cancel');
  }
}
