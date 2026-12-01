'use client';

import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode; fallbackTitle?: string },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode; fallbackTitle?: string }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(err: Error): ErrorBoundaryState {
    return { hasError: true, message: err?.message || 'Unexpected rendering error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="liquid-glass mx-auto my-8 max-w-xl rounded-3xl p-6 text-center">
          <AlertTriangle className="mx-auto mb-3 h-8 w-8 text-[var(--aqi-accent)]" />
          <h3 className="text-lg font-semibold">
            {this.props.fallbackTitle || 'Something took a breath'}
          </h3>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">{this.state.message}</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white/15 px-5 py-2 text-sm font-medium hover:bg-white/25"
          >
            <RotateCcw className="h-4 w-4" />
            Retry section
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
