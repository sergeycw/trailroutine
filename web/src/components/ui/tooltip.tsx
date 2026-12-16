import { Tooltip as TooltipPrimitive } from '@base-ui/react/tooltip';
import { cn } from 'cn';
import type { ReactElement } from 'react';

// The name of an icon button in a glass label (design layers-one-list): it comes 150 ms after the pointer, a system
// title comes after about a second. The label is only for the eye: the button keeps its aria-label and has no title,
// else both labels show. Touch has no hover, and Base UI opens no tooltip there
const DELAY_MS = 150;

interface LabelTooltipProps {
    label: string;
    // the button: Base UI puts the handlers of the trigger on it
    children: ReactElement;
    side?: TooltipPrimitive.Positioner.Props['side'];
    className?: string;
}

export function LabelTooltip({ label, children, side = 'left', className }: LabelTooltipProps) {
    return (
        <TooltipPrimitive.Root disableHoverablePopup>
            <TooltipPrimitive.Trigger delay={DELAY_MS} render={children} />
            <TooltipPrimitive.Portal>
                {/* the label lets the pointer through: the map under it gets the clicks */}
                <TooltipPrimitive.Positioner side={side} sideOffset={8} className="pointer-events-none isolate z-50">
                    <TooltipPrimitive.Popup
                        className={cn(
                            'glass whitespace-nowrap rounded-md px-2 py-0.5 text-foreground text-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 duration-100',
                            className,
                        )}
                    >
                        {label}
                    </TooltipPrimitive.Popup>
                </TooltipPrimitive.Positioner>
            </TooltipPrimitive.Portal>
        </TooltipPrimitive.Root>
    );
}
