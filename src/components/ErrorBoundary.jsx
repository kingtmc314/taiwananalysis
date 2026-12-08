import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'Unexpected rendering error',
    };
  }

  componentDidCatch(error, info) {
    console.error('TW InfoMap Pro ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#f4f6f9',
            padding: 24,
            fontFamily: 'Inter, Noto Sans TC, sans-serif',
          }}
        >
          <div
            style={{
              maxWidth: 460,
              background: '#ffffff',
              borderRadius: 16,
              padding: 24,
              border: '1px solid #cbd5e1',
              boxShadow: '0 12px 30px rgba(15, 23, 42, 0.12)',
            }}
          >
            <h2 style={{ margin: '0 0 8px', fontSize: 18, color: '#0f172a' }}>
              頁面載入發生異常 · Application Error
            </h2>
            <p style={{ margin: '0 0 14px', fontSize: 13, color: '#475569', lineHeight: 1.5 }}>
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                border: 'none',
                borderRadius: 8,
                padding: '8px 16px',
                background: '#0b5cab',
                color: '#ffffff',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              重新整理頁面 · Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
