// The window's title bar: the window is dragged by it, and the traffic lights sit at its left on macOS.
import type { ReactNode } from 'react';

export default function TitleBar({ children }: { children: ReactNode }) {
  return <div className={'bar' + (window.cp.platform === 'darwin' ? ' mac' : '')}>{children}</div>;
}
