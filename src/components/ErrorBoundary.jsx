import React from 'react';
import { AlertTriangle } from 'lucide-react';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || '予期しないエラーが発生しました',
    };
  }

  componentDidCatch(error, info) {
    console.error('Application error boundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="err-boundary" role="alert">
          <div className="err-card">
            <AlertTriangle size={28} strokeWidth={1.6} aria-hidden="true" />
            <h2>画面の表示中に問題が発生しました</h2>
            <p>{this.state.errorMessage}</p>
            <button
              type="button"
              className="modal-ok"
              onClick={() => window.location.reload()}
            >
              再読み込み
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
