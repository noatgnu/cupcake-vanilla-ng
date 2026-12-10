import { Component, Input, Output, EventEmitter, OnInit, signal, computed, Signal, inject, ChangeDetectionStrategy } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { NgbActiveModal, NgbModule, NgbNavModule } from '@ng-bootstrap/ng-bootstrap';
import { Observable, of, catchError, debounceTime, distinctUntilChanged, tap, switchMap, map, merge, filter } from 'rxjs';
import { MetadataColumn, OntologySuggestion, FavouriteMetadataOption, FavouriteMetadataOptionCreateRequest, OntologyType, ColumnInputType, ColumnValidator } from '../../models';
import { FavouriteMetadataOptionService, MetadataColumnService, MetadataColumnTemplateService, OntologySearchService } from '../../services';
import { AuthService, User, LabGroupService } from '@noatgnu/cupcake-core';
import { SdrfSyntaxService, SyntaxType } from '../../services/sdrf-syntax';
import { SdrfAgeInput, SdrfCleavageInput, SdrfModificationInput, SdrfMzRangeInput, SdrfNumberWithUnitInput, SdrfSelectInput, SdrfSpikedCompoundInput } from '../';


export interface MetadataValueSuggestionGroup {
  label: string;
  values: readonly string[];
}

export interface MetadataValueEditConfig {
  columnId?: number;
  columnName: string;
  columnType: string;
  ontologyType?: string;
  enableTypeahead?: boolean;
  currentValue?: string;
  context: 'template' | 'table' | 'pool' | 'favorite_management';
  templateId?: number;
  tableId?: number;
  poolId?: number;
  customOntologyFilters?: Record<string, any>;
  enableMultiSampleEdit?: boolean;
  sampleData?: { index: number; value: string; sourceName?: string }[];
  maxSampleCount?: number;
  allowNotApplicable?: boolean;
  allowNotAvailable?: boolean;
  inputType?: ColumnInputType;
  validators?: ColumnValidator[];
  units?: string[];
  possibleDefaultValues?: (string | number)[];
  labGroupId?: number;
  labGroupName?: string;
}

/**
 * Favourites without those whose value is already offered by an earlier, more personal list.
 */
export function withoutValuesIn(favourites: FavouriteMetadataOption[], ...earlier: FavouriteMetadataOption[][]): FavouriteMetadataOption[] {
  const taken = new Set(earlier.flat().map(favourite => favourite.value));
  return favourites.filter(favourite => !taken.has(favourite.value));
}

@Component({
  selector: 'ccv-metadata-value-edit-modal',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    NgbModule,
    NgbNavModule,
    SdrfAgeInput,
    SdrfModificationInput,
    SdrfCleavageInput,
    SdrfSpikedCompoundInput,
    SdrfNumberWithUnitInput,
    SdrfSelectInput,
    SdrfMzRangeInput
  ],
  templateUrl: './metadata-value-edit-modal.html',
  styleUrl: './metadata-value-edit-modal.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MetadataValueEditModal implements OnInit {
  @Input() config!: MetadataValueEditConfig;
  readonly suggestionGroups = signal<readonly MetadataValueSuggestionGroup[]>([]);
  @Output() valueSaved = new EventEmitter<string | { value: string; sampleIndices: number[] }>();

  editForm: FormGroup;
  editFormInvalid!: Signal<boolean>;
  isLoading = signal(false);
  isLoadingSuggestions = signal(false);
  private lastSearchTerm = '';
  searchType = signal<'icontains' | 'istartswith'>('icontains');

  isLoadingFavorites = signal(false);
  userFavorites = signal<FavouriteMetadataOption[]>([]);
  loadedLabGroupFavorites = signal<FavouriteMetadataOption[]>([]);
  loadedGlobalFavorites = signal<FavouriteMetadataOption[]>([]);
  labGroupFavorites = computed(() => withoutValuesIn(this.loadedLabGroupFavorites(), this.userFavorites()));
  globalFavorites = computed(() =>
    withoutValuesIn(this.loadedGlobalFavorites(), this.userFavorites(), this.loadedLabGroupFavorites()));
  labGroupChoices = signal<{ id: number; name: string }[]>([]);
  selectedLabGroupId = signal<number | null>(null);
  selectedLabGroupName = computed(() =>
    this.labGroupChoices().find(group => group.id === this.selectedLabGroupId())?.name ?? 'the lab group');
  selectedFavorite = signal<FavouriteMetadataOption | null>(null);

  currentUser = signal<User | null>(null);
  userLabGroups = signal<number[]>([]);

  activeFavoritesTab: 'user' | 'lab_group' | 'global' = 'user';

  private sdrfSyntaxService = inject(SdrfSyntaxService);
  specialSyntaxType = signal<SyntaxType | null>(null);
  showSpecialInput = signal(false);
  specialInputValue = signal('');

  validatorInputType = signal<ColumnInputType | null>(null);
  validatorUnits = signal<string[]>([]);
  validatorOptions = signal<string[]>([]);
  validatorDescription = signal<string>('');
  validatorExamples = signal<(string | number)[]>([]);

  selectedSampleIndices = signal<Set<number>>(new Set());
  showSamplePanel = signal(false);

  constructor(
    private fb: FormBuilder,
    private activeModal: NgbActiveModal,
    private authService: AuthService,
    private favouriteMetadataOptionService: FavouriteMetadataOptionService,
    private metadataColumnService: MetadataColumnService,
    private metadataColumnTemplateService: MetadataColumnTemplateService,
    private labGroupService: LabGroupService,
    private ontologySearchService: OntologySearchService
  ) {
    this.editForm = this.fb.group({
      value: ['', [Validators.maxLength(500)]]
    });

    this.editFormInvalid = toSignal(
      this.editForm.statusChanges.pipe(map(() => this.editForm.invalid)),
      { initialValue: this.editForm.invalid }
    );
  }

  ngOnInit() {
    this.initializeValidatorInputType();

    const syntaxType = this.sdrfSyntaxService.detectSpecialSyntax(
      this.config.columnName,
      this.config.columnType
    );

    if (syntaxType) {
      this.specialSyntaxType.set(syntaxType);
      if (syntaxType !== 'pooled_sample' && syntaxType !== 'synthetic_peptide' && !this.validatorInputType()) {
        this.showSpecialInput.set(true);
        this.specialInputValue.set(this.config?.currentValue || '');
      }
    }

    if (this.config?.currentValue) {
      this.editForm.patchValue({
        value: this.config.currentValue
      });
    }

    this.currentUser.set(this.authService.getCurrentUser());

    if (this.currentUser()) {
      this.loadUserLabGroups();
    }

    this.loadFavoriteOptions();


    if (this.config?.enableMultiSampleEdit && this.config?.sampleData) {
      this.showSamplePanel.set(true);
    }

    this.editForm.get('value')?.valueChanges.subscribe((newValue) => {
      const selected = this.selectedFavorite();
      if (selected && selected.value !== newValue) {
        this.selectedFavorite.set(null);
      }
    });
  }

  private initializeValidatorInputType() {
    if (this.config?.inputType) {
      this.validatorInputType.set(this.config.inputType);
    }

    if (this.config?.units && this.config.units.length > 0) {
      this.validatorUnits.set(this.config.units);
    }

    if (this.config?.possibleDefaultValues && this.config.possibleDefaultValues.length > 0) {
      this.validatorOptions.set(this.config.possibleDefaultValues.map(v => String(v)));
    }

    if (this.config?.validators) {
      for (const validator of this.config.validators) {
        if (validator.params?.description) {
          this.validatorDescription.set(validator.params.description);
        }
        if (validator.params?.examples) {
          this.validatorExamples.set(validator.params.examples);
        }
        if (validator.type === 'number_with_unit' && validator.params?.units) {
          this.validatorUnits.set(validator.params.units);
          this.validatorInputType.set('number_with_unit');
        }
        if (validator.type === 'values' && validator.params?.values) {
          this.validatorOptions.set(validator.params.values);
          this.validatorInputType.set('select');
        }
      }
    }

    if (this.validatorInputType()) {
      this.showSpecialInput.set(true);
      this.specialInputValue.set(this.config?.currentValue || '');
    }
  }

  onValidatorInputChange(value: string) {
    this.specialInputValue.set(value);
    this.editForm.patchValue({ value });
  }

  onCancel() {
    this.activeModal.dismiss();
  }

  onClose() {
    this.isLoading.set(false);
    this.activeModal.close();
  }

  get title(): string {
    return `Edit ${this.config?.columnName || 'Metadata Value'}`;
  }

  get hasOntologyType(): boolean {
    return !!(this.config?.ontologyType && this.config.ontologyType.length > 0 && this.config.enableTypeahead);
  }

  get ontologyTypeLabel(): string {
    return this.config?.ontologyType || '';
  }

  get isFromFavoriteManagement(): boolean {
    return this.config?.context === 'favorite_management';
  }

  // Ontology autocomplete methods
  searchOntology = (text$: Observable<string>): Observable<OntologySuggestion[]> => {
    const typed$ = text$.pipe(debounceTime(200), distinctUntilChanged());
    const refreshed$ = this.ontologySearchService.vocabularyUpdates().pipe(
      filter(update =>
        update.ontology_type === this.config?.ontologyType &&
        update.search_term.toLowerCase() === this.lastSearchTerm.trim().toLowerCase()
      ),
      map(() => this.lastSearchTerm)
    );
    return merge(typed$, refreshed$).pipe(
      tap(term => {
        this.lastSearchTerm = term;
        this.isLoadingSuggestions.set(true);
      }),
      switchMap(term => {
        if (term.length < 2 || !this.hasOntologyType) {
          this.isLoadingSuggestions.set(false);
          return of([]);
        }

        if (this.config.context === 'table' && this.config.columnId) {
          return this.metadataColumnService.getOntologySuggestions({
            columnId: this.config.columnId,
            search: term,
            limit: 10,
            searchType: this.searchType()
          }).pipe(
            switchMap(response => of(response.suggestions || [])),
            catchError(() => of([])),
            tap(() => this.isLoadingSuggestions.set(false))
          );
        } else if ((this.config.context === 'template' || this.config.context === 'favorite_management') && this.config.templateId) {
          return this.metadataColumnTemplateService.getOntologySuggestions({
            templateId: this.config.templateId,
            search: term,
            limit: 10,
            searchType: this.searchType()
          }).pipe(
            map(response => response.suggestions || []),
            catchError(error => {
              return of([]);
            }),
            tap(() => this.isLoadingSuggestions.set(false))
          );
        } else if (this.config.ontologyType) {
          // Fallback: use OntologySearchService directly with custom filters
          return this.ontologySearchService.suggest({
            q: term,
            type: this.config.ontologyType,
            match: this.searchType() === 'icontains' ? 'contains' : 'startswith',
            customFilters: this.config.customOntologyFilters,
            metadataTable: this.config.tableId,
            limit: 10
          }).pipe(
            map(response => response.suggestions || []),
            catchError(error => {
              return of([]);
            }),
            tap(() => this.isLoadingSuggestions.set(false))
          );
        } else {
          this.isLoadingSuggestions.set(false);
          return of([]);
        }
      })
    );
  };

  formatSuggestion = (suggestion: OntologySuggestion): string => {
    return suggestion.displayName || suggestion.value;
  };

  inputFormatter = (suggestion: OntologySuggestion): string => {
    if (suggestion && suggestion.ontologyType === OntologyType.MS_UNIQUE_VOCABULARIES && suggestion.fullData && suggestion.fullData.name) {
      if (suggestion.fullData.accession) {
        return `NT=${suggestion.fullData.name};AC=${suggestion.fullData.accession}`;
      } else {
        return suggestion.fullData.name;
      }
    }

    // For other ontology types, use regular value
    return suggestion.displayName || suggestion.value || String(suggestion);
  };

  onSuggestionSelected = (event: any): void => {
    if (event.item) {
      const suggestion = event.item;
      let displayValue: string;

      // Extract the proper display value based on suggestion type
      if (suggestion.fullData && suggestion.fullData.name) {
        // For ontology suggestions with fullData, format according to SDRF syntax
        if (suggestion.fullData.accession) {
          // Use SDRF syntax: NT={name};AC={accession}
          displayValue = `NT=${suggestion.fullData.name};AC=${suggestion.fullData.accession}`;
        } else {
          // Only name available, use just the name
          displayValue = suggestion.fullData.name;
        }
      } else if (suggestion.displayName) {
        // For standard ontology suggestions, use displayName
        displayValue = suggestion.displayName;
      } else if (suggestion.value) {
        // Fallback to basic value
        displayValue = suggestion.value;
      } else {
        // Last resort
        displayValue = String(suggestion);
      }

      this.editForm.get('value')?.setValue(displayValue);
      this.editForm.get('value')?.markAsTouched();
    }
  };

  onSearchTypeChange(type: 'icontains' | 'istartswith'): void {
    this.searchType.set(type);
  }

  clearValue(): void {
    this.editForm.get('value')?.setValue('');
    this.editForm.get('value')?.markAsTouched();
    this.selectedFavorite.set(null);
  }

  setValue(value: string): void {
    this.editForm.get('value')?.setValue(value);
    this.editForm.get('value')?.markAsTouched();
    this.selectedFavorite.set(null);
  }

  // Favorite options methods
  loadFavoriteOptions(): void {
    if (!this.config?.columnName || !this.config?.columnType) return;

    this.isLoadingFavorites.set(true);

    // Build base query parameters for column name
    const baseQueryParams = {
      name: this.config.columnName,
      limit: 10
    };

    // Load user favorites
    const currentUser = this.currentUser();
    if (currentUser?.id) {
      this.favouriteMetadataOptionService.getFavouriteMetadataOptions({
        ...baseQueryParams,
        userId: currentUser.id
      }).subscribe({
        next: (response) => {
          this.userFavorites.set(response.results);
        },
        error: () => this.userFavorites.set([])
      });
    }

    // Load global favorites
    this.favouriteMetadataOptionService.getFavouriteMetadataOptions({
      ...baseQueryParams,
      isGlobal: true
    }).subscribe({
      next: (response) => {
        this.loadedGlobalFavorites.set(response.results);
        this.isLoadingFavorites.set(false);
        // Set initial active tab based on available favorites
        this.setInitialActiveFavoritesTab();
      },
      error: () => {
        this.loadedGlobalFavorites.set([]);
        this.isLoadingFavorites.set(false);
        // Set initial active tab based on available favorites
        this.setInitialActiveFavoritesTab();
      }
    });
  }

  applySuggestedValue(value: string): void {
    const field = this.editForm.get('value');
    field?.setValue(value);
    field?.markAsTouched();
    this.selectedFavorite.set(null);
    if (this.showSpecialInput() && this.specialSyntaxType()) {
      this.specialInputValue.set(value);
    }
  }

  selectFavorite(favorite: FavouriteMetadataOption): void {
    this.applySuggestedValue(favorite.value || '');
    this.selectedFavorite.set(favorite);

    if (favorite.columnTemplate && favorite.columnTemplate !== this.config.templateId) {
      this.config.templateId = favorite.columnTemplate;
    }
  }

  onFavoriteSelected(event: Event, favoritesList: FavouriteMetadataOption[]): void {
    const selectElement = event.target as HTMLSelectElement;
    const favoriteId = selectElement.value;

    if (!favoriteId) {
      return; // No selection made
    }

    const selectedFavorite = favoritesList.find(fav => fav.id?.toString() === favoriteId);
    if (selectedFavorite) {
      this.selectFavorite(selectedFavorite);
    }
  }

  setActiveFavoritesTab(tab: 'user' | 'lab_group' | 'global'): void {
    this.activeFavoritesTab = tab;
  }

  setInitialActiveFavoritesTab(): void {
    // Set the first available tab as active
    if (this.userFavorites().length > 0) {
      this.activeFavoritesTab = 'user';
    } else if (this.labGroupFavorites().length > 0) {
      this.activeFavoritesTab = 'lab_group';
    } else if (this.globalFavorites().length > 0) {
      this.activeFavoritesTab = 'global';
    }
  }

  addToFavorites(scope: 'user' | 'lab_group' | 'global' = 'user'): void {
    const value = this.editForm.get('value')?.value;
    if (!value || !this.config?.columnName || !this.config?.columnType) return;

    const newFavorite: FavouriteMetadataOptionCreateRequest = {
      name: this.config.columnName,
      type: this.config.columnType,
      columnTemplate: this.config.templateId || undefined,
      value: value,
      displayValue: value,
      isGlobal: scope === 'global',
      user: scope === 'user' ? this.currentUser()?.id : undefined,
      labGroup: scope === 'lab_group' ? this.selectedLabGroupId() ?? undefined : undefined
    };

    this.favouriteMetadataOptionService.createFavouriteMetadataOption(newFavorite).subscribe({
      next: (created) => {
        // Add to appropriate list
        if (scope === 'user') {
          this.userFavorites.set([...this.userFavorites(), created]);
        } else if (scope === 'lab_group') {
          this.loadedLabGroupFavorites.set([...this.loadedLabGroupFavorites(), created]);
        } else {
          this.loadedGlobalFavorites.set([...this.loadedGlobalFavorites(), created]);
        }
      },
      error: () => {}
    });
  }

  get hasFavorites(): boolean {
    return this.userFavorites().length > 0 ||
           this.labGroupChoices().length > 0 ||
           this.globalFavorites().length > 0;
  }

  getFavoriteDisplayValue(favorite: FavouriteMetadataOption): string {
    return favorite.displayValue || favorite.value || '';
  }

  getFavoriteTooltip(favorite: FavouriteMetadataOption): string {
    const displayValue = favorite.displayValue || favorite.value || '';
    const actualValue = favorite.value || '';

    if (favorite.displayValue && favorite.displayValue !== actualValue) {
      return `${displayValue}\n\nActual value: ${actualValue}`;
    }

    return displayValue;
  }

  hasCustomDisplayValue(favorite: FavouriteMetadataOption): boolean {
    return !!(favorite.displayValue &&
              favorite.displayValue !== favorite.value &&
              favorite.displayValue.trim() !== '');
  }

  getSelectedFavoriteInfo(): string {
    const selected = this.selectedFavorite();
    const currentValue = this.editForm.get('value')?.value;

    if (!selected || !currentValue || selected.value !== currentValue) {
      return '';
    }

    if (this.hasCustomDisplayValue(selected)) {
      return `Selected from favorite: "${selected.displayValue}"`;
    }

    return '';
  }

  /**
   * Load the user's lab groups and offer them with the context group, which is chosen first when there is one.
   */
  loadUserLabGroups(): void {
    const context = this.config?.labGroupId
      ? [{ id: this.config.labGroupId, name: this.config.labGroupName || 'This lab group' }]
      : [];
    this.labGroupService.getMyLabGroups({ limit: 10 }).subscribe({
      next: (response) => {
        const mine = response.results.map(group => ({ id: group.id!, name: group.name }));
        this.userLabGroups.set(mine.map(group => group.id));
        this.labGroupChoices.set([...context, ...mine.filter(group => group.id !== this.config?.labGroupId)]);
        this.selectLabGroup(context[0]?.id ?? mine[0]?.id ?? null);
      },
      error: () => {
        this.userLabGroups.set([]);
        this.labGroupChoices.set(context);
        this.selectLabGroup(context[0]?.id ?? null);
      }
    });
  }

  /**
   * Show the favourites of a lab group.
   */
  selectLabGroup(id: number | null): void {
    this.selectedLabGroupId.set(id);
    if (id === null || !this.config?.columnName) {
      this.loadedLabGroupFavorites.set([]);
      return;
    }
    this.favouriteMetadataOptionService.getFavouriteMetadataOptions({ name: this.config.columnName, labGroupId: id, limit: 10 })
      .subscribe({
        next: (response) => this.loadedLabGroupFavorites.set(response.results),
        error: () => this.loadedLabGroupFavorites.set([])
      });
  }

  // SDRF Special Syntax Methods
  onSpecialInputChange(value: string): void {
    this.specialInputValue.set(value);
    this.editForm.patchValue({ value });
  }

  toggleSpecialInput(): void {
    this.showSpecialInput.set(!this.showSpecialInput());

    if (!this.showSpecialInput()) {
      // Switching to normal input, sync the current value
      this.editForm.patchValue({ value: this.specialInputValue() });
    }
  }

  getSpecialInputTitle(): string {
    const syntaxType = this.specialSyntaxType();
    switch (syntaxType) {
      case 'age': return 'Age Format Editor';
      case 'modification': return 'Modification Parameters Editor';
      case 'cleavage': return 'Cleavage Agent Editor';
      case 'spiked_compound': return 'Spiked Compound Editor';
      case 'mz_range': return 'Scan Range Editor';
      default: return 'Special Format Editor';
    }
  }

  // Multi-sample editing methods
  get hasMultiSampleEdit(): boolean {
    return !!(this.config?.enableMultiSampleEdit && this.config?.sampleData && this.config.sampleData.length > 0);
  }

  get sampleData(): { index: number; value: string; sourceName?: string }[] {
    return this.config?.sampleData || [];
  }

  toggleSampleSelection(sampleIndex: number): void {
    const current = new Set(this.selectedSampleIndices());
    if (current.has(sampleIndex)) {
      current.delete(sampleIndex);
    } else {
      current.add(sampleIndex);
    }
    this.selectedSampleIndices.set(current);
  }

  selectAllSamples(): void {
    const allIndices = new Set(this.sampleData.map(s => s.index));
    this.selectedSampleIndices.set(allIndices);
  }

  clearSampleSelection(): void {
    this.selectedSampleIndices.set(new Set());
  }

  get selectedSampleCount(): number {
    return this.selectedSampleIndices().size;
  }

  get totalSampleCount(): number {
    return this.sampleData.length;
  }

  isSampleSelected(sampleIndex: number): boolean {
    return this.selectedSampleIndices().has(sampleIndex);
  }

  // Override the onSubmit method to handle multi-sample editing
  onSubmit(): void {
    if (this.editForm.valid) {
      this.isLoading.set(true);
      const rawValue = this.editForm.get('value')?.value || '';

      // If the form contains an object (ontology suggestion), format it properly
      let value: string;
      if (typeof rawValue === 'object' && rawValue !== null) {
        // For MS Unique Vocabularies, use SDRF formatting
        if (rawValue.ontologyType === OntologyType.MS_UNIQUE_VOCABULARIES && rawValue.fullData && rawValue.fullData.name) {
          if (rawValue.fullData.accession) {
            value = `NT=${rawValue.fullData.name};AC=${rawValue.fullData.accession}`;
          } else {
            value = rawValue.fullData.name;
          }
        } else {
          // For other ontology types, use the regular value
          value = rawValue.displayName || rawValue.value || String(rawValue);
        }
      } else {
        value = String(rawValue);
      }


      // If multi-sample editing is enabled and samples are selected, include the sample indices
      if (this.hasMultiSampleEdit && this.selectedSampleCount > 0) {
        const selectedIndices = Array.from(this.selectedSampleIndices());
        this.valueSaved.emit({ value, sampleIndices: selectedIndices });
      } else {
        this.valueSaved.emit(value);
      }
    }
  }
}
