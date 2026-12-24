/**
 * The `challenge_open` setting: '0' is closed, a time ("2026-12-24T13:00:00Z") is open until then and closed after it, anything else
 * (also nothing at all) is open.
 */
const isTime = (v: string | null): v is string => !!v && /^\d{4}-/.test(v);
export const openAt = (value: string | null, now: number) => (isTime(value) ? now < Date.parse(value) : value !== '0');
/** When an open challenge closes by itself, or null. */
export const closesAt = (value: string | null, now: number) => (isTime(value) && openAt(value, now) ? value : null);
