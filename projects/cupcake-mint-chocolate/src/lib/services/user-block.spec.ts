import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CUPCAKE_CORE_CONFIG } from '@noatgnu/cupcake-core';

import { UserBlockService } from './user-block';

describe('UserBlockService', () => {
  let service: UserBlockService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        { provide: CUPCAKE_CORE_CONFIG, useValue: { apiUrl: '/api' } }
      ]
    });
    service = TestBed.inject(UserBlockService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lists your blocks', () => {
    service.getBlocks({ limit: 10 }).subscribe(page => expect(page.results[0].blockedUsername).toBe('ada'));
    const request = http.expectOne(r => r.url === '/api/blocks/');
    expect(request.request.params.get('limit')).toBe('10');
    request.flush({ count: 1, results: [{ id: 1, blocked: 4, blocked_username: 'ada', created_at: '2026-11-28' }] });
  });

  it('blocks a user by id', () => {
    service.block(4).subscribe();
    const request = http.expectOne('/api/blocks/');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ blocked: 4 });
    request.flush({ id: 1, blocked: 4, blocked_username: 'ada', created_at: '2026-11-28' });
  });

  it('unblocks by removing the block', () => {
    service.unblock(1).subscribe();
    const request = http.expectOne('/api/blocks/1/');
    expect(request.request.method).toBe('DELETE');
    request.flush(null);
  });
});
