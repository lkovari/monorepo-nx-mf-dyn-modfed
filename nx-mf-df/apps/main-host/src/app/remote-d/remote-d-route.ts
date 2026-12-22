import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'nxmfdf-remote-d-route',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="sr-only">Remote D is hosted in the CrossOrigin iframe.</p>
  `,
})
export class RemoteDRoute {}
