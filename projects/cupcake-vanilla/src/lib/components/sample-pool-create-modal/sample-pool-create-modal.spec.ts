import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { CUPCAKE_CORE_CONFIG } from '@noatgnu/cupcake-core';
import { SamplePoolCreateModal } from './sample-pool-create-modal';

describe('SamplePoolCreateModal', () => {
  let fb: FormBuilder;
  let form: FormGroup;

  beforeEach(() => {
    fb = new FormBuilder();
    form = fb.group({
      poolName: ['', [Validators.required]],
      description: ['']
    });
  });

  it('should initialize form with empty values', () => {
    expect(form.get('poolName')?.value).toBe('');
    expect(form.get('description')?.value).toBe('');
  });

  it('should validate required pool name', () => {
    expect(form.get('poolName')?.valid).toBeFalse();
    form.get('poolName')?.setValue('Test Pool');
    expect(form.get('poolName')?.valid).toBeTrue();
  });

  it('should be valid when required fields are filled', () => {
    form.get('poolName')?.setValue('Test Pool');
    expect(form.valid).toBeTrue();
  });
});

describe('SamplePoolCreateModal assigning ticked samples', () => {
  let component: SamplePoolCreateModal;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [SamplePoolCreateModal],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: CUPCAKE_CORE_CONFIG, useValue: { apiUrl: 'http://localhost:8000/api/v1' } },
        { provide: NgbActiveModal, useValue: jasmine.createSpyObj('NgbActiveModal', ['close', 'dismiss']) }
      ]
    });
    const fixture = TestBed.createComponent(SamplePoolCreateModal);
    component = fixture.componentInstance;
    component.metadataTable = { id: 7, name: 'HEp-3 dormancy', sampleCount: 6, columns: [], samplePools: [] } as any;
    fixture.detectChanges();
  });

  const lists = () => [
    component.createForm.get('pooled_only_samples_text')!.value,
    component.createForm.get('pooled_and_independent_samples_text')!.value
  ];

  it('puts ticked samples in the pooled only list', () => {
    component.toggleSampleSelection(3);
    component.toggleSampleSelection(4);
    expect(lists()).toEqual(['3, 4', '']);
  });

  it('moves ticked samples to pooled and independent, and only there', () => {
    component.toggleSampleSelection(3);
    component.toggleSampleSelection(4);
    component.assignToPooledAndIndependent();
    expect(lists()).toEqual(['', '3, 4']);
  });

  it('keeps each sample in one list when assigning in turns, and drops unticked ones', () => {
    component.toggleSampleSelection(3);
    component.assignToPooledAndIndependent();
    component.toggleSampleSelection(5);
    expect(lists()).toEqual(['5', '3']);
    component.assignToPooledOnly();
    expect(lists()).toEqual(['3, 5', '']);
    component.toggleSampleSelection(3);
    expect(lists()).toEqual(['5', '']);
  });
});

