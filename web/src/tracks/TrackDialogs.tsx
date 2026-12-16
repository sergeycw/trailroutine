import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useAppStore } from '@/state/context';
import { useTrackActions } from './actions-context';
import type { Track } from './model';

export function RenameTrackDialog({ track, onClose }: { track: Track; onClose: () => void }) {
    const actions = useTrackActions();
    const [name, setName] = useState(track.name);

    function submit() {
        actions.rename(track, name);
        onClose();
    }

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Rename track</DialogTitle>
                </DialogHeader>
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        submit();
                    }}
                >
                    <Input aria-label="Track name" value={name} onChange={(event) => setName(event.target.value)} />
                </form>
                <DialogFooter>
                    <Button variant="outline" onClick={onClose}>
                        Cancel
                    </Button>
                    <Button onClick={submit}>Save</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

// Text that could not go to the clipboard: a link to tracks (design add-web-tracks, «Ссылка — после ответа хранилища»),
// point coordinates (design add-web-line-tools, «Точки трека»)
export function CopyFallbackDialog() {
    const fallback = useAppStore((state) => state.copyFallback);
    const setCopyFallback = useAppStore((state) => state.setCopyFallback);
    const [copied, setCopied] = useState(false);

    function close() {
        setCopyFallback(null);
        setCopied(false);
    }

    return (
        <Dialog open={fallback !== null} onOpenChange={(open) => !open && close()}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{fallback?.title}</DialogTitle>
                </DialogHeader>
                <Input
                    readOnly
                    aria-label={fallback?.title}
                    value={fallback?.text ?? ''}
                    onFocus={(event) => event.target.select()}
                />
                <DialogFooter>
                    <Button
                        onClick={() => {
                            navigator.clipboard.writeText(fallback?.text ?? '').then(
                                () => setCopied(true),
                                () => {},
                            );
                        }}
                    >
                        {copied ? 'Copied' : 'Copy'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
