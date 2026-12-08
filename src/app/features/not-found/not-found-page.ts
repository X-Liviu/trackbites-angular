import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink],
  template: `
    <section class="page">
      <h1>Page not found</h1>
      <p>The page you are looking for does not exist or was deleted.</p>
      <a class="btn btn-primary" routerLink="/">Back to the start</a>
    </section>
  `,
})
export class NotFoundPage {}
