import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CUPCAKE_CORE_CONFIG } from '@noatgnu/cupcake-core';

import { ThreadParticipantService } from './thread-participant';

describe('ThreadParticipantService', () => {
  let service: ThreadParticipantService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        { provide: CUPCAKE_CORE_CONFIG, useValue: { apiUrl: '/api' } }
      ]
    });
    service = TestBed.inject(ThreadParticipantService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('lists the moderators of a thread from the participants route', () => {
    service.getModeratorsForThread('abc').subscribe(page => expect(page.results[0].isModerator).toBeTrue());
    const req = httpMock.expectOne('/api/participants/?thread=abc&is_moderator=true');
    expect(req.request.method).toBe('GET');
    req.flush({ count: 1, results: [{ id: 1, is_moderator: true }] });
  });

  it('marks a thread as read', () => {
    service.markRead(1).subscribe(result => expect(result.lastReadAt).toBe('2026-12-25T10:00:00Z'));
    const req = httpMock.expectOne('/api/participants/1/mark_read/');
    expect(req.request.method).toBe('POST');
    req.flush({ message: 'ok', last_read_at: '2026-12-25T10:00:00Z' });
  });

  it('turns notifications off for one participant', () => {
    service.updateNotificationSettings(1, false).subscribe();
    const req = httpMock.expectOne('/api/participants/1/update_settings/');
    expect(req.request.body).toEqual({ notifications_enabled: false });
    req.flush({ id: 1 });
  });
});
