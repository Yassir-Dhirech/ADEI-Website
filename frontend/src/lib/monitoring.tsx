import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ParsedDsn {
  endpoint: string;
  key: string;
}

function parseDsn(dsn: string): ParsedDsn | null {
  try {
    const url = new URL(dsn.trim());
    const key = url.username;
    const projectId = url.pathname.replace(/^\/+|\/+$/g, '');
    if (!key || !projectId) return null;
    return {
      endpoint: `${url.protocol}//${url.host}/api/${projectId}/store/?sentry_version=7&sentry_key=${key}`,
      key
    };
  } catch {
    return null;
  }
}

export function reportClientError(error: Error, context = ''): void {
  const rawDsn = import.meta.env.VITE_SENTRY_DSN as string | undefined;
  if (!rawDsn) return;
  const parsed = parseDsn(rawDsn);
  if (!parsed) return;

  const payload = {
    level: 'error',
    platform: 'javascript',
    environment: import.meta.env.MODE,
    message: `${context ? `[${context}] ` : ''}${error.message}`,
    exception: {
      values: [
        {
          type: error.name || 'Error',
          value: error.message
        }
      ]
    },
    request: {
      url: typeof window !== 'undefined' ? window.location.href : ''
    },
    extra: {
      context,
      stack: error.stack
    }
  };

  void fetch(parsed.endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Sentry-Auth': `Sentry sentry_version=7, sentry_key=${parsed.key}, sentry_client=adei-react-lite/1.0`
    },
    body: JSON.stringify(payload)
  }).catch(() => {});
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    reportClientError(error, info.componentStack || 'ReactErrorBoundary');
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-50 px-4 text-center text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
          <h1 className="text-2xl font-extrabold">Une erreur inattendue est survenue</h1>
          <p className="mt-2 max-w-md text-sm text-zinc-600 dark:text-zinc-400">
            Veuillez actualiser la page. Si le problème persiste, contactez le bureau ADEI ENSA Fès.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
          >
            Recharger le portail
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
