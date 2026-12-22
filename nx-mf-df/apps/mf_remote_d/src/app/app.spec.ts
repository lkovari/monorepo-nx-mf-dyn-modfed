import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { provideRemoteDCrossOriginBus } from '@nx-mf-df/common-ui-lib';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        MessageService,
        provideRemoteDCrossOriginBus(),
      ],
    }).compileComponents();
  });

  it('renders the Remote D heading', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement;
    if (!(compiled instanceof HTMLElement)) {
      throw new Error('Expected HTMLElement');
    }
    expect(compiled.querySelector('h1')?.textContent).toContain('Remote D');
  });

  it('shows the CrossOrigin iframe error when opened without a host', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement;
    if (!(compiled instanceof HTMLElement)) {
      throw new Error('Expected HTMLElement');
    }
    expect(compiled.textContent).toContain(
      'Remote D is not running in an iframe. CrossOrigin transfer mode needs the host page.',
    );
    expect(compiled.textContent).toContain('Transfer mode: CrossOrigin (iframe)');
  });
});
