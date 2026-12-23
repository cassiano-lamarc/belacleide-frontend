import { showBootstrapError } from './app/core/bootstrap-error';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { App } from './app/app';
import { coreProviders } from './app/core.config';
import { APP_AREA } from './app/core/area';
import { businessRoutes } from './app/business.routes';
bootstrapApplication(App, {
  providers: [
    ...coreProviders,
    { provide: APP_AREA, useValue: 'estabelecimento' },
    provideRouter(businessRoutes),
  ],
}).catch(showBootstrapError);
