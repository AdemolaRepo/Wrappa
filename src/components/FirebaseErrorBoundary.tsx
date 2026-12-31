import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class FirebaseErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    let readable = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        readable = parsed.error.includes('Quota exceeded')
          ? 'Daily cloud database quota reached. Quota resets at midnight Pacific — you can still build and export wraps locally.'
          : 'A cloud sync permission or connection error occurred. Reload to continue.';
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('WRAPPA ErrorBoundary caught:', error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F7F5] px-5 text-[#0A0A0A]">
        <div className="w-full max-w-md border border-[#0A0A0A] bg-[#FFFFFF] p-8 shadow-[6px_6px_0px_#0A0A0A]">
          <span className="inline-block border border-[#0A0A0A] bg-[#D4FF00] px-2 py-0.5 font-mono-label text-[10px] font-medium text-[#0A0A0A]">
            RECOVERY MODE
          </span>
          <h1 className="headline-tight mt-4 text-2xl font-bold text-[#0A0A0A]">
            Something interrupted the session.
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#525252]">{this.state.message}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn-tactile mt-6 inline-flex items-center gap-2 border border-[#0A0A0A] bg-[#D4FF00] px-4 py-2.5 font-mono-label text-xs font-medium text-[#0A0A0A] hover:bg-[#C6F000] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>RELOAD WRAPPA</span>
          </button>
        </div>
      </div>
    );
  }
}
