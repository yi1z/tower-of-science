import {useEffect, useLayoutEffect, useRef, type RefObject} from 'react';
import type {Experience} from './state';

// Navigation writes the destination before unmounting the outgoing view. Only
// hand off a position on a view change. Each reader owns its same-view history.
function switching(view: Experience) {
  const next = new URLSearchParams(location.hash.slice(1));
  return (next.get('view') === 'strata') !== (view === 'strata') ? next : undefined;
}

// The first visit to either layout can load a different typeface. Include
// automatic scroll anchoring while those fonts settle in the restored offset.
function placed<T>(mark: T, port: HTMLElement) {
  const result = {...mark, to: port.scrollTop};
  void document.fonts.ready.then(() => {
    if (port.isConnected) result.to = port.scrollTop;
  });
  return result;
}

function sections(scroller: HTMLElement) {
  const offset = scroller.scrollTop - scroller.getBoundingClientRect().top;
  const entries = Array.from(scroller.querySelectorAll<HTMLElement>('[data-entry],.detail-scroll > .learning-guide'));
  const starts = entries.map((node, i) => i ? node.getBoundingClientRect().top + offset : 0);
  return entries.map((node, i) => ({
    id: node.dataset.entry ?? 'study',
    top: starts[i],
    height: (starts[i + 1] ?? scroller.scrollHeight) - starts[i]
  }));
}

// The two articles have different line lengths and place "Learn first" in
// different locations. Match the section and the progress through that section.
interface Reading {
  article: string;
  sourceTop: number;
  fromPanel: boolean;
  entry: string;
  progress: number;
  atEnd: boolean;
  exact?: number;
}
let reading: Reading | undefined;

export function useArticlePosition(ref: RefObject<HTMLElement | null>, view: Experience, article?: string) {
  const restored = useRef<{article: string; from: number; to: number} | undefined>(undefined);
  useLayoutEffect(() => {
    if (!article) return;
    const el = view === 'tower' ? ref.current?.querySelector<HTMLElement>('.detail-scroll') : ref.current;
    if (!el) return;
    return () => {
      if (switching(view)?.get('article') !== article) return;
      const top = el.scrollTop;
      // On phones the heading can sit below the viewport edge by the amount
      // of scroll padding, even after an explicit jump to that heading.
      const padding = parseFloat(getComputedStyle(el).scrollPaddingTop) || 0;
      const section = sections(el).reverse().find(s => s.top <= top + padding + 1);
      if (!section) return;
      reading = {
        article, sourceTop: top, fromPanel: !!el.closest('.detail-panel'), entry: section.id,
        progress: Math.max(0, top - section.top) / Math.max(1, section.height),
        atEnd: top > 0 && top + el.clientHeight >= el.scrollHeight - 2,
        exact: restored.current?.article === article && restored.current.to === top ? restored.current.from : undefined
      };
    };
  }, [article, ref, view]);
  // The Tower dialog has measurable dimensions only after showModal().
  useEffect(() => {
    const mark = reading;
    if (!mark || mark.article !== article) return;
    const el = view === 'tower' ? ref.current?.querySelector<HTMLElement>('.detail-scroll') : ref.current;
    if (!el) return;
    const section = sections(el).find(s => s.id === mark.entry);
    if (section) {
      el.scrollTop = mark.exact ?? (mark.atEnd ? el.scrollHeight : section.top + section.height * mark.progress);
      // Coming back from STRATA always opens the Tower dialog. Its column
      // width differs from the panel, so use the section rather than pixels.
      restored.current = mark.fromPanel ? undefined : placed({article: mark.article, from: mark.sourceTop}, el);
    }
    reading = undefined;
  }, [article, ref, view]);
}

// The Tower grid can show several journeys per row. Anchor a switch to a
// visible journey, unless there is an explicit preview to take precedence.
interface LibraryPlace {
  journey?: string;
  preview: string | null;
  from: number;
  to?: number;
  exact?: number;
  sheet?: number;
}
let journey: LibraryPlace | undefined;
const scrollPort = (list: HTMLElement) => list.scrollHeight > list.clientHeight ? list : list.parentElement!;
const previewSheet = (list: HTMLElement) => list.closest('.sj-library')?.querySelector<HTMLElement>('.sj-sheet');

export function useLibraryPosition(ref: RefObject<HTMLElement | null>, view: Experience, labs = false) {
  const restored = useRef<LibraryPlace | undefined>(undefined);
  useLayoutEffect(() => {
    const list = ref.current;
    if (labs || !list) return;
    return () => {
      const next = switching(view);
      if (!next?.has('library')) return;
      const preview = next.get('preview');
      const port = scrollPort(list);
      const top = port.getBoundingClientRect().top;
      const items = preview || !port.scrollTop ? [] : Array.from(list.querySelectorAll<HTMLElement>('[data-journey]'));
      const previous = restored.current?.preview === preview ? restored.current : undefined;
      journey = {
        journey: items.find(el => el.getBoundingClientRect().bottom > top + 12)?.dataset.journey,
        preview, from: port.scrollTop,
        exact: previous?.to === port.scrollTop ? previous.from : undefined,
        sheet: previewSheet(list)?.scrollTop ?? previous?.sheet
      };
    };
  }, [labs, ref, view]);
  useEffect(() => {
    if (labs) {restored.current = undefined; return;}
    const list = ref.current;
    const mark = journey ?? restored.current;
    if (!mark || !list) return;
    const port = scrollPort(list);
    if (mark.exact !== undefined) port.scrollTop = mark.exact;
    else if (mark.journey) list.querySelector('[data-journey="' + mark.journey + '"]')?.scrollIntoView({block: 'start'});
    const sheet = previewSheet(list);
    if (sheet && mark.sheet !== undefined) sheet.scrollTop = mark.sheet;
    restored.current = placed(mark, port);
    journey = undefined;
  }, [labs, ref, view]);
}
