import { TestBed } from '@angular/core/testing';

import { RemoteDCrossOriginBannerComponent } from './remote-d-cross-origin-banner.component';
import { provideRemoteDCrossOriginBus } from './remote-d-cross-origin.provider';

describe('RemoteDCrossOriginBannerComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RemoteDCrossOriginBannerComponent],
      providers: [provideRemoteDCrossOriginBus()],
    }).compileComponents();
  });

  it('shows the CrossOrigin banner when Remote D is not embedded', async () => {
    const fixture = TestBed.createComponent(RemoteDCrossOriginBannerComponent);
    await fixture.whenStable();
    const compiled = fixture.nativeElement;
    if (!(compiled instanceof HTMLElement)) {
      throw new Error('Expected HTMLElement');
    }
    expect(compiled.textContent).toContain('Transfer mode: CrossOrigin (iframe)');
  });
});
