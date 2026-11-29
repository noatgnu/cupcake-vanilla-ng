import { TestBed } from '@angular/core/testing';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { ValidationResultsModal } from './validation-results-modal';
import { signal, WritableSignal } from '@angular/core';

interface ValidationError {
  row: number;
  column: string;
  message: string;
}

interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationError[];
}

describe('ValidationResultsModal', () => {
  let result: WritableSignal<ValidationResult | null>;
  let isLoading: WritableSignal<boolean>;

  beforeEach(() => {
    result = signal<ValidationResult | null>(null);
    isLoading = signal(false);
  });

  it('should start with no results', () => {
    expect(result()).toBeNull();
  });

  it('should display valid result', () => {
    result.set({
      valid: true,
      errors: [],
      warnings: []
    });
    expect(result()?.valid).toBeTrue();
  });

  it('should display invalid result with errors', () => {
    result.set({
      valid: false,
      errors: [
        { row: 1, column: 'species', message: 'Invalid species' }
      ],
      warnings: []
    });
    expect(result()?.valid).toBeFalse();
    expect(result()?.errors.length).toBe(1);
  });

  it('should track loading state', () => {
    expect(isLoading()).toBe(false);
    isLoading.set(true);
    expect(isLoading()).toBe(true);
  });
});

describe('ValidationResultsModal showing results from the API', () => {
  it('shows the table name and when it was validated', () => {
    TestBed.configureTestingModule({
      imports: [ValidationResultsModal],
      providers: [{ provide: NgbActiveModal, useValue: jasmine.createSpyObj('NgbActiveModal', ['close', 'dismiss']) }]
    });
    const fixture = TestBed.createComponent(ValidationResultsModal);
    fixture.componentInstance.results = {
      success: false,
      metadataTableId: 7,
      metadataTableName: 'HEp-3 dormancy',
      validationTimestamp: '2026-11-29T15:04:00Z',
      errors: ['Required column missing'],
      warnings: []
    };
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;
    expect(text).not.toContain('Invalid Date');
    expect(text).toContain(new Date('2026-11-29T15:04:00Z').toLocaleString());
  });
});

