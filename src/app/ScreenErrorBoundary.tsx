import { Component, type ComponentChildren } from 'preact';

interface Props {
  /** A change clears the error, so the children draw again. */
  resetKey: string;
  children?: ComponentChildren;
}

interface State {
  failed: boolean;
  key: string;
}

/** Shows a short message instead of a blank page if a screen throws while drawing. */
export class ScreenErrorBoundary extends Component<Props, State> {
  override state: State = { failed: false, key: this.props.resetKey };

  static getDerivedStateFromProps(props: Props, state: State): State | null {
    return props.resetKey === state.key ? null : { failed: false, key: props.resetKey };
  }

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override componentDidCatch(error: unknown): void {
    console.error('A screen crashed', error);
  }

  override render(): ComponentChildren {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert">
        <h2>This screen couldn&apos;t open.</h2>
        <p>
          Something in your data may be damaged. Go to <strong>More</strong>, then{' '}
          <strong>Backup &amp; export</strong>. If this started after a restore, tap{' '}
          <strong>Undo last restore</strong> there.
        </p>
        <a class="back-link" href="#/more">
          Go to More
        </a>
      </div>
    );
  }
}
