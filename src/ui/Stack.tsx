import type { ComponentChildren, JSX } from 'preact';

export interface StackProps {
  children: ComponentChildren;
  /** Space between children in pixels. */
  gap?: number;
  row?: boolean;
}

export function Stack({ children, gap, row = false }: StackProps): JSX.Element {
  const style = gap === undefined ? undefined : { '--gap': `${gap}px` };
  return (
    <div class={row ? 'stack stack--row' : 'stack'} style={style}>
      {children}
    </div>
  );
}
