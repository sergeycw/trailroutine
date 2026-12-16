import { SearchIcon } from 'lucide-react';
import { Input } from '@/components/ui/input';
import type { LayerDef } from './catalog';

// The search by layer name of All layers (LayerSwitcher) and of Configure layers

// each word of the query is in the name, in any case and order: «topo norway» finds Norway topo
export function matches(layer: LayerDef, query: string): boolean {
    const title = layer.title.toLowerCase();
    return query
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .every((word) => title.includes(word));
}

export function LayerSearch({ value, onChange }: { value: string; onChange: (query: string) => void }) {
    return (
        <div className="relative">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            {/* text-base on a phone: iOS zooms the page into a field with a smaller font */}
            <Input
                type="search"
                aria-label="Find a layer"
                placeholder="Find a layer"
                autoComplete="off"
                className="h-7 pl-7"
                value={value}
                onChange={(event) => onChange(event.target.value)}
            />
        </div>
    );
}
