import { showBootstrapError } from './app/core/bootstrap-error';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { App } from './app/app';
import { coreProviders } from './app/core.config';
import { APP_AREA } from './app/core/area';
import { clientRoutes } from './app/client.routes';
bootstrapApplication(App, {
  providers: [
    ...coreProviders,
    { provide: APP_AREA, useValue: 'cliente' },
    provideRouter(clientRoutes),
  ],
}).catch(showBootstrapError);
