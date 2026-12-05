import Link from 'next/link';
import type { CSSProperties } from 'react';
import { TryIt } from './TryIt';
import './landing.css';

/** The public landing page at "/". Built from the approved canvas; the "Bắt đầu" buttons go to /login (which sends signed-in visitors on to /home). */

const IL = '/illustrations/';
const ILL = {
  idea: IL + 'man-coming-up-with-innovative-idea.svg',
  typing: IL + 'person-typing-essay-on-laptop-digital-writing-or-blogging.svg',
  rocket: IL + 'people-flying-on-a-rocket-and-reaching-stars.svg',
  charts: IL + 'hands-holding-different-charts.svg',
  letter: IL + 'woman-chasing-a-letter-with-a-scoop-net.svg',
  horn: IL + 'man-yelling-through-a-horn.svg',
  podium: IL + 'woman-answering-questions-on-a-podium.svg',
  ladder: IL + 'climbing-a-ladder-to-achieve-dreams-and-goals.svg',
  remote: IL + 'two-remote-colleagues-exchanging-documents-and-messages-online-collaboration-workflow.svg',
  lettering: IL + 'lettering-new-with-confetti-and-stars.svg',
};
const WORDMARK = '/assets/brand/wordmark.svg';

function Arrow() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
}

function StartButton({ size }: { size: 'nav' | 'hero' | 'end' }) {
  const s: CSSProperties = size === 'nav' ? { height: 40, padding: '0 18px', fontSize: 15 } : size === 'hero' ? { height: 48, padding: '0 24px', fontSize: 16 } : { height: 52, padding: '0 28px', fontSize: 17 };
  return <span className="pro-fill"><Link href="/login" className="ld-cta" style={s}>{size === 'nav' ? 'Bắt đầu' : <>Bắt đầu viết<Arrow /></>}</Link></span>;
}

function Hero() {
  const tile = (bg: string, border: string, rot: number, size: number, radius: number, shadow: string): CSSProperties => ({ width: size, height: size, borderRadius: radius, background: bg, border: '1px solid ' + border, transform: `rotate(${rot}deg)`, boxShadow: shadow });
  return (
    <>
      {/* A direct child of <main>, so the bar stays pinned all the way down the page (inside the hero it left with it). */}
      <header className="ld-nav" id="top">
        <Link href="/" aria-label="hocnoihocviet, trang chủ" style={{ display: 'flex', alignItems: 'center' }}><img src={WORDMARK} alt="Học Nói Học Viết" style={{ height: 36, width: 'auto', display: 'block' }} /></Link>
        <nav aria-label="Chính">
          <a href="#features">Tính năng</a><a href="#try">Thử ngay</a><a href="#reviews">Học viên</a><a href="#soon">Sắp ra mắt</a>
        </nav>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <Link href="/login" style={{ color: '#171717', fontSize: 15, fontWeight: 500 }}>Đăng nhập</Link>
          <StartButton size="nav" />
        </div>
      </header>

      <div className="ld-hero">
      <section className="ld-stage">
        <div className="ld-stage-bg" aria-hidden="true" />
        <div className="ld-tiles" aria-hidden="true">
          <div className="ld-tile" style={{ ['--d' as string]: '7.5s', left: 74, top: 295 } as CSSProperties}><div style={tile('#FFF7E1', '#FBE7AE', -8, 160, 26, '0 24px 40px -24px rgba(120,90,10,.45)')}><img src={ILL.idea} alt="" style={{ width: 136 }} /></div></div>
          <div className="ld-tile" style={{ ['--d' as string]: '6.8s', right: 78, top: 68 } as CSSProperties}><div style={tile('#EEF3FC', '#D3E0F5', 8, 150, 26, '0 24px 40px -24px rgba(47,98,196,.45)')}><img src={ILL.typing} alt="" style={{ width: 126 }} /></div></div>
          <div className="ld-tile" style={{ ['--d' as string]: '8.2s', right: 147, top: 530 } as CSSProperties}><div style={tile('#FFF0F5', '#FBD6E3', -10, 136, 24, '0 24px 40px -24px rgba(180,60,100,.4)')}><img src={ILL.rocket} alt="" style={{ width: 114 }} /></div></div>
        </div>

        <div className="ld-hero-in">
          <h1 className="ld-h1">
            <span>Band cao đâu cần</span>{' '}
            <span className="ld-strike">văn mẫu<svg viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden="true"><path d="M5 24C58 13 112 30 176 19s144-13 219-4" fill="none" stroke="#2F62C4" strokeWidth="7" strokeLinecap="round" /><path d="M34 33c80-9 190-2 338-7" fill="none" stroke="#2F62C4" strokeWidth="5" strokeLinecap="round" /></svg></span>
            <span>.</span><br />
            <span>Be original <span className="ld-kao">(｡•̀ᴗ-)✧</span></span>
          </h1>
          <p className="ld-lead">Tự lập luận, tự viết, tự tự tự làm mọi thứ.....với sự hỗ trợ của chúng mình hi</p>
          <div className="ld-hero-btns" style={{ position: 'relative', marginTop: 36, display: 'flex', gap: 12, alignItems: 'center' }}>
            <StartButton size="hero" />
            <Link href="/home" className="ld-ghost">Nhìn qua chút thôi... (không cần tài khoản)</Link>
            <div className="ld-hint-note" aria-hidden="true" style={{ position: 'absolute', left: -210, top: 34, display: 'flex', alignItems: 'flex-start', gap: 4 }}>
              <span className="ld-hand" style={{ fontSize: 25, transform: 'rotate(-6deg)', whiteSpace: 'nowrap', marginTop: 18 }}>viết thử ngay bên dưới</span>
              <svg width="60" height="40" viewBox="0 0 60 40" fill="none" stroke="#2F62C4" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 32C20 30 38 22 52 8" /><path d="M40 8h12v12" /></svg>
            </div>
          </div>
        </div>
      </section>
      </div>
    </>
  );
}

function Bento() {
  const step: CSSProperties = { marginLeft: 18, padding: '10px 12px', background: '#fff', border: '1px dashed #B9CBEA', borderRadius: 10, fontSize: 14, color: '#5B6170' };
  const end: CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', background: '#F7F9FD', border: '1px solid #DCE7F7', borderRadius: 10, fontSize: 14 };
  return (
    <section className="ld-sec ld-bento-sec" id="features">
      <div className="ld-wrap">
        <h2 className="ld-h2" style={{ textAlign: 'center' }}>Mọi thứ cần để lên band, in a nutshell...</h2>
        <div className="ld-bento-box">
          <div className="ld-bento">
            <article style={{ gridColumn: 'span 2', gridRow: 'span 2', padding: 28, display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', gap: 24, alignItems: 'center' }}>
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={end}><b style={{ color: '#2F62C4', fontWeight: 600 }}>Sự việc</b>Fast food outlets open near schools</div>
                  <div style={step}>Students buy burgers instead of dinner</div>
                  <div style={step}>They gain weight as teenagers</div>
                  <div style={end}><b style={{ color: '#2F62C4', fontWeight: 600 }}>Tác động</b>Public health costs rise</div>
                </div>
                <img className="ld-soon-ill" src={ILL.typing} alt="" style={{ flex: '0 0 auto', width: 190 }} />
              </div>
              <div style={{ marginTop: 'auto', paddingTop: 20 }}>
                <h3 style={{ fontSize: 24, letterSpacing: '-0.01em' }}>Luyện viết Task 2</h3>
                <p style={{ fontSize: 16, maxWidth: 440 }}>Chọn hướng bài, dựng mạch ý cho từng thân bài, rồi viết từng câu với gợi ý ngay bên cạnh, để mọi người có thể thoảaaaa sức sáng tạo :D</p>
              </div>
            </article>

            <article className="ld-small" style={{ justifyContent: 'flex-end' }}>
              <img className="ld-small-ill" src={ILL.charts} alt="" />
              <h3>Task 1</h3>
              <p>Thoảaaa sức tìm số liệu và so sánh chúng với nhau....bí thì dí chúng tôi :)</p>
            </article>

            <article className="ld-small" style={{ justifyContent: 'flex-end' }}>
              <img className="ld-small-ill" src={ILL.letter} alt="" />
              <h3>Từ vựng</h3>
              <p>Học từ vựng qua viết, qua đó nhớ lâuuuuuu hơn</p>
            </article>

            <article className="ld-small" style={{ justifyContent: 'space-between', gap: 16 }}>
              <div>
                <div style={{ fontSize: 16, lineHeight: 1.5 }}><span>While some people see</span> <span style={{ color: '#B4BAC6' }}>television as…</span></div>
                <div style={{ marginTop: 14, height: 6, background: '#EEF1F6', borderRadius: 3, overflow: 'hidden' }}><div style={{ width: '42%', height: '100%', background: '#2D881A' }} /></div>
              </div>
              <div>
                <h3>Chép mẫu</h3>
                <p>Viết lại bài luận band 8 để con số 8 trở thành của bạn, 88888888</p>
              </div>
            </article>

            <article className="ld-small" style={{ justifyContent: 'space-between', gap: 16 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ alignSelf: 'flex-end', background: '#2F62C4', color: '#fff', fontSize: 14, padding: '8px 13px', borderRadius: '12px 12px 4px 12px' }}>tác hại lâu dài</div>
                <div style={{ alignSelf: 'flex-start', background: '#F2F4F8', fontSize: 14, padding: '8px 13px', borderRadius: '12px 12px 12px 4px' }}>long-term damage</div>
              </div>
              <div>
                <h3>Dịch Việt ⇄ Anh</h3>
                <p>Nghĩ ra ý bằng tiếng Việt nhưng không biết diễn đạt bằng tiếng Anh?</p>
              </div>
            </article>

            <article className="ld-bento-wide" style={{ gridColumn: 'span 2', padding: '26px 28px', display: 'flex', gap: 28, alignItems: 'center' }}>
              <div style={{ flex: '0 0 auto', textAlign: 'center' }}>
                <div className="pro-text" style={{ fontSize: 76, fontWeight: 800, letterSpacing: '-0.04em', lineHeight: 1 }}>6.5</div>
                <div style={{ fontSize: 13, color: '#5B6170', marginTop: 4 }}>band ước tính</div>
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <h3>Sai rồi sửa, sửa và chuẩnnnn</h3>
                <p>Biết điểm, biết lỗi sai, nhưng rồi saooo :(. Rồi sửa, chúng mình sẽ giúp mọi người sửa ngay lập tức, dần dần dần dần sẽ khỏi mắc lỗi đó nữa...</p>
              </div>
            </article>

            <article className="ld-bento-wide" style={{ gridColumn: 'span 2', padding: '26px 28px', display: 'flex', gap: 24, alignItems: 'center' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <h3>Phát triển ý</h3>
                <p>Bí ý? Một câu hỏi nhỏ, gọi đúng tên khía cạnh để nghĩ: việc làm, sức khoẻ, tiền bạc, gia đình…</p>
                <div style={{ marginTop: 12, display: 'inline-block', fontSize: 14, background: '#EEF3FC', color: '#244F9F', padding: '8px 12px', borderRadius: 10 }}>Ra tù rồi thì một bạn trẻ xin việc sẽ gặp khó gì nè?</div>
              </div>
              <img className="ld-soon-ill" src={ILL.idea} alt="" style={{ flex: '0 0 auto', width: 150 }} />
            </article>

            <article className="ld-bento-wide" style={{ gridColumn: 'span 4', padding: '0 28px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24 }}>
              <h3 style={{ fontSize: 24, letterSpacing: '-0.01em' }}>Và còn nhiềuuuuu hơn thế nữa…</h3>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <span className="ld-pill" style={{ background: '#EEF3FC', color: '#244F9F' }}>Tài liệu missbacxiu</span>
                <span className="ld-pill" style={{ background: '#FFF7E1', color: '#6B4E00' }}>Bài đã viết</span>
                <span className="ld-pill" style={{ background: '#EDF7EA', color: '#22661A' }}>Mạch ý đã chứng minh</span>
              </div>
            </article>
          </div>
        </div>
      </div>
    </section>
  );
}

const REVIEW_COLORS: [string, string][] = [['#2F62C4', '#EEF3FC'], ['#D2401B', '#FFF0EB'], ['#B07A00', '#FFF7E1'], ['#2D881A', '#EDF7EA'], ['#C2477A', '#FFF0F5'], ['#2F62C4', '#EEF3FC']];
// Placeholders until the real student quotes come in.
const REVIEWS = REVIEW_COLORS.map(([color, soft], i) => ({ color, soft, ini: '?', quote: '[Lời nhận xét thật của học viên ' + (i + 1) + ': điều bạn ấy thấy khác đi khi viết]', name: '[Tên học viên]', meta: '[Trường · band trước → sau]' }));

function Testimonials() {
  return (
    <section className="ld-sec ld-rev" id="reviews">
      <div style={{ maxWidth: 1240, margin: '0 auto', padding: '0 32px', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 24, flexWrap: 'wrap' }}>
        <h2 className="ld-h2" style={{ maxWidth: 640 }}>Mọi người nói gì về chúng mình.....</h2>
        <span className="ld-hand" style={{ fontSize: 28, transform: 'rotate(-4deg)' }}>dựa trên câu chuyện có thật....</span>
      </div>
      <div className="ld-marq">
        <div className="ld-track">
          {[...REVIEWS, ...REVIEWS].map((c, i) => (
            <figure key={i} className="ld-quote" aria-hidden={i >= REVIEWS.length || undefined}>
              <div>
                <svg width="28" height="22" viewBox="0 0 28 22" aria-hidden="true"><path d="M0 22V12C0 5 4 1 11 0l1 4C8 5 6 8 6 11h5v11H0Zm16 0V12c0-7 4-11 11-12l1 4c-4 1-6 4-6 7h5v11H16Z" fill={c.color} /></svg>
                <blockquote style={{ margin: '14px 0 0', fontSize: 17, lineHeight: 1.55 }}>{c.quote}</blockquote>
              </div>
              <figcaption style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ width: 40, height: 40, borderRadius: '50%', background: c.soft, color: c.color, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, fontWeight: 700 }}>{c.ini}</span>
                <span style={{ display: 'flex', flexDirection: 'column' }}><b style={{ fontSize: 15, fontWeight: 600 }}>{c.name}</b><span style={{ fontSize: 14, color: '#5B6170' }}>{c.meta}</span></span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

const WAVE = [14, 26, 20, 32, 18, 28, 12, 24, 30, 16, 22, 14];

function Upcoming() {
  return (
    <section className="ld-sec ld-soon-sec" id="soon">
      <div className="ld-wrap">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <h2 className="ld-h2">Sắp ra mắt</h2>
          <img src={ILL.lettering} alt="" style={{ width: 92, marginTop: -10 }} />
        </div>
        <p style={{ margin: '12px 0 0', fontSize: 18, color: '#5B6170', lineHeight: 1.55, maxWidth: 560 }}>Đây là một vài dự định tiếp theo của chúng mình, chờ đón nhế...</p>

        <div className="ld-soon">
          <article style={{ gridColumn: 'span 2', background: '#EEF3FC', borderRadius: 24, padding: 32, display: 'flex', gap: 24, alignItems: 'stretch', minHeight: 340, boxSizing: 'border-box', overflow: 'hidden' }}>
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
              <h3 style={{ margin: 0, fontSize: 32, fontWeight: 800, letterSpacing: '-0.02em' }}>Học nói</h3>
              <p style={{ margin: '10px 0 24px', fontSize: 17, color: '#3D4A63', lineHeight: 1.55, maxWidth: 380 }}>Học ngữ điệu, nhịp, tốc độ,.....qua các bài nói và sửa lỗi....</p>
              <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: 14, background: '#fff', borderRadius: 14, padding: '14px 16px', maxWidth: 380 }}>
                <span style={{ width: 40, height: 40, flexShrink: 0, borderRadius: 10, background: '#2F62C4', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3" /><path d="M19 10v1a7 7 0 0 1-14 0v-1M12 18v4" /></svg></span>
                <div className="ld-wave" aria-hidden="true" style={{ display: 'flex', alignItems: 'center', gap: 4, height: 32, flex: 1 }}>
                  {WAVE.map((h, i) => <i key={i} style={{ height: h, animationDelay: i / 10 + 's' }} />)}
                </div>
                <span style={{ fontSize: 14, color: '#5B6170', fontVariantNumeric: 'tabular-nums' }}>01:24</span>
              </div>
            </div>
            <img className="ld-soon-ill" src={ILL.horn} alt="" style={{ flex: '0 0 auto', width: 300, alignSelf: 'center' }} />
          </article>

          <article style={{ background: '#FFF7E1', borderRadius: 24, padding: 28, display: 'flex', flexDirection: 'column', minHeight: 340, boxSizing: 'border-box' }}>
            <img src={ILL.podium} alt="" style={{ width: 170, alignSelf: 'center', marginTop: 24 }} />
            <h3 style={{ margin: 'auto 0 0', fontSize: 22, fontWeight: 700 }}>Gợi ý cho chúng mình nhó</h3>
          </article>
        </div>

        <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', border: '1px solid #E7EAF0', borderRadius: 16, padding: '18px 22px', background: 'rgba(255,255,255,.6)' }}>
          <span style={{ fontSize: 16 }}>Mọi ý kiến đóng góp mng hãy gửi qua đây nhe</span>
          {/* Not wired up yet: there is no feedback endpoint. */}
          <form style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <label htmlFor="ld-mail" className="ld-sr">Email của bạn</label>
            <input id="ld-mail" type="email" placeholder="email@cuaban.com" style={{ height: 40, width: 260, maxWidth: '100%', boxSizing: 'border-box', padding: '0 14px', border: '1px solid #DDE1E8', borderRadius: 10, font: 'inherit', fontSize: 15 }} />
            <button type="button" style={{ height: 40, padding: '0 18px', border: 'none', borderRadius: 10, background: '#2F62C4', color: '#fff', font: 'inherit', fontSize: 15, fontWeight: 600 }}>Gửi</button>
          </form>
        </div>
      </div>
    </section>
  );
}

function End() {
  return (
    <div className="ld-sec ld-end" id="start">
      <section className="ld-panel">
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'radial-gradient(40% 60% at 50% 110%, #FFE38A 0%, transparent 70%)' }}>
          <img className="ld-panel-ill" src={ILL.rocket} alt="" style={{ position: 'absolute', left: 78, width: 200, top: 227 }} />
          <img className="ld-panel-ill" src={ILL.ladder} alt="" style={{ position: 'absolute', left: 468, transform: 'translateX(-50%)', width: 380, top: 451 }} />
          <img className="ld-panel-ill" src={ILL.remote} alt="" style={{ position: 'absolute', width: 230, left: 984, top: 320 }} />
        </div>
        <h2 style={{ position: 'relative', margin: 0, fontSize: 80, lineHeight: 1.05, letterSpacing: '-0.04em', fontWeight: 800 }}>
          <span style={{ position: 'relative' }}>
            <span>Sooooo, cùng học nhế?</span>
            <svg className="ld-circle" viewBox="0 0 265 86" preserveAspectRatio="none" aria-hidden="true" style={{ position: 'absolute', left: 295, top: -10, width: 389, height: '120%', overflow: 'visible' }}><path d="M26.5 23.2C74.2-3.4 212-1.7 254.4 25.8c23.9 29.2-42.4 59.3-132.5 59.3C37.1 86-2.6 68.8 5.3 39.6 13.3 13.8 84.8 2.6 180.2 7.7" fill="none" stroke="#2F62C4" strokeWidth="3.5" strokeLinecap="round" /></svg>
          </span>
        </h2>
        <p style={{ position: 'relative', margin: '22px auto 0', maxWidth: 560, fontSize: 19, lineHeight: 1.55, color: '#5A4A1E' }}>Viết một chút, lập luận một chút chút, từ vựng một chút nựa là là là là....giỏi ngay :&apos;)</p>
        <div style={{ position: 'relative', marginTop: 34, display: 'inline-flex' }}><StartButton size="end" /></div>
      </section>

      <footer style={{ maxWidth: 1240, margin: '0 auto', padding: '64px 16px 40px' }}>
        <div className="ld-foot">
          <div>
            <img src={WORDMARK} alt="Học Nói Học Viết" style={{ height: 40, width: 'auto', display: 'block' }} />
            <p style={{ margin: '14px 0 0', fontSize: 15, color: '#5B6170', lineHeight: 1.55, maxWidth: 300 }}>Luyện viết IELTS bằng tiếng Việt, cho học sinh Việt.</p>
          </div>
          <nav aria-label="Học"><b>Học</b><a href="#try">Luyện viết Task 2</a><a href="#features">Task 1</a><a href="#features">Từ vựng</a><a href="#features">Chép mẫu</a></nav>
          <nav aria-label="hocnoihocviet"><b>hocnoihocviet</b><a href="#reviews">Học viên</a><a href="#soon">Sắp ra mắt</a><Link href="/login">Đăng nhập</Link></nav>
          <nav aria-label="Pháp lý"><b>Pháp lý</b><Link href="/privacy">Quyền riêng tư</Link><Link href="/terms">Điều khoản</Link></nav>
        </div>
        <div style={{ marginTop: 48, paddingTop: 20, borderTop: '1px solid #E7EAF0', fontSize: 14, color: '#5B6170' }}>© 2026 hocnoihocviet</div>
      </footer>
    </div>
  );
}

export function Landing() {
  return (
    <main className="ld" style={{ fontFamily: "'Inter Variable', Inter, system-ui, sans-serif" }}>
      <Hero />
      <TryIt />
      <Bento />
      <Testimonials />
      <Upcoming />
      <End />
    </main>
  );
}
