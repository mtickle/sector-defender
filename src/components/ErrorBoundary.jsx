import { Component } from "react";

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || "An unexpected rendering error occurred.",
    };
  }

  componentDidCatch(error, info) {
    console.error("App ErrorBoundary caught an error:", error, info);
  }

  handleRecover = () => {
    this.setState({ hasError: false, errorMessage: "" });
  };

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-dvh w-screen items-center justify-center bg-slate-950 p-4 font-mono text-slate-100">
          <div className="w-full max-w-md rounded-2xl border border-rose-500/45 bg-slate-900/95 p-5 shadow-2xl">
            <div className="text-xs font-bold tracking-[0.2em] text-rose-400">
              SYSTEM FAULT • RENDER BOUNDARY
            </div>
            <h1 className="mt-1 text-lg font-black text-white">
              DISPLAY INTERRUPTED
            </h1>
            <p className="mt-2 rounded-lg border border-slate-800 bg-slate-950/80 p-2.5 text-xs text-slate-300">
              {this.state.errorMessage}
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={this.handleRecover}
                className="flex-1 rounded-xl border border-cyan-400/50 bg-cyan-950/50 py-2 text-xs font-bold tracking-wider text-cyan-200 transition hover:bg-cyan-900/50"
              >
                TRY RECOVER
              </button>
              <button
                type="button"
                onClick={this.handleReload}
                className="flex-1 rounded-xl bg-cyan-400 py-2 text-xs font-black tracking-wider text-slate-950 transition hover:bg-cyan-300"
              >
                RELOAD APP
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
