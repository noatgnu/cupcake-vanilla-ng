import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { BackupReplayService } from './backup-replay';
import { CUPCAKE_CORE_CONFIG } from './auth';

describe('BackupReplayService', () => {
  let service: BackupReplayService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        BackupReplayService,
        { provide: CUPCAKE_CORE_CONFIG, useValue: { apiUrl: 'https://api.test.com', siteName: 'Test Site' } }
      ]
    });
    service = TestBed.inject(BackupReplayService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('lists requests filtered by status and converts fields to camel case', (done) => {
    service.listRequests({ status: 'pending' }).subscribe(page => {
      expect(page.results[0].requesterUsername).toBe('jane.doe');
      expect(page.results[0].operationSummary).toEqual({ createSession: 1 });
      done();
    });

    const req = httpMock.expectOne(r => r.url === 'https://api.test.com/backup-replay-requests/');
    expect(req.request.params.get('status')).toBe('pending');
    req.flush({
      count: 1, next: null, previous: null,
      results: [{ id: 3, requester_username: 'jane.doe', operation_summary: { createSession: 1 }, status: 'pending' }]
    });
  });

  it('approves and denies with a note', () => {
    service.approve(3, 'Checked').subscribe();
    service.deny(4).subscribe();

    const approve = httpMock.expectOne('https://api.test.com/backup-replay-requests/3/approve/');
    expect(approve.request.method).toBe('POST');
    expect(approve.request.body).toEqual({ note: 'Checked' });
    approve.flush({ id: 3, status: 'approved' });
    const deny = httpMock.expectOne('https://api.test.com/backup-replay-requests/4/deny/');
    expect(deny.request.body).toEqual({ note: '' });
    deny.flush({ id: 4, status: 'denied' });
  });

  it('looks up deleted resources and unwraps the results', (done) => {
    service.lookupDeletedResources([{ type: 'stored_reagent', id: 9 }]).subscribe(rows => {
      expect(rows).toEqual([{ type: 'stored_reagent', id: 9, deletedAt: '2026-12-15T10:00:00Z', deletedBy: 'jane.doe' }]);
      done();
    });

    const req = httpMock.expectOne('https://api.test.com/deleted-resources/lookup/');
    expect(req.request.body).toEqual({ items: [{ type: 'stored_reagent', id: 9 }] });
    req.flush({ results: [{ type: 'stored_reagent', id: 9, deleted_at: '2026-12-15T10:00:00Z', deleted_by: 'jane.doe' }] });
  });

  it('checks resource availability and converts fields to camel case', (done) => {
    service.checkResourceAvailability([{ type: 'session', id: 4 }, { type: 'session', id: 5 }]).subscribe(rows => {
      expect(rows).toEqual([
        { type: 'session', id: 4, status: 'available', canChange: true, deletedAt: null, deletedBy: null, ownerId: 3 },
        { type: 'session', id: 5, status: 'deleted', canChange: false, deletedAt: '2026-12-15T10:00:00Z', deletedBy: 'jane.doe', ownerId: 3 }
      ]);
      done();
    });

    const req = httpMock.expectOne('https://api.test.com/resource-availability/');
    expect(req.request.body).toEqual({ items: [{ type: 'session', id: 4 }, { type: 'session', id: 5 }] });
    req.flush({
      results: [
        { type: 'session', id: 4, status: 'available', can_change: true, deleted_at: null, deleted_by: null, owner_id: 3 },
        { type: 'session', id: 5, status: 'deleted', can_change: false, deleted_at: '2026-12-15T10:00:00Z', deleted_by: 'jane.doe', owner_id: 3 }
      ]
    });
  });
});
