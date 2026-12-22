import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterModule } from '@angular/router';
import { RemoteDIframeHostComponent } from '@nx-mf-df/common-ui-lib';

@Component({
  selector: 'nxmfdf-main',
  imports: [RouterModule, RemoteDIframeHostComponent],
  templateUrl: './main.html',
  styleUrl: './main.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Main {}
