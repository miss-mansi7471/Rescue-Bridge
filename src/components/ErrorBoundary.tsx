import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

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
      message: error.message || 'An unexpected application error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#f7f5fc] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#e3dbf5] rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-700">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h1 className="text-lg font-bold text-[#131b3a]">RescueBridge Encountered an Error</h1>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              Something interrupted the current view. Your saved records remain safe. You can reload the workspace to continue.
            </p>
            <pre className="text-xs font-mono bg-[#f7f5fc] border border-[#e3dbf5] rounded-lg p-3 overflow-x-auto text-slate-700">
              {this.state.message}
            </pre>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6d28d9] text-white text-sm font-medium hover:bg-[#5b21b6] transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
