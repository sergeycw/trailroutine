import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

// The name of a file can be a long text without spaces. Two lines keep the numbers and the photos in sight, and a press
// on a cut name shows all of it. A name that fits is plain text: a button without an effect only stops the keyboard.

const LINES = 2;

export function RouteTitle({ name }: { name: string }) {
    const heading = useRef<HTMLHeadingElement>(null);
    const text = useRef<HTMLSpanElement>(null);
    const [cut, setCut] = useState(false);
    const [open, setOpen] = useState(false);
    // the button or the row that opened the page is not on the screen any more: a keyboard goes on from the page
    useEffect(() => heading.current?.focus({ preventScroll: true }), []);
    // biome-ignore lint/correctness/useExhaustiveDependencies: another name has another number of lines
    useLayoutEffect(() => {
        const element = heading.current;
        if (!element) {
            return;
        }
        const measure = () => {
            if (text.current) {
                // the height of the full text, also while two lines of it show; half a line is for the rounding
                const line = Number.parseFloat(getComputedStyle(text.current).lineHeight);
                setCut(text.current.scrollHeight > line * (LINES + 0.5));
            }
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        return () => observer.disconnect();
    }, [name]);

    const content = (
        <span ref={text} className={cn('wrap-anywhere', open && cut ? 'block' : 'line-clamp-2')}>
            {name}
        </span>
    );
    const onClick = () => {
        // the end of a selection with the mouse is a click too, and the user wants to copy the name
        const selection = window.getSelection();
        if (selection?.isCollapsed === false && text.current && selection.containsNode(text.current, true)) {
            return;
        }
        setOpen(!open);
    };
    return (
        <h2
            ref={heading}
            tabIndex={-1}
            className="shrink-0 font-heading font-medium text-xl leading-tight outline-none"
        >
            {cut ? (
                <button
                    type="button"
                    aria-expanded={open}
                    className="block w-full cursor-pointer select-text rounded-[4px] text-left outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
                    onClick={onClick}
                >
                    {content}
                </button>
            ) : (
                content
            )}
        </h2>
    );
}
