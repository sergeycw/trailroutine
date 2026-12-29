import type { Track } from '@/tracks/model';

// The text of the author for the reader of the link. Its author writes it in the dialog «Share route»
export function Description({ track }: { track: Track }) {
    return track.description ? (
        <p className="shrink-0 whitespace-pre-wrap break-words text-sm leading-relaxed">{track.description}</p>
    ) : null;
}
