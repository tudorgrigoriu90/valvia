export interface Pager {
  set(index: number): void;
  destroy(): void;
}
export function mountPager(
  element: Element,
  options: {
    kind: 'acquisition' | 'measurement';
    titles: string[];
    index: number;
    onSelect: (index: number) => void;
  },
): Pager;

export function addSectionJump(
  heading: HTMLElement,
  part: 'acquisition' | 'signal',
  upward: boolean,
  jump: () => HTMLElement | null,
): void;
