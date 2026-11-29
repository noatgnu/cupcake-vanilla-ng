import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { DeviceTokenManagement } from './device-token-management';
import { CUPCAKE_CORE_CONFIG } from '../../services/auth';
import { of } from 'rxjs';
import { ConfirmDialogService } from '../../services/confirm-dialog';
import { DeviceTokenService } from '../../services/device-token';

describe('DeviceTokenManagement', () => {
  let component: DeviceTokenManagement;
  let fixture: ComponentFixture<DeviceTokenManagement>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DeviceTokenManagement],
      providers: [
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        { provide: CUPCAKE_CORE_CONFIG, useValue: { apiUrl: 'http://api.test', siteName: 'Test' } },
      ],
    })
    .compileComponents();

    fixture = TestBed.createComponent(DeviceTokenManagement);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

describe('DeviceTokenManagement asking before replacing or deleting a token', () => {
  const token = { id: 5, label: 'Lab display badge' } as any;

  function open(answer: boolean) {
    const tokens = jasmine.createSpyObj('DeviceTokenService', ['list', 'rotate', 'remove', 'create', 'update']);
    tokens.list.and.returnValue(of([token]));
    tokens.remove.and.returnValue(of(undefined));
    tokens.rotate.and.returnValue(of({ token: 'new-secret' }));
    const confirm = jasmine.createSpyObj('ConfirmDialogService', ['confirm']);
    confirm.confirm.and.resolveTo(answer);
    TestBed.configureTestingModule({
      imports: [DeviceTokenManagement],
      providers: [
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        { provide: CUPCAKE_CORE_CONFIG, useValue: { apiUrl: 'http://api.test', siteName: 'Test' } },
        { provide: DeviceTokenService, useValue: tokens },
        { provide: ConfirmDialogService, useValue: confirm }
      ]
    });
    return { component: TestBed.createComponent(DeviceTokenManagement).componentInstance, tokens, confirm };
  }

  it('deletes a token only once confirmed', async () => {
    const { component, tokens, confirm } = open(true);
    await component.remove(token);
    expect(confirm.confirm).toHaveBeenCalled();
    expect(tokens.remove).toHaveBeenCalledWith(5);
  });

  it('keeps the token when the deletion is cancelled', async () => {
    const { component, tokens } = open(false);
    await component.remove(token);
    expect(tokens.remove).not.toHaveBeenCalled();
  });

  it('keeps the token when the rotation is cancelled', async () => {
    const { component, tokens } = open(false);
    await component.rotate(token);
    expect(tokens.rotate).not.toHaveBeenCalled();
  });
});

