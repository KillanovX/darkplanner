import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { installWebFallbackIfNeeded } from './lib/webFallback';
import './index.css';

installWebFallbackIfNeeded();

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="h-screen w-screen bg-surface-950 text-zinc-100 flex items-center justify-center p-8">
          <div className="max-w-lg w-full p-6 rounded-xl bg-surface-900 border border-rose-500/40 space-y-3">
            <h1 className="text-base font-semibold text-rose-300">Erro ao inicializar a interface</h1>
            <pre className="text-xs font-mono text-zinc-300 bg-surface-950 p-3 rounded overflow-auto">
              {this.state.error.message}
            </pre>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-1.5 rounded bg-accent-500 text-xs font-medium text-white"
            >
              Recarregar
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
