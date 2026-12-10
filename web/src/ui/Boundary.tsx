import { Component, type ReactNode } from 'react';

/**
 * Catches a broken part of the page and leaves a small note in its place, so the rest stays usable.
 * `quiet` = inline, where the broken part would have been; otherwise a small centred panel.
 */
export class Boundary extends Component<{ children: ReactNode; what?: string; quiet?: boolean }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const body = (
      <>
        <p className="fault-title">{this.props.what ?? 'This page'} could not be shown.</p>
        <p className="fault-detail mono">{error.message || String(error)}</p>
        <button type="button" className="btn btn--sm" onClick={() => this.setState({ error: null })}>Try again</button>
      </>
    );
    if (this.props.quiet) return <div className="note note--error fault fault--inline" role="alert">{body}</div>;
    return (
      <div className="centre centre--part" role="alert">
        <div className="panel centre-panel fault"><div className="panel-body">{body}</div></div>
      </div>
    );
  }
}

/** A small centred panel on the canvas (loading, signed out, not found). */
export function DeskNote(p: { children: ReactNode }) {
  return (
    <div className="centre">
      <div className="panel centre-panel"><div className="panel-body desk-note">{p.children}</div></div>
    </div>
  );
}
