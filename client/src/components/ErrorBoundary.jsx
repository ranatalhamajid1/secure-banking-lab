import { Component } from 'react';

export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, info) {
    console.error('Page crashed:', error, info);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="wrap section stack" style={{ justifyItems: 'start' }}>
        <h1>This page stopped working</h1>
        <p>Your money and settings are safe on the server. Reload to carry on.</p>
        <button type="button" className="btn" onClick={() => window.location.reload()}>Reload</button>
      </main>
    );
  }
}
