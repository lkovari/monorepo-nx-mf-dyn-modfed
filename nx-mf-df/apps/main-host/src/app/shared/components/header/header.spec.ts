import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { Header } from './header';

describe('Header', () => {
  let component: Header;
  let fixture: ComponentFixture<Header>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Header],
      providers: [
        provideRouter([{ path: 'mf_remote_d', children: [] }]),
        MessageService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Header);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('keeps the host composer identity on the Remote D route', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/mf_remote_d');
    fixture.detectChanges();
    expect(fixture.componentInstance['composerParticipantId']()).toBe(
      'main-host',
    );
  });
});
