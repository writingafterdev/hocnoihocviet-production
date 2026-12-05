/**
 * Launch: 20:00 on 20/12/2026, Vietnam time. Before it, only accounts that already exist can use the site: everyone
 * else sees the countdown (middleware), and no new account can be created (lib/auth). At this moment both turn off by
 * themselves; nothing needs deploying.
 */
export const LAUNCH_AT = Date.parse('2026-12-20T20:00:00+07:00');

export const launched = (now = Date.now()) => now >= LAUNCH_AT;
