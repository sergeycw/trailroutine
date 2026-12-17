import { XIcon } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { LabelTooltip } from '@/components/ui/tooltip';

// The card of the first visit under the top bar: how to make a route and how to open a file (spec web-client, «First
// visit card»; design first-visit-card). A press outside, a key or a file drop closes it. A wheel zoom does not: it is
// the usual first move on a map, before the visitor reads the card.
export function FirstVisitCard({ onClose, onOpenFile }: { onClose: () => void; onOpenFile: () => void }) {
    const card = useRef<HTMLElement>(null);

    useEffect(() => {
        const onAction = (event: Event) => {
            // Tab, Enter and a press inside the card are for its own buttons
            if (event.target instanceof Node && card.current?.contains(event.target)) {
                return;
            }
            onClose();
        };
        const types = ['pointerdown', 'keydown', 'drop'];
        for (const type of types) {
            window.addEventListener(type, onAction, true);
        }
        return () => {
            for (const type of types) {
                window.removeEventListener(type, onAction, true);
            }
        };
    }, [onClose]);

    return (
        <section
            ref={card}
            className="glass pointer-events-auto flex w-full items-start gap-2 rounded-xl py-2 pr-2 pl-3 text-sm"
            data-testid="first-visit-card"
            aria-label="How to start"
        >
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <p className="font-medium">Plan a route with trailroutine</p>
                <p>Find a place, press +, then click on the map.</p>
                <p className="text-muted-foreground">
                    Or drop a GPX file here, or{' '}
                    <button
                        type="button"
                        className="cursor-pointer text-primary underline underline-offset-2"
                        onClick={onOpenFile}
                    >
                        open a file
                    </button>
                    .
                </p>
            </div>
            <LabelTooltip label="Close" side="bottom">
                <Button
                    size="icon-xs"
                    variant="ghost"
                    className="touch:-my-2.5 touch:-mr-2"
                    aria-label="Close"
                    onClick={onClose}
                >
                    <XIcon className="size-4" />
                </Button>
            </LabelTooltip>
        </section>
    );
}
