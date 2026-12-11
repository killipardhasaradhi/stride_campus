import React from 'react';
import { btnPrimary, surfaceClass } from './ui/Primitives';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected application error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error) {
          friendly = `${parsed.error} (operation: ${parsed.operationType}, path: ${parsed.path || 'unknown'})`;
        }
      } catch {
        // Keep plain message
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F6F7F9] dark:bg-[#090B0E] p-6">
          <div className={`max-w-lg w-full p-6 space-y-4 ${surfaceClass}`}>
            <h2 className="text-base font-semibold text-zinc-950 dark:text-white">
              Something went wrong
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed break-words">
              {friendly}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className={btnPrimary}
            >
              Reload workspace
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
