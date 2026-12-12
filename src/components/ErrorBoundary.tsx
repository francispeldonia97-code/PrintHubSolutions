import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = 'An unexpected error occurred while loading this page.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        readable = parsed.error.includes('Missing or insufficient permissions')
          ? 'You do not have permission to perform this action with the current account.'
          : parsed.error;
      }
    } catch {
      if (error.message) {
        readable = error.message;
      }
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught error:', error, info);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-light-surface-container-low flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-light-surface rounded-xl border border-light-outline-variant p-gutter-xl flex flex-col gap-gutter-md text-center">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-light-error-container text-light-on-error-container mx-auto">
              <span className="material-symbols-outlined" aria-hidden="true">error</span>
            </div>
            <h1 className="font-headline text-title-lg text-light-primary">
              Something went wrong
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.hash = '#home';
              }}
              className="inline-flex items-center justify-center px-6 py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors"
            >
              Return to Campus Print Home
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
