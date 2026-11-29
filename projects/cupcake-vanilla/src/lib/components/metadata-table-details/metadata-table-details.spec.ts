import { signal, WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { CUPCAKE_CORE_CONFIG } from '@noatgnu/cupcake-core';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { of, throwError } from 'rxjs';
import { MetadataTableDetails } from './metadata-table-details';
import { SearchReplaceModal } from '../search-replace-modal/search-replace-modal';
import { MetadataTableService } from '../../services/metadata-table';
import { MetadataColumnService } from '../../services/metadata-column';
import { EventEmitter } from '@angular/core';

interface TableData {
  id: number;
  name: string;
  sampleCount: number;
}

describe('MetadataTableDetails', () => {
  let table: WritableSignal<TableData | null>;
  let isLoading: WritableSignal<boolean>;

  beforeEach(() => {
    table = signal<TableData | null>(null);
    isLoading = signal(false);
  });

  it('should start with no table loaded', () => {
    expect(table()).toBeNull();
  });

  it('should track loading state', () => {
    expect(isLoading()).toBe(false);
    isLoading.set(true);
    expect(isLoading()).toBe(true);
  });

  it('should be able to set table data', () => {
    const mockTable: TableData = {
      id: 1,
      name: 'Test Table',
      sampleCount: 10
    };
    table.set(mockTable);
    expect(table()).toEqual(mockTable);
  });
});

describe('MetadataTableDetails column list', () => {
  let component: MetadataTableDetails;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [MetadataTableDetails],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: CUPCAKE_CORE_CONFIG, useValue: { apiUrl: 'http://localhost:8000/api/v1' } }
      ]
    });
    component = TestBed.createComponent(MetadataTableDetails).componentInstance;
    component.preloadedTable = {
      id: 1,
      name: 'HEp-3 dormancy',
      canEdit: true,
      columns: [
        { id: 1, name: 'source name', type: 'source_name', value: 'D-HEp3 #1', columnPosition: 0 },
        { id: 2, name: 'characteristics[organism]', type: 'characteristics', value: 'homo sapiens', columnPosition: 1 },
        { id: 3, name: 'comment[instrument]', type: 'comment', value: 'LTQ Orbitrap Velos', columnPosition: 2 }
      ]
    } as any;
  });

  const names = () => component.listColumns().map(column => column.name);

  it('shows the columns in their order, and allows dragging them', () => {
    expect(names()).toEqual(['source name', 'characteristics[organism]', 'comment[instrument]']);
    expect(component.listInNaturalOrder()).toBeTrue();
  });

  it('shows only the columns matching the filter, and stops dragging', () => {
    component.columnFilter.set('ORGANISM');
    expect(names()).toEqual(['characteristics[organism]']);
    expect(component.listInNaturalOrder()).toBeFalse();
  });

  it('sorts by the chosen field, both ways, and stops dragging', () => {
    component.sortBy('value');
    expect(names()).toEqual(['source name', 'characteristics[organism]', 'comment[instrument]']);
    component.sortBy('value');
    expect(names()).toEqual(['comment[instrument]', 'characteristics[organism]', 'source name']);
    component.sortBy('type');
    expect(names()).toEqual(['characteristics[organism]', 'comment[instrument]', 'source name']);
    expect(component.listInNaturalOrder()).toBeFalse();
  });

  it('opens one column\'s details at a time, and closes them again', () => {
    const [first, second] = component.listColumns();
    component.viewColumnDetails(first);
    expect(component.expandedColumnId()).toBe(first.id);
    component.viewColumnDetails(second);
    expect(component.expandedColumnId()).toBe(second.id);
    component.viewColumnDetails(second);
    expect(component.expandedColumnId()).toBeNull();
  });

  it('sorts by position in reverse', () => {
    component.sortBy('position');
    expect(component.listInNaturalOrder()).toBeTrue();
    component.sortBy('position');
    expect(names()).toEqual(['comment[instrument]', 'characteristics[organism]', 'source name']);
    expect(component.listInNaturalOrder()).toBeFalse();
  });
});

describe('MetadataTableDetails search and replace', () => {
  let component: MetadataTableDetails;
  let modal: jasmine.SpyObj<NgbModal>;
  let tables: MetadataTableService;
  const opened = (result: Promise<unknown>) => {
    const instance: Record<string, unknown> = {};
    modal.open.and.returnValue({ componentInstance: instance, result } as any);
    return instance;
  };

  beforeEach(() => {
    modal = jasmine.createSpyObj('NgbModal', ['open']);
    TestBed.configureTestingModule({
      imports: [MetadataTableDetails],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: CUPCAKE_CORE_CONFIG, useValue: { apiUrl: 'http://localhost:8000/api/v1' } },
        { provide: NgbModal, useValue: modal }
      ]
    });
    TestBed.overrideComponent(MetadataTableDetails, { set: { providers: [{ provide: NgbModal, useValue: modal }] } });
    component = TestBed.createComponent(MetadataTableDetails).componentInstance;
    tables = TestBed.inject(MetadataTableService);
    component.preloadedTable = {
      id: 7,
      name: 'HEp-3 dormancy',
      canEdit: true,
      columns: [{ id: 2, name: 'characteristics[organism]', type: 'characteristics', value: 'homo sapiens', columnPosition: 0 }]
    } as any;
  });

  it('opens the dialog for the whole table and sends the replacement chosen', async () => {
    const data = { oldValue: 'homo sapiens', newValue: 'Homo sapiens', updatePools: true };
    const replace = spyOn(tables, 'replaceColumnValue').and.returnValue(
      of({ oldValue: data.oldValue, newValue: data.newValue, columnsChecked: 1, columnsUpdated: 1 } as any));
    const instance = opened(Promise.resolve({ action: 'replace', data }));
    component.openSearchReplace();
    await Promise.resolve();
    expect(modal.open).toHaveBeenCalledWith(SearchReplaceModal, jasmine.anything());
    expect(instance['config']).toEqual(jasmine.objectContaining({ context: 'table', tableId: 7 }));
    expect(replace).toHaveBeenCalledWith(7, data);
  });

  it('changes nothing when the dialog is closed without replacing', async () => {
    const replace = spyOn(tables, 'replaceColumnValue');
    opened(Promise.reject('cancel'));
    component.openSearchReplace();
    await Promise.resolve();
    expect(replace).not.toHaveBeenCalled();
  });
});

describe('MetadataTableDetails editing a pool value', () => {
  let component: MetadataTableDetails;
  let modal: jasmine.SpyObj<NgbModal>;
  let columns: MetadataColumnService;
  const pool = {
    id: 3,
    poolName: 'T-HEp3 reference',
    metadataColumns: [{ id: 41, name: 'comment[data file]', type: 'comment', value: '' }]
  } as any;

  beforeEach(() => {
    modal = jasmine.createSpyObj('NgbModal', ['open']);
    TestBed.configureTestingModule({
      imports: [MetadataTableDetails],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: CUPCAKE_CORE_CONFIG, useValue: { apiUrl: 'http://localhost:8000/api/v1' } }
      ]
    });
    TestBed.overrideComponent(MetadataTableDetails, { set: { providers: [{ provide: NgbModal, useValue: modal }] } });
    component = TestBed.createComponent(MetadataTableDetails).componentInstance;
    columns = TestBed.inject(MetadataColumnService);
    component.preloadedTable = {
      id: 7,
      name: 'HEp-3 dormancy',
      canEdit: true,
      columns: [{ id: 9, name: 'comment[data file]', type: 'comment', value: '', columnPosition: 0 }],
      samplePools: [pool]
    } as any;
  });

  function editPoolValue(value: string): void {
    const valueSaved = new EventEmitter<string>();
    modal.open.and.returnValue({ componentInstance: { valueSaved, onClose: () => {} }, result: Promise.resolve() } as any);
    component.editPoolColumnValue(pool, { name: 'comment[data file]' });
    valueSaved.emit(value);
  }

  it('saves the pool\'s value and shows it', () => {
    const patch = spyOn(columns, 'patchMetadataColumn').and.returnValue(of({} as any));
    editPoolValue('180615_554_AN_Tref.raw');
    expect(patch).toHaveBeenCalledWith(41, { value: '180615_554_AN_Tref.raw' });
    expect(component.table()!.samplePools![0].metadataColumns[0].value).toBe('180615_554_AN_Tref.raw');
  });

  it('keeps the old value when saving fails', () => {
    spyOn(columns, 'patchMetadataColumn').and.returnValue(throwError(() => new Error('offline')));
    editPoolValue('180615_554_AN_Tref.raw');
    expect(component.table()!.samplePools![0].metadataColumns[0].value).toBe('');
  });
});

