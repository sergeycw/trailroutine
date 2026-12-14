import { useMemo } from 'react';
import { useAppStore } from '@/state/context';
import { profileStats } from './profile';

// The ascent of the calculated elevation profile of the full track, or null. Only from a profile that is already
// calculated: a request of elevations for a label would spend the limit of the elevation API. The profile button and
// the editor row show it: with an open profile the screen has one ascent, not the number of the profile next to the
// number of the router (design live-route-stats).
export function useProfileAscent(trackId: string | null): number | null {
    const data = useAppStore((state) =>
        trackId !== null && state.profile?.trackId === trackId && state.profile.segment === null
            ? state.profileData
            : null,
    );
    return useMemo(() => {
        if (!data?.values) {
            return null;
        }
        const stats = profileStats(data.samples, data.values);
        return stats.noData ? null : stats.ascent;
    }, [data]);
}
