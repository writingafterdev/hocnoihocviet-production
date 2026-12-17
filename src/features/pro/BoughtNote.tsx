import { CONTACT_EMAIL } from '@/content/legal';

const link: React.CSSProperties = { color: '#2F62C4' };
const THREADS = 'https://www.threads.com/@hocnoihocviet';

/**
 * For someone who bought the macro document but whose account is not on the buyer list (a different email, a slip in the list).
 * `route`: on the challenge's join screen, where a buyer has a gift of their own and a person not yet recognised does not know it exists.
 */
export function BoughtNote({ route, style }: { route?: boolean; style?: React.CSSProperties }) {
  const contact = (lower: boolean) => <>{lower ? 'nhắn' : 'Nhắn'} mình qua <a href={THREADS} target="_blank" rel="noopener noreferrer" style={link}>Threads @hocnoihocviet</a> hoặc <a href={`mailto:${CONTACT_EMAIL}`} style={link}>{CONTACT_EMAIL}</a>, kèm email lúc mua nha.</>;
  if (route) {
    return (
      <div style={{ maxWidth: 520, padding: '14px 18px', borderRadius: 10, background: '#F7F9FD', border: '1px solid #DCE7F7', fontSize: 14, lineHeight: 1.6, color: '#404040', textAlign: 'left', ...style }}>
        <b style={{ color: '#171717' }}>Bạn đã mua tài liệu macro của missbacxiu từ trước hả?</b> Vậy là có một món quà riêng đang đợi bạn rùi nè (ﾉ◕ヮ◕)ﾉ*:･ﾟ✧ Chưa thấy quà thì {contact(true)} (๑˃ᴗ˂)ﻭ
      </div>
    );
  }
  return (
    <p style={{ margin: '16px auto 0', maxWidth: 440, fontSize: 13.5, lineHeight: 1.6, color: '#737373', ...style }}>
      Bạn đã mua tài liệu macro của missbacxiu mà chưa thấy mở? {contact(false)}
    </p>
  );
}
