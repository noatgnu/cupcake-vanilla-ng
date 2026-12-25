import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { CUPCAKE_CORE_CONFIG } from '@noatgnu/cupcake-core';
import { ProtocolService } from './protocol';
import { ProtocolReagentService } from './protocol-reagent';
import { ProtocolRatingService } from './protocol-rating';
import { StepReagentService } from './step-reagent';
import { StepAnnotationService } from './step-annotation';
import { StepVariationService } from './step-variation';
import { TimeKeeperService } from './timekeeper';
import { SessionAnnotationService } from './session-annotation';
import { TranscriptionTermService } from './transcription-term';
import { SessionService } from './session';
import { ProtocolStepService } from './protocol-step';
import { ProtocolSectionService } from './protocol-section';
import { SessionAnnotationFolderService } from './session-annotation-folder';

const API = 'http://localhost:8000/api/v1';

describe('Requests sent to the CUPCAKE Red Velvet backend', () => {
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: CUPCAKE_CORE_CONFIG, useValue: { apiUrl: API } }
      ]
    });
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  function expectRequest(method: string, url: string, body: unknown, response: object = {}) {
    const req = httpMock.expectOne(r => r.urlWithParams === `${API}${url}`);
    expect(req.request.method).toBe(method);
    expect(req.request.body).toEqual(body);
    req.flush(response);
  }

  it('adds reagents to a protocol and reads back the created reagents', () => {
    TestBed.inject(ProtocolReagentService)
      .bulkAddReagents({ protocolId: 2, reagents: [{ reagentId: 5, quantity: 1.5 }] })
      .subscribe(result => expect(result.reagents.length).toBe(1));
    expectRequest('POST', '/protocol-reagents/bulk_add_reagents/',
      { protocol_id: 2, reagents: [{ reagent_id: 5, quantity: 1.5 }] },
      { message: 'ok', reagents: [{ id: 1 }] });
  });

  it('reads the protocol export link', () => {
    TestBed.inject(ProtocolService).getExportUrl(2, 7)
      .subscribe(result => expect(result.downloadUrl).toBe('http://host/x'));
    expectRequest('GET', '/protocols/2/get_export_url/?session=7', null, { download_url: 'http://host/x' });
  });

  it('lists ratings of a protocol from the ratings route', () => {
    TestBed.inject(ProtocolRatingService).getRatingsByProtocol(2).subscribe();
    expectRequest('GET', '/ratings/?protocol=2', null, { count: 0, results: [] });
  });

  it('filters ratings by complexity', () => {
    TestBed.inject(ProtocolRatingService).getRatingsByComplexity(4).subscribe();
    expectRequest('GET', '/ratings/?complexity_rating=4', null, { count: 0, results: [] });
  });

  it('sends the scaling factor of a step reagent', () => {
    TestBed.inject(StepReagentService).updateScaling(3, { scalableFactor: 2 }).subscribe();
    expectRequest('POST', '/step-reagents/3/update_scaling/', { scalable_factor: 2 }, { message: 'ok', reagent: { id: 3 } });
  });

  it('reads the annotation id after queueing a transcription', () => {
    TestBed.inject(StepAnnotationService).retriggerTranscription(4)
      .subscribe(result => expect(result.annotationId).toBe(9));
    expectRequest('POST', '/step-annotations/4/retrigger_transcription/', {}, { message: 'ok', annotation_id: 9 });
  });

  it('filters step variations by duration', () => {
    TestBed.inject(StepVariationService).getVariationsByDuration({ minDuration: 10, maxDuration: 60 }).subscribe();
    expectRequest('GET', '/step-variations/by_duration/?min_duration=10&max_duration=60', null, { count: 0, results: [] });
  });

  it('reads the remaining seconds when a timer stops', () => {
    TestBed.inject(TimeKeeperService).stopTimer(5)
      .subscribe(result => expect(result.currentDuration).toBe(30));
    expectRequest('POST', '/time-keepers/5/stop_timer/', {}, { message: 'ok', current_duration: 30, time_keeper: { id: 5 } });
  });

  it('removes a metadata column of a session annotation by column id', () => {
    TestBed.inject(SessionAnnotationService).removeMetadataColumn(6, 8).subscribe();
    expectRequest('DELETE', '/session-annotations/6/remove_metadata_column/8/', null);
  });

  it('lists the dictation terms of one protocol', () => {
    TestBed.inject(TranscriptionTermService).getProtocolTerms(4).subscribe(page => {
      expect(page.results[0].spokenForm).toBe('rab ten');
      expect(page.results[0].canEdit).toBeTrue();
    });
    expectRequest('GET', '/transcription-terms/?scope=protocol&protocol=4', null, {
      count: 1,
      results: [{ id: 1, text: 'Rab10', spoken_form: 'rab ten', scope: 'protocol', project: null, protocol: 4, can_edit: true }]
    });
  });

  it('creates a project dictation term with its spoken form', () => {
    TestBed.inject(TranscriptionTermService)
      .createTranscriptionTerm({ text: 'HEp-3', spokenForm: 'hep three', scope: 'project', project: 7 })
      .subscribe();
    expectRequest('POST', '/transcription-terms/',
      { text: 'HEp-3', spoken_form: 'hep three', scope: 'project', project: 7 }, { id: 2 });
  });

  it('renames a dictation term without moving its scope', () => {
    TestBed.inject(TranscriptionTermService).updateTranscriptionTerm(2, { text: 'HEp3' }).subscribe();
    expectRequest('PATCH', '/transcription-terms/2/', { text: 'HEp3' }, { id: 2 });
  });

  it('deletes a dictation term', () => {
    TestBed.inject(TranscriptionTermService).deleteTranscriptionTerm(2).subscribe();
    expectRequest('DELETE', '/transcription-terms/2/', null);
  });

  it('asks the server to transcribe a session recording again', () => {
    TestBed.inject(SessionAnnotationService).retriggerTranscription(9)
      .subscribe(result => expect(result.annotationId).toBe(31));
    expectRequest('POST', '/session-annotations/9/retrigger_transcription/', {}, { message: 'queued', annotation_id: 31 });
  });

  it('updates one metadata value of a session annotation', () => {
    TestBed.inject(SessionAnnotationService).updateColumnValue(9, 3, 'HeLa').subscribe();
    expectRequest('PATCH', '/session-annotations/9/update_column_value/3/', { value: 'HeLa' }, { message: 'ok' });
  });

  it('adds a protocol to a session by protocol id', () => {
    TestBed.inject(SessionService).addProtocol(48, 43).subscribe();
    expectRequest('POST', '/sessions/48/add_protocol/', { protocol_id: 43 }, { message: 'ok' });
  });

  it('rates a protocol through the rating action', () => {
    TestBed.inject(ProtocolRatingService).rateProtocol(43, 3, 7)
      .subscribe(result => expect(result.rating.id).toBe(1));
    expectRequest('POST', '/ratings/rate_protocol/',
      { protocol_id: 43, complexity_rating: 3, duration_rating: 7 }, { message: 'ok', rating: { id: 1 } });
  });

  it('reads the timer summary of a session', () => {
    TestBed.inject(TimeKeeperService).getSessionSummary(48)
      .subscribe(result => expect(result.totalDurationSeconds).toBe(5400));
    expectRequest('GET', '/time-keepers/session_summary/?session_id=48', null,
      { session_id: '48', total_timers: 2, total_duration_seconds: 5400, total_duration_formatted: '1:30:00' });
  });

  it('moves a step to a new position', () => {
    TestBed.inject(ProtocolStepService).moveStepToOrder(12, 2).subscribe();
    expectRequest('POST', '/steps/12/move_to_order/', { order: 2 }, { message: 'ok', step: { id: 12 } });
  });

  it('returns no step when a section is empty', () => {
    let first: unknown = 'unset';
    TestBed.inject(ProtocolSectionService).getFirstStep(5).subscribe(step => first = step);
    expectRequest('GET', '/sections/5/first_step/', null, { message: 'No steps in this section' });
    expect(first).toBeNull();
  });

  it('scales every reagent of a step', () => {
    TestBed.inject(StepReagentService).bulkScaleReagents(12, 2.5).subscribe();
    expectRequest('POST', '/step-reagents/bulk_scale_reagents/', { step_id: 12, scale_factor: 2.5 }, { message: 'ok' });
  });

  it('attaches an annotation folder to a session', () => {
    TestBed.inject(SessionAnnotationFolderService).attachFolderToSession(48, 6).subscribe();
    expectRequest('POST', '/session-annotation-folders/', { session: 48, folder: 6 }, { id: 1 });
  });

  it('reads the reagents of every step of a protocol in one request', () => {
    TestBed.inject(StepReagentService).getReagentsByProtocol(43).subscribe(page => expect(page.count).toBe(0));
    expectRequest('GET', '/step-reagents/?protocol=43&limit=500&offset=0', null, { count: 0, results: [] });
  });
});
