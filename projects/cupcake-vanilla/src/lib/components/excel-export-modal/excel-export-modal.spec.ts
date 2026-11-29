import { signal, WritableSignal, EnvironmentInjector, runInInjectionContext } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { LabGroupService } from '@noatgnu/cupcake-core';
import { of } from 'rxjs';
import { ExcelExportModalComponent } from './excel-export-modal';

describe('ExcelExportModalComponent', () => {
  let includeLabGroups: WritableSignal<'none' | 'selected' | 'all'>;
  let includePools: WritableSignal<boolean>;
  let selectedLabGroupIds: WritableSignal<number[]>;
  let showLabGroupSelection: WritableSignal<boolean>;

  function onIncludeLabGroupsChange(value: 'none' | 'selected' | 'all'): void {
    includeLabGroups.set(value);
    showLabGroupSelection.set(value === 'selected');
  }

  beforeEach(() => {
    includeLabGroups = signal<'none' | 'selected' | 'all'>('none');
    includePools = signal(true);
    selectedLabGroupIds = signal<number[]>([]);
    showLabGroupSelection = signal(false);
  });

  it('should initialize with default values', () => {
    expect(includeLabGroups()).toBe('none');
    expect(includePools()).toBe(true);
    expect(selectedLabGroupIds()).toEqual([]);
  });

  it('should show lab group selection when includeLabGroups is selected', () => {
    onIncludeLabGroupsChange('selected');
    expect(showLabGroupSelection()).toBe(true);
  });

  it('should hide lab group selection when includeLabGroups is none', () => {
    onIncludeLabGroupsChange('none');
    expect(showLabGroupSelection()).toBe(false);
  });

  it('should return correct options for confirm', () => {
    const options = {
      includeLabGroups: includeLabGroups(),
      selectedLabGroupIds: selectedLabGroupIds(),
      includePools: includePools()
    };
    expect(options).toEqual({
      includeLabGroups: 'none',
      selectedLabGroupIds: [],
      includePools: true
    });
  });
});

describe('ExcelExportModalComponent context lab group', () => {
  function dialog(context: { id: number; name: string } | null): ExcelExportModalComponent {
    const labGroups = jasmine.createSpyObj('LabGroupService', ['getMyLabGroups']);
    labGroups.getMyLabGroups.and.returnValue(of({ count: 1, next: null, previous: null,
      results: [{ id: 1, name: 'Imaging core' }] }));
    TestBed.configureTestingModule({
      providers: [{ provide: NgbActiveModal, useValue: {} }, { provide: LabGroupService, useValue: labGroups }]
    });
    const component = runInInjectionContext(TestBed.inject(EnvironmentInjector), () => new ExcelExportModalComponent());
    component.contextLabGroup = context;
    component.ngOnInit();
    return component;
  }

  it('should preselect the context lab group and list it with the user\'s groups', () => {
    const component = dialog({ id: 42, name: 'Mass spectrometry facility' });
    expect(component.includeLabGroups()).toBe('selected');
    expect(component.selectedLabGroupIds()).toEqual([42]);
    expect(component.availableLabGroups().map(group => group.id)).toEqual([42, 1]);
  });

  it('should offer no lab group favourites by default without a context', () => {
    const component = dialog(null);
    expect(component.includeLabGroups()).toBe('none');
    expect(component.availableLabGroups().map(group => group.id)).toEqual([1]);
  });
});
