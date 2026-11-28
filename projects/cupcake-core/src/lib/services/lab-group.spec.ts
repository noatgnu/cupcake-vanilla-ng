import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { LabGroupService } from './lab-group';
import { CUPCAKE_CORE_CONFIG } from './auth';

describe('LabGroupService', () => {
  let service: LabGroupService;
  let httpMock: HttpTestingController;
  const mockConfig = {
    apiUrl: 'https://api.test.com',
    siteName: 'Test Site'
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        LabGroupService,
        { provide: CUPCAKE_CORE_CONFIG, useValue: mockConfig }
      ]
    });
    service = TestBed.inject(LabGroupService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  describe('Lab Groups', () => {
    it('should get lab groups with parameters', (done) => {
      const params = { search: 'test', limit: 10 };
      const mockResponse = {
        count: 1,
        results: [{ id: 1, name: 'Test Lab', description: 'Test description' }]
      };

      service.getLabGroups(params).subscribe(response => {
        expect(response.count).toEqual(mockResponse.count);
        expect(response.results.length).toBe(1);
        done();
      });

      const req = httpMock.expectOne(req =>
        req.url === `${mockConfig.apiUrl}/lab-groups/` &&
        req.params.get('search') === 'test' &&
        req.params.get('limit') === '10'
      );
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should get lab groups without parameters', (done) => {
      const mockResponse = {
        count: 2,
        results: [
          { id: 1, name: 'Lab 1', description: 'Description 1' },
          { id: 2, name: 'Lab 2', description: 'Description 2' }
        ]
      };

      service.getLabGroups().subscribe(response => {
        expect(response.count).toEqual(mockResponse.count);
        expect(response.results.length).toBe(2);
        done();
      });

      const req = httpMock.expectOne(`${mockConfig.apiUrl}/lab-groups/`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should get my lab groups', (done) => {
      const mockResponse = {
        count: 1,
        results: [{ id: 1, name: 'My Lab', description: 'My lab description' }]
      };

      service.getMyLabGroups().subscribe(response => {
        expect(response.count).toEqual(mockResponse.count);
        expect(response.results.length).toBe(1);
        done();
      });

      const req = httpMock.expectOne(`${mockConfig.apiUrl}/lab-groups/my_groups/`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should create lab group', (done) => {
      const labGroupData = { name: 'New Lab', description: 'New description' };
      const mockResponse = { id: 1, name: 'New Lab', description: 'New description' };

      service.createLabGroup(labGroupData).subscribe(response => {
        expect(response.id).toEqual(mockResponse.id);
        expect(response.name).toEqual(mockResponse.name);
        done();
      });

      const req = httpMock.expectOne(`${mockConfig.apiUrl}/lab-groups/`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ name: 'New Lab', description: 'New description' });
      req.flush(mockResponse);
    });

    it('should update lab group', (done) => {
      const labGroupId = 1;
      const updateData = { name: 'Updated Lab' };
      const mockResponse = { id: 1, name: 'Updated Lab', description: 'Original description' };

      service.updateLabGroup(labGroupId, updateData).subscribe(response => {
        expect(response.id).toEqual(mockResponse.id);
        expect(response.name).toEqual(mockResponse.name);
        done();
      });

      const req = httpMock.expectOne(`${mockConfig.apiUrl}/lab-groups/1/`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual({ name: 'Updated Lab' });
      req.flush(mockResponse);
    });

    it('should delete lab group', (done) => {
      const labGroupId = 1;

      service.deleteLabGroup(labGroupId).subscribe(() => {
        done();
      });

      const req = httpMock.expectOne(`${mockConfig.apiUrl}/lab-groups/1/`);
      expect(req.request.method).toBe('DELETE');
      req.flush(null);
    });
  });

  describe('Lab Group Members', () => {
    it('should get lab group members', (done) => {
      const labGroupId = 1;
      const mockResponse = {
        count: 2,
        next: null,
        previous: null,
        results: [
          { id: 1, user: { id: 1, username: 'user1' }, role: 'admin' },
          { id: 2, user: { id: 2, username: 'user2' }, role: 'member' }
        ]
      };

      service.getLabGroupMembers(labGroupId).subscribe(response => {
        expect(response.count).toEqual(mockResponse.count);
        expect(response.results.length).toBe(2);
        done();
      });

      const req = httpMock.expectOne(`${mockConfig.apiUrl}/lab-groups/1/members/`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should invite user to lab group', (done) => {
      const labGroupId = 1;
      const invitationData = { labGroup: 1, invitedEmail: 'user@example.com', message: 'Join us' };
      const mockResponse = {
        id: 1,
        labGroup: 1,
        inviter: 1,
        invitedEmail: 'user@example.com',
        status: 'pending',
        invitationToken: 'token-123',
        expiresAt: '2023-12-31T23:59:59Z',
        canAccept: false,
        createdAt: '2023-01-01T00:00:00Z',
        updatedAt: '2023-01-01T00:00:00Z'
      };

      service.inviteUserToLabGroup(labGroupId, invitationData).subscribe(response => {
        expect(response.id).toBe(1);
        expect(response.invitedEmail).toBe('user@example.com');
        done();
      });

      const req = httpMock.expectOne(`${mockConfig.apiUrl}/lab-groups/1/invite_user/`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ lab_group: 1, invited_email: 'user@example.com', message: 'Join us' });
      req.flush(mockResponse);
    });

    it('should leave lab group', (done) => {
      const labGroupId = 1;
      const mockResponse = { message: 'Successfully left lab group' };

      service.leaveLabGroup(labGroupId).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${mockConfig.apiUrl}/lab-groups/1/leave/`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({});
      req.flush(mockResponse);
    });

    it('should remove member from lab group', (done) => {
      const labGroupId = 1;
      const userId = 2;
      const mockResponse = { message: 'Member removed successfully' };

      service.removeMemberFromLabGroup(labGroupId, userId).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${mockConfig.apiUrl}/lab-groups/1/remove_member/`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ user_id: userId });
      req.flush(mockResponse);
    });

    it('should add a member straight away', (done) => {
      const mockResponse = { message: 'Successfully added colleague to Proteomics core' };

      service.addMemberToLabGroup(1, 5).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${mockConfig.apiUrl}/lab-groups/1/add_member/`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ user_id: 5 });
      req.flush(mockResponse);
    });
  });

  describe('Lab Group Invitations', () => {
    it('should get lab group invitations with parameters', (done) => {
      const params = { labGroup: 1, status: 'pending' };
      const mockResponse = {
        count: 1,
        results: [{
          id: 1,
          labGroup: 1,
          inviter: 1,
          invitedEmail: 'user@example.com',
          status: 'pending',
          invitationToken: 'token-123',
          expiresAt: '2023-12-31T23:59:59Z',
          canAccept: true,
          createdAt: '2023-01-01T00:00:00Z',
          updatedAt: '2023-01-01T00:00:00Z'
        }]
      };

      service.getLabGroupInvitations(params).subscribe(response => {
        expect(response.count).toBe(1);
        expect(response.results.length).toBe(1);
        done();
      });

      const req = httpMock.expectOne(req =>
        req.url === `${mockConfig.apiUrl}/lab-group-invitations/` &&
        req.params.get('lab_group') === '1' &&
        req.params.get('status') === 'pending'
      );
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should get my pending invitations', (done) => {
      const mockResponse = [
        {
          id: 1,
          labGroup: 1,
          labGroupName: 'Lab 1',
          inviter: 1,
          invitedEmail: 'me@example.com',
          status: 'pending',
          invitationToken: 'token-1',
          expiresAt: '2023-12-31T23:59:59Z',
          canAccept: true,
          createdAt: '2023-01-01T00:00:00Z',
          updatedAt: '2023-01-01T00:00:00Z'
        },
        {
          id: 2,
          labGroup: 2,
          labGroupName: 'Lab 2',
          inviter: 2,
          invitedEmail: 'me@example.com',
          status: 'pending',
          invitationToken: 'token-2',
          expiresAt: '2023-12-31T23:59:59Z',
          canAccept: true,
          createdAt: '2023-01-01T00:00:00Z',
          updatedAt: '2023-01-01T00:00:00Z'
        }
      ];

      service.getMyPendingInvitations().subscribe(response => {
        expect(response.length).toBe(2);
        done();
      });

      const req = httpMock.expectOne(`${mockConfig.apiUrl}/lab-group-invitations/my_pending_invitations/`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should accept lab group invitation', (done) => {
      const invitationId = 1;
      const mockResponse = {
        message: 'Invitation accepted',
        invitation: {
          id: 1,
          labGroup: 1,
          inviter: 1,
          invitedEmail: 'user@example.com',
          status: 'accepted',
          invitationToken: 'token-123',
          expiresAt: '2023-12-31T23:59:59Z',
          canAccept: false,
          createdAt: '2023-01-01T00:00:00Z',
          updatedAt: '2023-01-01T00:00:00Z'
        }
      };

      service.acceptLabGroupInvitation(invitationId).subscribe(response => {
        expect(response.message).toBe('Invitation accepted');
        expect(response.invitation.status).toBe('accepted');
        done();
      });

      const req = httpMock.expectOne(`${mockConfig.apiUrl}/lab-group-invitations/1/accept_invitation/`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({});
      req.flush(mockResponse);
    });

    it('should reject lab group invitation', (done) => {
      const invitationId = 1;
      const mockResponse = {
        message: 'Invitation rejected',
        invitation: {
          id: 1,
          labGroup: 1,
          inviter: 1,
          invitedEmail: 'user@example.com',
          status: 'rejected',
          invitationToken: 'token-123',
          expiresAt: '2023-12-31T23:59:59Z',
          canAccept: false,
          createdAt: '2023-01-01T00:00:00Z',
          updatedAt: '2023-01-01T00:00:00Z'
        }
      };

      service.rejectLabGroupInvitation(invitationId).subscribe(response => {
        expect(response.message).toBe('Invitation rejected');
        expect(response.invitation.status).toBe('rejected');
        done();
      });

      const req = httpMock.expectOne(`${mockConfig.apiUrl}/lab-group-invitations/1/reject_invitation/`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({});
      req.flush(mockResponse);
    });

    it('should cancel lab group invitation', (done) => {
      const invitationId = 1;
      const mockResponse = { message: 'Invitation cancelled' };

      service.cancelLabGroupInvitation(invitationId).subscribe(response => {
        expect(response).toEqual(mockResponse);
        done();
      });

      const req = httpMock.expectOne(`${mockConfig.apiUrl}/lab-group-invitations/1/cancel_invitation/`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({});
      req.flush(mockResponse);
    });
  });

  describe('Error Handling', () => {
    it('should handle HTTP errors', (done) => {
      service.getLabGroups().subscribe({
        next: () => fail('should have failed'),
        error: error => {
          expect(error.status).toBe(500);
          done();
        }
      });

      const req = httpMock.expectOne(`${mockConfig.apiUrl}/lab-groups/`);
      req.flush({ error: 'Server error' }, { status: 500, statusText: 'Internal Server Error' });
    });

    it('should handle network errors', (done) => {
      service.getLabGroups().subscribe({
        next: () => fail('should have failed'),
        error: error => {
          expect(error.name).toBe('HttpErrorResponse');
          done();
        }
      });

      const req = httpMock.expectOne(`${mockConfig.apiUrl}/lab-groups/`);
      req.error(new ProgressEvent('Network error'));
    });
  });
});
