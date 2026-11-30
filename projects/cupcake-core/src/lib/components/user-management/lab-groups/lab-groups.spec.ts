import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { CUPCAKE_CORE_CONFIG } from '../../../services/auth';
import { LabGroupsComponent } from './lab-groups';
import { signal } from '@angular/core';
import { of, Subject } from 'rxjs';
import { AuthService } from '../../../services/auth';
import { LabGroupService } from '../../../services/lab-group';
import { UserManagementService } from '../../../services/user-management';

describe('LabGroupsComponent', () => {
  let component: LabGroupsComponent;
  let fixture: ComponentFixture<LabGroupsComponent>;
  const mockConfig = {
    apiUrl: 'https://api.test.com',
    siteName: 'Test Site'
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LabGroupsComponent, HttpClientTestingModule],
      providers: [
        { provide: CUPCAKE_CORE_CONFIG, useValue: mockConfig }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(LabGroupsComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

describe('LabGroupsComponent adding members', () => {
  const group = { id: 4, name: 'Proteomics core' } as any;

  function open(isStaff: boolean) {
    const labGroups = jasmine.createSpyObj('LabGroupService', ['addMemberToLabGroup', 'getLabGroupMembers', 'getLabGroups', 'getMyLabGroups', 'getLabGroupInvitations', 'getMyPendingInvitations', 'getLabGroup']);
    labGroups.addMemberToLabGroup.and.returnValue(of({ message: 'added' }));
    labGroups.getLabGroupMembers.and.returnValue(of({ count: 0, results: [] }));
    const users = jasmine.createSpyObj('UserManagementService', ['getUsers']);
    users.getUsers.and.returnValue(of({ count: 1, results: [{ id: 9, username: 'testuser', email: 'testuser@example.org' }] }));
    TestBed.configureTestingModule({
      imports: [LabGroupsComponent, HttpClientTestingModule],
      providers: [
        { provide: CUPCAKE_CORE_CONFIG, useValue: { apiUrl: 'https://api.test.com', siteName: 'Test Site' } },
        { provide: AuthService, useValue: { currentUser: signal({ id: 1, username: 'admin', isStaff }) } },
        { provide: LabGroupService, useValue: labGroups },
        { provide: UserManagementService, useValue: users }
      ]
    });
    const component = TestBed.createComponent(LabGroupsComponent).componentInstance;
    component.selectedGroupForMembers.set(group);
    return { component, labGroups, users };
  }

  it('lets staff find a user and add them to the group directly', () => {
    const { component, labGroups, users } = open(true);
    component.toggleInviteForm();
    expect(users.getUsers).toHaveBeenCalled();
    expect(component.userResults().map(user => user.username)).toEqual(['testuser']);
    component.selectedUserId.set(9);
    component.addMember();
    expect(labGroups.addMemberToLabGroup).toHaveBeenCalledWith(4, 9);
    expect(component.showInviteForm()).toBeFalse();
  });

  it('keeps the newest search results when an older search replies later', () => {
    const { component, users } = open(true);
    const unfiltered = new Subject<any>();
    const filtered = new Subject<any>();
    users.getUsers.and.returnValues(unfiltered, filtered);
    component.searchUsers('');
    component.searchUsers('jane');
    filtered.next({ count: 1, results: [{ id: 2, username: 'jane.doe' }] });
    unfiltered.next({ count: 2, results: [{ id: 1, username: 'john.doe' }, { id: 2, username: 'jane.doe' }] });
    expect(component.userResults().map(user => user.username)).toEqual(['jane.doe']);
  });

  it('keeps invitations by email for everyone else', () => {
    const { component, users } = open(false);
    component.toggleInviteForm();
    expect(component.isStaff()).toBeFalse();
    expect(users.getUsers).not.toHaveBeenCalled();
  });
});

