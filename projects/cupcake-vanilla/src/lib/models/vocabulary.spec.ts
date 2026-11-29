import { OntologyTypeConfig } from './ontology-config';
import { filterTermType, findOntologyChoice, vocabularyChoices } from './vocabulary';

describe('ontology choices for templates', () => {
  const choices: OntologyTypeConfig[] = vocabularyChoices([
    { key: 'mondo', label: 'MONDO Disease', filterPresets: [] },
    {
      key: 'ms_unique_vocabularies',
      label: 'MS Unique Vocabularies',
      filterPresets: [
        { label: 'Sample Attribute (MS)', filters: { termType: 'sample attribute' } },
        { label: 'Developmental Stage (MS)', filters: { termType: 'developmental stage' } }
      ]
    }
  ] as any);

  it('reads a term type in either key style, scoped by the vocabulary or not', () => {
    expect(filterTermType({ ms_unique_vocabularies: { term_type: 'sex' } }, 'ms_unique_vocabularies')).toBe('sex');
    expect(filterTermType({ msUniqueVocabularies: { termType: 'sex' } }, 'ms_unique_vocabularies')).toBe('sex');
    expect(filterTermType({ termType: 'sex' }, 'ms_unique_vocabularies')).toBe('sex');
    expect(filterTermType({}, 'ms_unique_vocabularies')).toBeUndefined();
  });

  it('finds the preset of a template whose filters came back from the API in camelCase', () => {
    const index = findOntologyChoice(choices, 'ms_unique_vocabularies', { msUniqueVocabularies: { termType: 'developmental stage' } });
    expect(choices[index].label).toBe('Developmental Stage (MS)');
  });

  it('finds a vocabulary without presets, and nothing for an unknown term type', () => {
    expect(choices[findOntologyChoice(choices, 'mondo', {})].label).toBe('MONDO Disease');
    expect(findOntologyChoice(choices, 'ms_unique_vocabularies', { termType: 'unknown' })).toBe(-1);
    expect(findOntologyChoice(choices, undefined, undefined)).toBe(-1);
  });
});
