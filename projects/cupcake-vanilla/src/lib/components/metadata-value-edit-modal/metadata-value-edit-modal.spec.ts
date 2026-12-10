import { signal, WritableSignal, EnvironmentInjector, runInInjectionContext } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormBuilder } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap';
import { AuthService, LabGroupService } from '@noatgnu/cupcake-core';
import { Subject, of } from 'rxjs';
import { MetadataValueEditModal, MetadataValueEditConfig, withoutValuesIn } from './metadata-value-edit-modal';
import { ExternalVocabularyUpdatedMessage, FavouriteMetadataOption, OntologySuggestion } from '../../models';
import {
  FavouriteMetadataOptionService,
  MetadataColumnService,
  MetadataColumnTemplateService,
  OntologySearchService
} from '../../services';

describe('MetadataValueEditModal', () => {
  let currentValue: WritableSignal<string>;
  let isLoading: WritableSignal<boolean>;

  beforeEach(() => {
    currentValue = signal('');
    isLoading = signal(false);
  });

  it('should initialize with empty value', () => {
    expect(currentValue()).toBe('');
  });

  it('should update value', () => {
    currentValue.set('new value');
    expect(currentValue()).toBe('new value');
  });

  it('should track loading state', () => {
    expect(isLoading()).toBe(false);
    isLoading.set(true);
    expect(isLoading()).toBe(true);
  });
});

describe('MetadataValueEditModal external vocabulary refresh', () => {
  const ripa = { id: '968629', value: 'RIPA Buffer', displayName: 'RIPA Buffer', ontologyType: 'protocols_io_reagent' } as OntologySuggestion;
  const ripaTen = { id: '347401', value: 'RIPA Buffer (10X)', displayName: 'RIPA Buffer (10X)', ontologyType: 'protocols_io_reagent' } as OntologySuggestion;

  let updates: Subject<ExternalVocabularyUpdatedMessage>;
  let columnService: jasmine.SpyObj<MetadataColumnService>;
  let modal: MetadataValueEditModal;

  function update(searchTerm: string, ontologyType = 'protocols_io_reagent'): ExternalVocabularyUpdatedMessage {
    return { type: 'external_vocabulary.updated', ontology_type: ontologyType, search_term: searchTerm, stored: 1 };
  }

  afterEach(() => {
    jasmine.clock().uninstall();
  });

  beforeEach(() => {
    jasmine.clock().install();
    jasmine.clock().mockDate();
    updates = new Subject<ExternalVocabularyUpdatedMessage>();
    columnService = jasmine.createSpyObj('MetadataColumnService', ['getOntologySuggestions']);
    const ontologySearch = jasmine.createSpyObj('OntologySearchService', ['suggest', 'vocabularyUpdates']);
    ontologySearch.vocabularyUpdates.and.returnValue(updates.asObservable());

    modal = runInInjectionContext(TestBed.inject(EnvironmentInjector), () => new MetadataValueEditModal(
      new FormBuilder(),
      {} as NgbActiveModal,
      {} as AuthService,
      {} as FavouriteMetadataOptionService,
      columnService,
      {} as MetadataColumnTemplateService,
      {} as LabGroupService,
      ontologySearch as OntologySearchService
    ));
    modal.config = {
      columnId: 5,
      columnName: 'reagent',
      columnType: 'characteristics',
      ontologyType: 'protocols_io_reagent',
      enableTypeahead: true,
      context: 'table'
    } as MetadataValueEditConfig;
  });

  it('should search again when platform results arrive for the current term', () => {
    columnService.getOntologySuggestions.and.returnValues(
      of({ suggestions: [ripa], remotePending: true } as any),
      of({ suggestions: [ripa, ripaTen], remotePending: false } as any)
    );
    const text = new Subject<string>();
    const emitted: OntologySuggestion[][] = [];
    const subscription = modal.searchOntology(text).subscribe(results => emitted.push(results));

    text.next('ripa');
    jasmine.clock().tick(201);
    updates.next(update('RIPA'));

    expect(columnService.getOntologySuggestions).toHaveBeenCalledTimes(2);
    expect(columnService.getOntologySuggestions.calls.mostRecent().args[0].search).toBe('ripa');
    expect(emitted.map(results => results.length)).toEqual([1, 2]);
    subscription.unsubscribe();
  });

  it('should ignore updates for another term or vocabulary', () => {
    columnService.getOntologySuggestions.and.returnValue(of({ suggestions: [ripa], remotePending: true } as any));
    const text = new Subject<string>();
    const subscription = modal.searchOntology(text).subscribe();

    text.next('ripa');
    jasmine.clock().tick(201);
    updates.next(update('trypsin'));
    updates.next(update('ripa', 'protocols_io_unit'));

    expect(columnService.getOntologySuggestions).toHaveBeenCalledTimes(1);
    subscription.unsubscribe();
  });
});

describe('MetadataValueEditModal lab group favourites', () => {
  const favourite = (id: number, displayValue: string, value: string) =>
    ({ id, name: 'organism', type: 'characteristics', value, displayValue } as FavouriteMetadataOption);

  let favourites: jasmine.SpyObj<FavouriteMetadataOptionService>;
  let labGroups: jasmine.SpyObj<LabGroupService>;
  let modal: MetadataValueEditModal;

  beforeEach(() => {
    favourites = jasmine.createSpyObj('FavouriteMetadataOptionService', ['getFavouriteMetadataOptions']);
    favourites.getFavouriteMetadataOptions.and.callFake((params: any) => of({
      count: 1, next: null, previous: null,
      results: [favourite(params.labGroupId, `group ${params.labGroupId}`, `value ${params.labGroupId}`)]
    } as any));
    labGroups = jasmine.createSpyObj('LabGroupService', ['getMyLabGroups']);
    labGroups.getMyLabGroups.and.returnValue(of({ count: 2, next: null, previous: null,
      results: [{ id: 1, name: 'Imaging core' }, { id: 7, name: 'Proteomics core' }] } as any));
    const ontologySearch = jasmine.createSpyObj('OntologySearchService', ['vocabularyUpdates']);
    ontologySearch.vocabularyUpdates.and.returnValue(new Subject().asObservable());
    modal = runInInjectionContext(TestBed.inject(EnvironmentInjector), () => new MetadataValueEditModal(
      new FormBuilder(),
      {} as NgbActiveModal,
      {} as AuthService,
      favourites,
      {} as MetadataColumnService,
      {} as MetadataColumnTemplateService,
      labGroups,
      ontologySearch as OntologySearchService
    ));
  });

  it('prefills a suggestion without marking it as a favourite or saving', () => {
    const save = spyOn(modal.valueSaved, 'emit');
    modal.applySuggestedValue('Homo sapiens');
    expect(modal.editForm.get('value')?.value).toBe('Homo sapiens');
    expect(modal.selectedFavorite()).toBeNull();
    expect(save).not.toHaveBeenCalled();
  });

  it('should show the context lab group first and select it', () => {
    modal.config = { columnName: 'organism', columnType: 'characteristics', context: 'table',
      labGroupId: 7, labGroupName: 'Proteomics core' } as MetadataValueEditConfig;
    modal.loadUserLabGroups();
    expect(modal.labGroupChoices().map(group => group.id)).toEqual([7, 1]);
    expect(modal.selectedLabGroupId()).toBe(7);
    expect(modal.labGroupFavorites().map(item => item.displayValue)).toEqual(['group 7']);
  });

  it('should offer a processing lab group the user is not part of', () => {
    modal.config = { columnName: 'organism', columnType: 'characteristics', context: 'table',
      labGroupId: 42, labGroupName: 'Mass spectrometry facility' } as MetadataValueEditConfig;
    modal.loadUserLabGroups();
    expect(modal.labGroupChoices().map(group => group.name)).toEqual(['Mass spectrometry facility', 'Imaging core', 'Proteomics core']);
    expect(modal.selectedLabGroupId()).toBe(42);
  });

  it('should default to the first of the user\'s groups without a context and switch on selection', () => {
    modal.config = { columnName: 'organism', columnType: 'characteristics', context: 'table' } as MetadataValueEditConfig;
    modal.loadUserLabGroups();
    expect(modal.selectedLabGroupId()).toBe(1);
    modal.selectLabGroup(7);
    expect(modal.selectedLabGroupName()).toBe('Proteomics core');
    expect(modal.labGroupFavorites().map(item => item.displayValue)).toEqual(['group 7']);
  });

  it('should show a value once, at its most personal level', () => {
    modal.userFavorites.set([favourite(1, 'human', 'homo sapiens')]);
    modal.loadedLabGroupFavorites.set([favourite(2, 'Human', 'homo sapiens'), favourite(3, 'mouse', 'mus musculus')]);
    modal.loadedGlobalFavorites.set([favourite(4, 'mouse', 'mus musculus'), favourite(5, 'rat', 'rattus norvegicus')]);
    expect(modal.labGroupFavorites().map(item => item.id)).toEqual([3]);
    expect(modal.globalFavorites().map(item => item.id)).toEqual([5]);
  });

  it('should drop values already offered by earlier lists', () => {
    expect(withoutValuesIn([favourite(1, 'a', 'x'), favourite(2, 'b', 'y')], [favourite(3, 'c', 'x')]).map(item => item.id))
      .toEqual([2]);
  });
});
