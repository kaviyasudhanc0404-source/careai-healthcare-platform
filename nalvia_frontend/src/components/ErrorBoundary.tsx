import React from 'react';
import { AlertTriangle } from '@/components/icons';
import { EmptyState } from '@/components/kit';
import { Button } from '@/components/ui/button';

/** Shown instead of an empty page when something on it breaks */
class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { broken: boolean }> {
  state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <EmptyState
        icon={AlertTriangle} title="This page did not open" text="Load it again. If that does not help, try again in a few minutes."
        action={<Button onClick={() => window.location.reload()}>Load again</Button>} className="min-h-[100dvh] justify-center"
      />
    );
  }
}

export default ErrorBoundary;
