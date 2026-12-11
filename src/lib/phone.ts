/** True on a phone-width screen (the same 700px the phone-only styles in globals.css use). Browser only; the server says false. */
export const isPhone = () => typeof window !== 'undefined' && window.matchMedia('(max-width: 700px)').matches;
