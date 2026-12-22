import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import {
  MF_REMOTE_D_ID,
  PLATFORM_PARTICIPANT_ID,
  provideDemoShellH2rCommandRemoteHandlerBootstrap,
  provideDemoShellH2rQueryRemoteHandlerBootstrap,
  providePlatformMessageListenerBootstrap,
  provideRemoteDCrossOriginBus,
  provideWorkspacePrimeNG,
} from '@nx-mf-df/common-ui-lib';

import { appRoutes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideAnimationsAsync(),
    provideRouter(appRoutes),
    provideWorkspacePrimeNG(),
    MessageService,
    provideRemoteDCrossOriginBus(),
    { provide: PLATFORM_PARTICIPANT_ID, useValue: MF_REMOTE_D_ID },
    providePlatformMessageListenerBootstrap(),
    provideDemoShellH2rQueryRemoteHandlerBootstrap(),
    provideDemoShellH2rCommandRemoteHandlerBootstrap(),
  ],
};
