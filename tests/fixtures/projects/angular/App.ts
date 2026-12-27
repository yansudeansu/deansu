import { Component } from '@angular/core'

@Component({
  selector: 'status-app',
  // prettier-ignore
  template: `
    <main class="dashboard surf\u0061ce">
      <h1 class="title">Service status</h1>
      <section [class.ready]="available" [class]="classes">Service overview</section>
    </main>
  `,
  styles: [
    '@import "./styles/shared.css";',
    '.dashb\u006fard { color: var(--text-color); }\n.surface { padding: 1rem; }',
  ],
  styleUrl: './styles/tokens.scss',
})
export class App {
  available = true
  classes = ''
}

throw new Error('Fixture source must not be executed')
