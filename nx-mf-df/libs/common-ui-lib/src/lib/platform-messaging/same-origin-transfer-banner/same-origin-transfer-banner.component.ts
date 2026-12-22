import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'lib-same-origin-transfer-banner',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="border-b border-emerald-200 bg-emerald-50 px-4 py-2 text-center text-sm text-emerald-950"
      role="status"
    >
      Transfer mode: SameOrigin
    </div>
  `,
})
export class SameOriginTransferBannerComponent {}
