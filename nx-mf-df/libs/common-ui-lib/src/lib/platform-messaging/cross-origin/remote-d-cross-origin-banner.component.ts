import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { REMOTE_D_CROSS_ORIGIN_RUNTIME } from './remote-d-cross-origin.provider';

@Component({
  selector: 'lib-remote-d-cross-origin-banner',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!embedded) {
      <div
        class="border-b border-sky-200 bg-sky-50 px-4 py-2 text-center text-sm text-sky-950"
        role="status"
      >
        Transfer mode: CrossOrigin (iframe)
      </div>
    }
    @if (runtime.errorMessage) {
      <div
        class="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm text-amber-950"
        role="status"
      >
        {{ runtime.errorMessage }}
      </div>
    }
  `,
})
export class RemoteDCrossOriginBannerComponent {
  protected readonly runtime = inject(REMOTE_D_CROSS_ORIGIN_RUNTIME);
  protected readonly embedded =
    typeof window !== 'undefined' && window.parent !== window;
}
