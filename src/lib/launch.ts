/**
 * Launch: 20:00 on 20/12/2026, Vietnam time. Before it, only accounts that already exist can use the site: everyone
 * else sees the countdown (middleware), and no new account can be created (lib/auth). At this moment both turn off by
 * themselves; nothing needs deploying.
 */
/** Master switch for the countdown gate. false = the site is open to everyone now (landing, guest mode, sign-up); true = the countdown holds it until LAUNCH_AT. */
export const COUNTDOWN_ON = false;

export const LAUNCH_AT = Date.parse('2026-12-20T20:00:00+07:00');

export const launched = (now = Date.now()) => !COUNTDOWN_ON || now >= LAUNCH_AT;
