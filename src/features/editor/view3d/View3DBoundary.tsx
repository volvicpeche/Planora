import { Component, type ErrorInfo, type ReactNode } from 'react'
import i18n from '../../../i18n'

/** Centred note in place of the 3D view (loading, no WebGL, error). */
export function View3DMessage({ text }: { text: string }) {
  return (
    <div
      role="status"
      className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-slate-600"
    >
      <p className="max-w-sm">{text}</p>
    </div>
  )
}

interface State {
  failed: boolean
}

/**
 * Keeps a 3D failure (chunk not loaded offline, WebGL context lost) inside the 3D tab:
 * the plan and the other views keep working.
 */
export class View3DBoundary extends Component<{ children: ReactNode }, State> {
  override state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('3D view failed', error, info.componentStack)
  }

  override render() {
    if (this.state.failed) return <View3DMessage text={i18n.t('view3d.error')} />
    return this.props.children
  }
}
