import { Component } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        className="mx-auto my-8 max-w-xl rounded-2xl border border-rose-500/30 bg-[#0D0F14] p-6 text-slate-200 shadow-xl"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/15 text-rose-400">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-base font-bold text-white">View failed to render</h2>
            <p className="mt-1 text-xs leading-relaxed text-rose-200">{this.state.message}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2DD4BF] px-3.5 py-2 text-xs font-bold text-[#06070A] hover:bg-[#5EEAD4]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry View
              </button>
              <a
                href="/"
                className="rounded-xl border border-white/[0.1] bg-[#06070A] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:text-white"
              >
                Return to Overview
              </a>
            </div>
          </div>
        </div>
      </div>
    );
  }
}
