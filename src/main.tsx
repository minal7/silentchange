import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import App from './App';
import './styles.css';

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <main className="recovery">
        <div className="brand-mark">[ ]</div>
        <h1>Let’s get you back on track.</h1>
        <p>
          The interface couldn’t finish loading. Your saved comparisons are
          still in this browser.
        </p>
        <button
          className="button primary"
          onClick={() => window.location.reload()}
        >
          Reload SilentChange
        </button>
      </main>
    ) : (
      this.props.children
    );
  }
}
createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
