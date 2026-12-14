// The travel time of the router as text: «~45 min», «~2 h 20 min», «~3 h». The time is an estimate of the routing
// profile, so it is rounded: to 5 minutes under an hour, to 10 minutes from an hour (design live-route-stats).
export function formatDuration(seconds: number): string {
    const minutes = seconds / 60;
    if (minutes < 57.5) {
        return `~${Math.max(5, Math.round(minutes / 5) * 5)} min`;
    }
    const total = Math.round(minutes / 10) * 10;
    const hours = Math.floor(total / 60);
    const rest = total % 60;
    return rest ? `~${hours} h ${rest} min` : `~${hours} h`;
}
