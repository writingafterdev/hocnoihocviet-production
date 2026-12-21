import type { ReactNode } from 'react';

const ILL = '/illustrations/';
const SHOT = '/pricing/';

/** A screenshot of the real app with numbered pins (left and top in %). */
function Shot({ src, alt, pins }: { src: string; alt: string; pins?: [number, number][] }) {
  return (
    <div className="pt-fr">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={SHOT + src} alt={alt} loading="lazy" />
      {pins?.map(([l, t], i) => <span key={i} className="pt-pin" style={{ left: l + '%', top: t + '%' }}>{i + 1}</span>)}
    </div>
  );
}
const Legend = ({ items }: { items: string[] }) => <div className="pt-legend">{items.map((x, i) => <span key={i} className="pt-lg"><i>{i + 1}</i>{x}</span>)}</div>;
const Head = ({ art, bg, title, children }: { art: string; bg: string; title: string; children?: ReactNode }) => (
  <div className="pt-head">
    <div className="pt-art" style={{ background: bg }}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={ILL + art + '.svg'} alt="" loading="lazy" /></div>
    <div className="pt-txt"><h3>{title}</h3>{children && <p>{children}</p>}</div>
  </div>
);
const Tag = ({ c, bg, children }: { c: string; bg: string; children: ReactNode }) => <span className="pt-tag" style={{ color: c, background: bg }}>{children}</span>;

const TR: [string, string, string, string, string][] = [
  ['Trả lời đúng đề', 'Bài trả lời đủ mọi phần của đề chưa, kể cả những chữ như all, only, most.', 'TR', '#FADAD4', '#B33A1A'],
  ['Lỗ hổng lập luận', 'Chỗ nào người đọc sẽ hỏi lại: lý do, ví dụ và so sánh có khớp nhau không.', 'TR', '#FADAD4', '#B33A1A'],
  ['Phát triển ý', 'Ý có đi trọn từ nguyên nhân tới kết quả chưa.', 'TR', '#FADAD4', '#B33A1A'],
  ['Mạch lạc', 'Thứ tự ý, từ nối và từ thay thế trong từng đoạn.', 'CC', '#DFE9FB', '#1E4FA8'],
  ['Từ vựng và ngữ pháp', 'Lỗi thật được sửa trước, rồi nâng cấp từng chỗ.', 'LR GRA', '#DDF2E3', '#276B3E'],
];

/** "Có gì": a tour of Pro with real screenshots, between the price cards and the comparison table. */
export function ProTour() {
  return (
    <section className="pt" aria-label="Có gì trong Pro">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="pt-deco a" src={ILL + 'finish-flag-in-a-hand-1.svg'} alt="" loading="lazy" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="pt-deco b" src={ILL + 'people-flying-on-a-rocket-and-reaching-stars.svg'} alt="" loading="lazy" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="pt-deco c" src={ILL + 'man-coming-up-with-innovative-idea.svg'} alt="" loading="lazy" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="pt-deco d" src={ILL + 'person-with-archery-bow-hitting-bullseye.svg'} alt="" loading="lazy" />

      <div className="pt-title">
        <span className="pt-logo">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/assets/brand/wordmark.svg" alt="hocnoihocviet" /><span className="pr-badge">PRO</span></span>
        <h2>Có gìiiii?</h2>
      </div>

      <div className="pt-sec">
        <Head art="man-sitting-on-question-mark-and-thinking" bg="#FFF4D6" title="Đề ra rồi, mà bạn nhìn hoài vẫn chưa biết viết gì (╥﹏╥)">không vấn đề chi, khi ta đã có tài liệu để có thêm nhiều kiến thức xã hội hơnnnnnn</Head>
        <Shot src="doc.jpg" alt="Trang tài liệu với sơ đồ macro Nghèo đói và bất bình đẳng" pins={[[83.5, 9.4], [57.2, 68]]} />
        <Legend items={['Bật tiếng Việt khi cần', 'Mạch ý đi từ nguyên nhân tới kết quả']} />
      </div>

      <div className="pt-sec">
        <Head art="creative-process-frustration-and-idea-rejection-throwing-papers-in-a-trashcan-deleting-everything" bg="#EEF3FC" title="Bạn bắt tay viết, viết xong mới thấy lạc hướng, bỏ đi làm lại (︶︹︺)">Chớ lo chi khi đã có guided writing giúp bạn hệ thống hoá các hướng đi phổ biến nhất trong mọiiiiii bàiiiii</Head>
        <div className="pt-two">
          <div className="pt-col a">
            <b>Chọn hướng bài</b>
            <Shot src="direction.jpg" alt="Chọn hướng bài: phản đối, đồng ý hoặc cân bằng" pins={[[46.9, 32.8], [46.9, 42.9]]} />
            <Legend items={['Chọn hướng: phản đối, đồng ý hay cân bằng', 'Mỗi thân bài làm gì, viết bằng chính đề của bạn']} />
          </div>
          <div className="pt-col b">
            <b>Dựng mạch ý</b>
            <Shot src="chains.jpg" alt="Dựng mạch ý: sự việc, các bước ở giữa, tác động và kết luận" pins={[[39.4, 47.2], [94.3, 70.8]]} />
            <Legend items={['Mắc quá t-t-thì bấm Gợi ý', 'Kết luận có sẵn từ hướng bài, bạn điền các bước ở giữa']} />
          </div>
        </div>
      </div>

      <div className="pt-sec">
        <Head art="sad-woman-with-rain-cloud" bg="#FFE9F1" title="Nhưng...bạn nộp bài rồi mà band đứng yên và chẳng biết sai ở đâu (╥﹏╥)">No worries, chúng tớ sẽ giúp bạn có góc nhìn của giám khảo qua việc thực hành. Mỗi bài sẽ được chia thành 5 tầng lỗi, từ trả lời đúng đề tới từ vựng và ngữ pháp. Qua việc viết và sửa theo 5 tầng lỗi này, lần sau mọi người sẽ tránh được dễ dànggggg</Head>
        <div className="pt-two">
          <ol className="pt-layers">
            {TR.map(([name, text, crit, bg, c], i) => (
              <li key={name}>
                <span className="pt-num" style={{ background: bg, color: c }}>{i + 1}</span>
                <div><div className="pt-ltop"><b>{name}</b><span>{crit.split(' ').map((k) => <Tag key={k} c={c} bg={bg}>{k}</Tag>)}</span></div><p>{text}</p></div>
              </li>
            ))}
          </ol>
          <div className="pt-col r">
            <Shot src="result.jpg" alt="Kết quả chấm: band 8.0 và các tab TR, CC, LR và GRA" pins={[[77.5, 15.1], [96.1, 17.5], [94.4, 67.7]]} />
            <Legend items={['Band tổng của bài', 'Mỗi tab là một nhóm tầng', 'Những thứ cần nhớ cho bài sau']} />
          </div>
        </div>
      </div>

      <div className="pt-sec">
        <Head art="struggling-with-workload-and-working-long-hours" bg="#FFF4D6" title="Cả trăm nhận xét đổ xuống, đủ mọi tiêu chí, bạn không biết sửa từ đâu">Đừng sửa hết một lượt rùi không đọng lại được gì. Chúng tớ chia các lỗi ra từng tầng một, bạn chỉ phải lo một thứ trước, xong mới sang thứ sau. Đầu óc đỡ rối, bài tốt lên dần theo thời gian..... (๑˃ᴗ˂)ﻭ</Head>
        <div className="pt-four">
          {([
            ['card-tr.jpg', 'Tab TR với ba tầng đã xong', <Tag key="a" c="#B33A1A" bg="#FADAD4">TR</Tag>, 'Tầng 1 đến 3'],
            ['card-tr-open.jpg', 'Một nhận xét đã sửa, câu cũ và câu mới', <Tag key="b" c="#B33A1A" bg="#FADAD4">TR</Tag>, 'Mở từng nhận xét'],
            ['card-cc.jpg', 'Tab CC với tầng Mạch lạc', <Tag key="c" c="#1E4FA8" bg="#DFE9FB">CC</Tag>, 'Tầng 4'],
            ['card-lrgra.jpg', 'Tab LR và GRA với tầng Từ vựng và ngữ pháp', <span key="d" style={{ display: 'inline-flex', gap: 4 }}><Tag c="#276B3E" bg="#DDF2E3">LR</Tag><Tag c="#4B3596" bg="#E6DFFA">GRA</Tag></span>, 'Tầng 5'],
          ] as [string, string, ReactNode, string][]).map(([src, alt, tag, label]) => (
            <div key={src} className="pt-cell"><div className="pt-cap">{tag}{label}</div><Shot src={src} alt={alt} /></div>
          ))}
        </div>
      </div>

      <div className="pt-sec">
        <Head art="person-in-a-star-costume-running-happily-success-outstanding-employee-reward" bg="#E4F3DD" title="Rồi một ngày bạn mở bài ra và thấy band 8.0 (ﾉ◕ヮ◕)ﾉ*:･ﾟ✧">So sánh bài đầu và bài đã sửa, thấy rõ mình đã đổi gì. Bấm vào câu được sửa để xem sửa gì và vì sao.</Head>
        <div className="pt-band">
          <div className="pt-bandnum">
            <div className="pt-nums"><span className="from">5.5</span><span className="arrow">→</span><span className="pro-text">8.0</span></div>
            <p>Một bài mẫu, sửa theo 5 tầng.</p>
          </div>
          <Shot src="compare.jpg" alt="So sánh hai bản: bài ban đầu band 5.5 và bài đã sửa band 8.0" />
        </div>
      </div>

      <div className="pt-sec">
        <h3 className="pt-more">Và còn nhiều thứ nữa nè (ﾉ◕ヮ◕)ﾉ*:･ﾟ✧</h3>
        <div className="pt-two even">
          <div className="pt-col">
            <b className="pt-big">Muốn hiểu người viết giỏi nghĩ gì? Chép sample của họ ٩(◕‿◕)۶</b>
            <Shot src="copy.jpg" alt="Chép sample: câu tiếng Việt, các từ gợi ý và bài mẫu hiện dần" />
          </div>
          <div className="pt-col">
            <b className="pt-big">Task 1: nhìn biểu đồ mà không biết lấy gì ra viết? <span className="pt-soon">Sắp có</span></b>
            <p className="pt-p">Khó nhất của Task 1 là không hiểu biểu đồ đang nói gì, không biết nhặt ý nào. Chúng mình sẽ dẫn bạn đi từng nhóm, rùi để bạn tự chỉ ra ý chính, rồi mới chia đoạn và viết. (chờ chút thôiiii)</p>
            <Shot src="task1.jpg" alt="Task 1: biểu đồ đường và các ý chính đã nhặt" />
          </div>
        </div>
        <div className="pt-speak">
          <div className="pt-art" style={{ background: '#EEF3FC' }}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={ILL + 'earth-with-chat-bubbles-for-global-communication.svg'} alt="" loading="lazy" /></div>
          <div><b>Còn Speaking thì bạn đợi mình xíu nha (¬‿¬)</b> <span className="pt-soon">Sắp có</span><p>Mình đang làm. Xong là báo bạn liền.</p></div>
        </div>
      </div>
    </section>
  );
}
