import { Component, type ErrorInfo, type ReactNode } from 'react';
import { LightTourFallback } from '../ui/LightTourFallback';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Unable to initialize the interactive 3D view.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[Premier 3D ErrorBoundary]', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return <LightTourFallback reason={this.state.message} />;
    }
    return this.props.children;
  }
}
