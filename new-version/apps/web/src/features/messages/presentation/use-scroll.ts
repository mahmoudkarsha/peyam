import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";

/** Nearer to the end than this, new messages keep it in view. */
const AT_END = 120;

interface Scrolling {
  /** The number of the oldest loaded message: lower means that older ones were put in front. */
  firstNumber: number | undefined;
  /** How many own messages wait: a new one is always shown. */
  waiting: number;
  onTop: () => void;
  onEnd: (isAtEnd: boolean) => void;
}

/** Rows that are drawn for the first time change the height: the end stays in view. */
function useFollowedHeight(
  content: RefObject<HTMLDivElement | null>,
  sticks: RefObject<boolean>,
  toEnd: () => void,
) {
  useEffect(() => {
    if (!content.current) return;
    const observer = new ResizeObserver(() => {
      if (sticks.current) toEnd();
    });
    observer.observe(content.current);
    return () => {
      observer.disconnect();
    };
  }, [content, sticks, toEnd]);
}

/**
 * Keeps the place while older messages come in front, and stays at the end while the person is there. Rows that are drawn
 * for the first time change the height, which the observer follows.
 */
export function useScroll({ firstNumber, waiting, onTop, onEnd }: Scrolling) {
  const box = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const sticks = useRef(true);
  const before = useRef({ height: 0, top: 0, first: firstNumber });
  const [isFar, setFar] = useState(false);

  const toEnd = useCallback(() => {
    const element = box.current;
    sticks.current = true;
    if (element) element.scrollTop = element.scrollHeight;
  }, []);

  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    const { first, height, top } = before.current;
    const grewInFront =
      first !== undefined && firstNumber !== undefined && firstNumber < first;
    if (grewInFront) element.scrollTop = top + element.scrollHeight - height;
    else if (sticks.current) element.scrollTop = element.scrollHeight;
    before.current = {
      height: element.scrollHeight,
      top: element.scrollTop,
      first: firstNumber,
    };
  });
  useEffect(() => {
    if (waiting > 0) toEnd();
  }, [waiting, toEnd]);
  useFollowedHeight(content, sticks, toEnd);

  const onScroll = () => {
    const element = box.current;
    if (!element) return;
    const { scrollHeight, scrollTop, clientHeight } = element;
    const fromEnd = scrollHeight - scrollTop - clientHeight;
    sticks.current = fromEnd < AT_END;
    before.current = {
      ...before.current,
      height: scrollHeight,
      top: scrollTop,
    };
    setFar(fromEnd > 5 * AT_END);
    if (scrollTop < AT_END) onTop();
    onEnd(sticks.current);
  };
  const leaveEnd = () => {
    sticks.current = false;
  };

  return { box, content, onScroll, toEnd, isFar, leaveEnd };
}
