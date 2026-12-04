import React from 'react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message || 'Unexpected application error' };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full flex items-center justify-center p-6 bg-slate-950 text-slate-100">
          <div className="max-w-lg w-full rounded-3xl p-8 bg-slate-900/90 border border-white/10 shadow-2xl space-y-4">
            <h2 className="text-2xl font-bold tracking-tight">Arena Recovery Mode</h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              An error interrupted the active study session. You can safely reset the view without losing saved progress.
            </p>
            <pre className="text-xs p-3 rounded-xl bg-black/50 border border-white/10 text-amber-300 overflow-auto max-h-40 font-mono">
              {this.state.errorMessage}
            </pre>
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Reload Arena
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
