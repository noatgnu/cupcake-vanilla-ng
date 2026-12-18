import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of } from 'rxjs';

import { SiteConfigComponent } from './site-config';
import { SiteConfigService } from '../../services/site-config';
import { AuthService, CUPCAKE_CORE_CONFIG, CupcakeCoreConfig } from '../../services/auth';
import { SiteConfig } from '../../models';

describe('SiteConfigComponent transcription settings', () => {
  let siteConfig: jasmine.SpyObj<SiteConfigService>;

  async function render(config: CupcakeCoreConfig | null): Promise<ComponentFixture<SiteConfigComponent>> {
    siteConfig = jasmine.createSpyObj('SiteConfigService', ['getCurrentConfig', 'getAvailableWhisperModels', 'getWorkerStatus']);
    siteConfig.getCurrentConfig.and.returnValue(of({ siteName: 'Lab', primaryColor: '#1976d2' } as SiteConfig));
    siteConfig.getAvailableWhisperModels.and.returnValue(of({ models: [], count: 0 }));
    siteConfig.getWorkerStatus.and.returnValue(of({}));
    const providers: unknown[] = [
      { provide: SiteConfigService, useValue: siteConfig },
      { provide: AuthService, useValue: { currentUser: signal(null) } },
    ];
    if (config) {
      providers.push({ provide: CUPCAKE_CORE_CONFIG, useValue: config });
    }
    await TestBed.configureTestingModule({ imports: [SiteConfigComponent], providers: providers as never[] }).compileComponents();
    const fixture = TestBed.createComponent(SiteConfigComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('shows the transcription section by default', async () => {
    const fixture = await render({ apiUrl: '/api' });
    expect(fixture.nativeElement.querySelector('#whisper_model')).not.toBeNull();
    expect(siteConfig.getAvailableWhisperModels).toHaveBeenCalled();
  });

  it('shows the transcription section when no core config is provided', async () => {
    const fixture = await render(null);
    expect(fixture.nativeElement.querySelector('#whisper_model')).not.toBeNull();
  });

  it('hides the transcription section and skips the model scan when transcription is unavailable', async () => {
    const fixture = await render({ apiUrl: '/api', transcriptionAvailable: false });
    expect(fixture.nativeElement.querySelector('#whisper_model')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Transcription');
    expect(siteConfig.getAvailableWhisperModels).not.toHaveBeenCalled();
  });
});
