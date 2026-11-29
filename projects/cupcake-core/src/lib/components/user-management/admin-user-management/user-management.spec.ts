import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { CUPCAKE_CORE_CONFIG } from '../../../services/auth';
import { UserManagementComponent } from './user-management';

describe('UserManagementComponent', () => {
  let component: UserManagementComponent;
  let fixture: ComponentFixture<UserManagementComponent>;
  const mockConfig = {
    apiUrl: 'https://api.test.com',
    siteName: 'Test Site'
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UserManagementComponent, HttpClientTestingModule],
      providers: [
        { provide: CUPCAKE_CORE_CONFIG, useValue: mockConfig }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(UserManagementComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('explains a refused account by its fields', () => {
    const refused = { error: { is_staff: ['Must be a valid boolean.'], username: ['A user with that username already exists.'] } };
    expect(component.describeError(refused, 'Failed to create user'))
      .toBe('is_staff: Must be a valid boolean.; username: A user with that username already exists.');
    expect(component.describeError({ error: { detail: 'Not allowed' } }, 'Failed')).toBe('Not allowed');
    expect(component.describeError({}, 'Failed to create user')).toBe('Failed to create user');
  });
});

