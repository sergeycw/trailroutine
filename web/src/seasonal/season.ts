// The New Year season of the snow (owner 2026-12-20): from December 20 to January 7 (Orthodox Christmas), in the
// local time of the user. Out of the season the snow does not start, so a forgotten removal does not bring snow
// in summer.
export function isSnowSeason(date: Date): boolean {
    const month = date.getMonth();
    const day = date.getDate();
    if (month === 11) return day >= 20;
    if (month === 0) return day <= 7;
    return false;
}
