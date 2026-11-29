import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { CUPCAKE_CORE_CONFIG } from '@noatgnu/cupcake-core';
import { of, throwError } from 'rxjs';
import { MetadataColumnAutofillModal } from './metadata-column-autofill-modal';
import { MetadataColumnService } from '../../services/metadata-column';
import { MetadataTableService } from '../../services/metadata-table';
import { signal, WritableSignal } from '@angular/core';

interface MetadataColumn {
  id: number;
  metadataTable: number;
  name: string;
  displayName: string;
  type: string;
  columnPosition: number;
}

interface BasicAutofillConfig {
  column: MetadataColumn;
  sampleCount: number;
}

interface AdvancedAutofillConfig {
  metadataTableId: number;
  sampleCount: number;
  allColumns?: MetadataColumn[];
}

describe('MetadataColumnAutofillModal', () => {
  let activeTab: WritableSignal<number>;
  let basicConfig: WritableSignal<BasicAutofillConfig | null>;
  let advancedConfig: WritableSignal<AdvancedAutofillConfig | null>;

  const mockColumn: MetadataColumn = {
    id: 1,
    metadataTable: 1,
    name: 'test column',
    displayName: 'Test Column',
    type: 'text',
    columnPosition: 0
  };

  beforeEach(() => {
    activeTab = signal(1);
    basicConfig = signal<BasicAutofillConfig | null>({
      column: mockColumn,
      sampleCount: 10
    });
    advancedConfig = signal<AdvancedAutofillConfig | null>({
      metadataTableId: 1,
      sampleCount: 10,
      allColumns: [mockColumn]
    });
  });

  it('should initialize with basic tab active', () => {
    expect(activeTab()).toBe(1);
  });

  it('should have basic config', () => {
    expect(basicConfig()).toBeTruthy();
    expect(basicConfig()?.sampleCount).toBe(10);
  });

  it('should have advanced config', () => {
    expect(advancedConfig()).toBeTruthy();
    expect(advancedConfig()?.metadataTableId).toBe(1);
  });

  it('should switch tabs', () => {
    activeTab.set(2);
    expect(activeTab()).toBe(2);
    activeTab.set(1);
    expect(activeTab()).toBe(1);
  });
});

describe('MetadataColumnAutofillModal applying a basic fill', () => {
  let activeModal: jasmine.SpyObj<NgbActiveModal>;
  let columns: jasmine.SpyObj<MetadataColumnService>;
  let tables: jasmine.SpyObj<MetadataTableService>;

  function open(sampleCount: number) {
    activeModal = jasmine.createSpyObj('NgbActiveModal', ['close', 'dismiss']);
    columns = jasmine.createSpyObj('MetadataColumnService', ['bulkUpdateSampleValues']);
    columns.bulkUpdateSampleValues.and.returnValue(of({ message: '', updatedCount: sampleCount, failedCount: 0, column: {} as any }));
    tables = jasmine.createSpyObj('MetadataTableService', ['advancedAutofill']);
    TestBed.configureTestingModule({
      imports: [MetadataColumnAutofillModal],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: CUPCAKE_CORE_CONFIG, useValue: { apiUrl: 'http://localhost:8000/api/v1' } },
        { provide: NgbActiveModal, useValue: activeModal },
        { provide: MetadataColumnService, useValue: columns },
        { provide: MetadataTableService, useValue: tables }
      ]
    });
    const fixture = TestBed.createComponent(MetadataColumnAutofillModal);
    fixture.componentInstance.config = {
      column: { id: 9, name: 'comment[fraction identifier]', type: 'comment' },
      sampleCount,
      metadataTableId: 1
    } as any;
    fixture.detectChanges();
    return fixture;
  }

  it('saves the value to every sample when Apply is clicked, then closes', () => {
    const fixture = open(3);
    const template = fixture.nativeElement.querySelector('#template') as HTMLInputElement;
    template.value = '1';
    template.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const apply = fixture.nativeElement.querySelector('ccv-basic-autofill button[type="submit"]') as HTMLButtonElement;
    expect(apply.textContent).toContain('Apply to 3 samples');
    apply.click();
    expect(columns.bulkUpdateSampleValues).toHaveBeenCalledWith(9, [
      { sampleIndex: 1, value: '1' },
      { sampleIndex: 2, value: '1' },
      { sampleIndex: 3, value: '1' }
    ]);
    expect(activeModal.close).toHaveBeenCalledWith({ success: true, mode: 'basic', updatedCount: 3, failedCount: 0 });
  });

  it('stays open and says so when the values cannot be saved', () => {
    const fixture = open(3);
    columns.bulkUpdateSampleValues.and.returnValue(throwError(() => new Error('offline')));
    (fixture.nativeElement.querySelector('ccv-basic-autofill button[type="submit"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(activeModal.close).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('.alert-danger').textContent).toContain('could not be saved');
  });

  it('runs an advanced fill on the table, then closes with the samples changed', () => {
    const fixture = open(3);
    tables.advancedAutofill.and.returnValue(of({ status: 'success', samplesModified: 12, columnsModified: 2, variationsCombinations: 6, strategy: 'cartesian_product' }));
    const request = { templateSamples: [1], targetSampleCount: 12, variations: [], fillStrategy: 'cartesian_product' } as any;
    fixture.componentInstance.onAdvancedSubmit(request);
    expect(tables.advancedAutofill).toHaveBeenCalledWith(1, request);
    expect(activeModal.close).toHaveBeenCalledWith({ success: true, mode: 'advanced', updatedCount: 12 });
  });

  it('cannot apply without a template', () => {
    const fixture = open(3);
    const template = fixture.nativeElement.querySelector('#template') as HTMLInputElement;
    template.value = '';
    template.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const apply = fixture.nativeElement.querySelector('ccv-basic-autofill button[type="submit"]') as HTMLButtonElement;
    expect(apply.disabled).toBeTrue();
    apply.click();
    expect(activeModal.close).not.toHaveBeenCalled();
  });
});
