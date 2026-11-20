import * as Sentry from '@sentry/vue';

Sentry.init({
  debug: import.meta.env.DEV === true,
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment: import.meta.env.VITE_SENTRY_ENVIRONMENT,
  release: import.meta.env.APP_VERSION,
  integrations: (integrations) => [
    ...integrations.filter((integration) => !['Vue', 'BrowserSession'].includes(integration.name)),
    Sentry.captureConsoleIntegration({
      levels: ['error'],
    }),
    Sentry.extraErrorDataIntegration({
      captureErrorCause: true,
    }),
  ],
  beforeSend(event, { originalException: error }) {
    if (error instanceof Error && error.name === 'PasskeyError' && error.message === 'cancelled') {
      return null;
    }
    return event;
  },
});

export { Sentry };
