import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Something went wrong while loading Mr. Baker.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Mr. Baker ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FFFDF9] flex items-center justify-center p-6 text-[#3A2016]">
          <div className="max-w-md w-full bg-white rounded-3xl p-8 shadow-lg border border-[#ECE0D4] text-center">
            <h1 className="font-display text-2xl font-semibold text-[#3A2016]">
              Mr. Baker
            </h1>
            <p className="mt-3 text-sm text-[#66483B] leading-relaxed">
              We ran into an unexpected hiccup. Please refresh the page to continue ordering fresh bakes.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 px-6 py-2.5 rounded-xl bg-[#C81D5E] text-white text-sm font-semibold hover:bg-[#A91B4E] transition-colors cursor-pointer"
            >
              Reload Storefront
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
