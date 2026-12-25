/** A browser built into another app. Google refuses to sign anyone in there, so the sign-in card sends them to Safari or Chrome instead. */
export function inApp(ua: string): string | null {
  const known: [RegExp, string][] = [
    [/Barcelona/, 'Threads'], [/Instagram/, 'Instagram'], [/FBAN\/Messenger|FB_IAB\/MESSENGER/i, 'Messenger'], [/FBAN|FBAV|FB_IAB/, 'Facebook'],
    [/Zalo/i, 'Zalo'], [/musical_ly|BytedanceWebview|TikTok/i, 'TikTok'], [/MicroMessenger/, 'WeChat'], [/ Line\//, 'LINE'],
  ];
  return known.find(([re]) => re.test(ua))?.[1] ?? (/Android.*; wv\)/.test(ua) ? 'một app' : null);
}
