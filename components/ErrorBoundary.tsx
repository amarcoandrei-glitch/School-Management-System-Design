import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
    this.setState({
      error,
      errorInfo
    });
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-gradient-to-br from-red-50 to-orange-100 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl p-8 max-w-2xl w-full">
            <div className="flex items-center gap-3 mb-6">
              <div className="bg-red-100 p-3 rounded-full">
                <svg className="w-6 h-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <h1 className="text-red-600">Application Error</h1>
            </div>
            
            <div className="space-y-4">
              <div>
                <h3 className="text-red-800 mb-2">Error Message:</h3>
                <div className="bg-red-50 p-4 rounded-lg border border-red-200">
                  <code className="text-sm text-red-900 break-all">
                    {this.state.error?.toString()}
                  </code>
                </div>
              </div>
              
              {this.state.errorInfo && (
                <div>
                  <h3 className="text-red-800 mb-2">Stack Trace:</h3>
                  <div className="bg-red-50 p-4 rounded-lg border border-red-200 max-h-64 overflow-auto">
                    <pre className="text-xs text-red-900 whitespace-pre-wrap">
                      {this.state.errorInfo.componentStack}
                    </pre>
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-gray-200">
                <h3 className="text-gray-700 mb-2">Common Solutions:</h3>
                <ul className="list-disc list-inside space-y-1 text-gray-600 text-sm">
                  <li>Check browser console for more details (Press F12)</li>
                  <li>Verify Firebase configuration is correct</li>
                  <li>Clear cache and reload: <code className="bg-gray-100 px-2 py-1 rounded">Ctrl+Shift+R</code></li>
                  <li>Check that all npm packages are installed</li>
                </ul>
              </div>

              <button
                onClick={() => window.location.reload()}
                className="w-full bg-red-600 hover:bg-red-700 text-white py-3 px-4 rounded-lg transition-colors"
              >
                Reload Application
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
