import type { ReactNode } from 'react';

/** The pictures of the writing carousel: small copies of the real screens. Beside each other on a laptop, stacked on a phone. */
const CARD = 'box-border rounded-xl border border-solid border-[#E5E5E5] bg-white';
const CRIT = { TA: ['#FADAD4', '#B33A1A'], TR: ['#FADAD4', '#B33A1A'], CC: ['#DFE9FB', '#1E4FA8'], LR: ['#DDF2E3', '#276B3E'], GRA: ['#E6DFFA', '#4B3596'] } as const;

const Crit = ({ id, children }: { id: keyof typeof CRIT; children: ReactNode }) => (
  <span className="inline-flex h-[26px] shrink-0 items-center justify-center rounded-[7px] px-[9px] text-[13px] font-semibold" style={{ background: CRIT[id][0], color: CRIT[id][1] }}>{children}</span>
);
const Btn = ({ blue, children }: { blue?: boolean; children: ReactNode }) => (
  <span className={'box-border inline-flex h-[34px] items-center justify-center whitespace-nowrap rounded-[9px] px-[13px] text-[13px] font-semibold ' + (blue ? 'bg-[#2F62C4] text-white' : 'border border-solid border-[#DCDCDC] bg-white text-ink')}>{children}</span>
);
const Num = ({ n }: { n: number }) => <span className="flex size-6 shrink-0 items-center justify-center rounded-[7px] bg-[#EEF3FC] text-[13px] font-semibold text-[#2F62C4]">{n}</span>;
const Bar = ({ w, bg }: { w: number; bg: string }) => <span className="block h-1.5 rounded-[3px]" style={{ width: w, background: bg }} />;
const Bad = ({ children }: { children: ReactNode }) => <span className="rounded bg-[#FDE9E4] px-[3px] py-px text-[#B33A1A] line-through">{children}</span>;
const Good = ({ children }: { children: ReactNode }) => <span className="rounded bg-[#E3F4E0] px-[3px] py-px text-[#256F16]">{children}</span>;

const Steps = ({ words }: { words: number }) => {
  const steps: [string, ReactNode][] = [
    ['Viết bài', <span key="0" className="text-[15px] font-semibold text-ink">{words} từ</span>],
    ['AI chấm', <span key="1" className="text-[26px] font-bold text-[#2F62C4]">5.5</span>],
    ['Tự sửa', <span key="2" className="flex flex-col gap-[7px]"><Bar w={66} bg="#F3B5A6" /><Bar w={78} bg="#8FCB82" /><Bar w={54} bg="#8FCB82" /></span>],
    ['Chấm lại', <span key="3" className="text-[26px] font-bold text-[#2D881A]">6.5</span>],
  ];
  return (
    <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:items-center sm:gap-2">
      {steps.map(([name, peek], i) => (
        <div key={name} className="contents">
          {i > 0 && <svg width="18" height="12" viewBox="0 0 18 12" fill="none" className="hidden shrink-0 sm:block"><path d="M1 6h15M11.5 1.5 16 6l-4.5 4.5" stroke="#77A1DD" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>}
          <div className={CARD + ' flex h-[58px] items-center gap-3 px-4 sm:h-[150px] sm:w-[138px] sm:flex-col sm:items-stretch sm:p-3.5'}>
            <span className="flex flex-1 items-center gap-3 text-[15px] font-semibold text-ink sm:flex-none sm:gap-2 sm:text-[14.5px]"><Num n={i + 1} />{name}</span>
            <span className="flex items-center justify-center sm:flex-1">{peek}</span>
          </div>
        </div>
      ))}
    </div>
  );
};
export const FourSteps = () => <Steps words={271} />;

export function WriteIt() {
  return (
    <div className={CARD + ' w-full p-4 sm:w-[560px] sm:p-5'}>
      <div className="mb-3.5 flex items-center gap-2.5"><span className="flex-1 text-[13px] text-[#737373]">Số từ: <b className="text-[#2D881A]">271</b> / 250</span><Btn>Dịch</Btn><Btn blue>Nộp bài</Btn></div>
      <div className="rounded-[10px] border border-solid border-[#E5E5E5] p-3.5 text-[14.5px] leading-[1.7] text-[#262626]">Nowadays, fast food is very popular in many country. Some people think government should make more strict rules for fast food to make people healthy. I agree with this opinion because of two reason.</div>
    </div>
  );
}

export function Scores() {
  const rows = [['TR', '6', 'Trả lời đúng và đủ đề'], ['CC', '6', 'Câu và đoạn nối với nhau rõ'], ['LR', '5', 'Từ vựng'], ['GRA', '5', 'Ngữ pháp']] as const;
  return (
    <div className={CARD + ' flex w-full flex-col gap-5 p-5 sm:w-[540px] sm:flex-row sm:items-center sm:gap-10 sm:px-[30px] sm:py-[26px]'}>
      <span className="text-[52px] font-bold leading-none tracking-[-.02em] text-[#2F62C4] sm:text-[76px]">5.5</span>
      <span className="flex flex-col gap-3">
        {rows.map(([id, v, what]) => <span key={id} className="flex items-center gap-3 text-[14.5px] text-ink"><span className="flex w-[66px] shrink-0"><Crit id={id}>{id} {v}</Crit></span>{what}</span>)}
      </span>
    </div>
  );
}

/** The student's text beside (on a phone, above) one comment. */
const Pair = ({ text, title, why, children }: { text: ReactNode; title: string; why: string; children: ReactNode }) => (
  <div className="flex w-full flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3.5">
    <div className={CARD + ' px-4 py-3.5 text-sm leading-[1.75] text-[#262626] sm:w-[300px] sm:shrink-0'}>{text}</div>
    <div className="box-border min-w-0 flex-1 rounded-xl border border-solid border-[#2F62C4] bg-white p-3.5">
      <div className="text-sm font-semibold leading-[1.45] text-ink">{title}</div>
      <div className="mt-[5px] text-[13.5px] leading-[1.55] text-[#404040]">{why}</div>
      {children}
    </div>
  </div>
);
const Wide = ({ children }: { children: ReactNode }) => <span className="hidden sm:inline">{children}</span>;

export function FixIdeas() {
  return (
    <Pair title="Chưa rõ luật nào làm trẻ em ăn rau nhiều hơn" why="Bạn chưa nói luật đó cấm việc gì, nên người đọc chưa hiểu vì sao."
      text={<><Wide>Their parents are busy so they give money for them to buy food. </Wide><span className="rounded bg-[#FDDDD5] px-0.5 py-px">If government have strict rules, the children will eat more vegetable at home.</span><Wide> This is good for them.</Wide></>}>
      <div className="mt-2.5 rounded-[9px] border border-solid border-[#77A1DD] px-[11px] py-[9px] text-[13.5px] text-[#8A8A8A]">Gõ câu thay…</div>
      <div className="mt-2.5 flex justify-between"><Btn>Gợi ý</Btn><Btn blue>Kiểm tra</Btn></div>
    </Pair>
  );
}

export function FixWords() {
  const words = ['F***', 'f***', 'i*', 'n**', 'v***', 'p******', 'i*', 'm***', 'c********.'];
  return (
    <Pair title="“many country” phải là số nhiều" why="Sau “many” là danh từ số nhiều nha."
      text={<><Bad>Nowadays, fast food is very popular in many country.</Bad><Wide> Some people think government should make more strict rules for fast food to make people healthy.</Wide></>}>
      <div className="mt-3 rounded-[10px] bg-[#F7F9FD] p-3">
        <div className="mb-[9px] text-sm font-semibold leading-normal text-ink">Giờ đồ ăn nhanh rất phổ biến ở nhiều nước.</div>
        <div className="flex flex-wrap gap-[5px]">{words.map((w, i) => <span key={i} className="rounded-[7px] border border-solid border-[#DCDCDC] bg-white px-2 py-1 text-[13.5px] text-[#737373]">{w}</span>)}</div>
      </div>
    </Pair>
  );
}

export function NewScore() {
  return (
    <div className={CARD + ' w-full p-[18px] sm:w-[560px] sm:p-6'}>
      <div className="flex flex-wrap items-center gap-3 sm:gap-4">
        <span className="text-[34px] font-bold leading-none text-[#A3A3A3] sm:text-[40px]">5.5</span>
        <svg width="26" height="14" viewBox="0 0 26 14" fill="none"><path d="M1 7h23M18.5 1.5 24 7l-5.5 5.5" stroke="#A3A3A3" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        <span className="text-[52px] font-bold leading-none tracking-[-.02em] text-[#2F62C4] sm:text-[64px]">6.5</span>
        <span className="flex basis-full gap-1.5 sm:ml-auto sm:basis-auto"><Crit id="TR">TR 7 ↑</Crit><Crit id="CC">CC 7 ↑</Crit><Crit id="LR">LR 6 ↑</Crit><Crit id="GRA">GRA 6 ↑</Crit></span>
      </div>
      <div className="mt-[18px] border-0 border-t border-solid border-[#EDEDED] pt-4 text-[14.5px] leading-[1.9]"><Bad>Nowadays, fast food is very popular in many country.</Bad> <Good>Fast food is now very popular in many countries.</Good></div>
    </div>
  );
}

/* The same six pictures for Task 1: a chart and a report in place of an essay. */
export const FourStepsT1 = () => <Steps words={168} />;

/** A small bar chart: three years, two items. */
const MiniChart = () => (
  <svg viewBox="0 0 120 80" className="h-[88px] w-full shrink-0 sm:h-[150px] sm:w-[170px]" aria-hidden="true">
    <path d="M6 4v68h110" stroke="#D4D4D4" fill="none" />
    {([[16, 40], [30, 54], [52, 30], [66, 46], [88, 16], [102, 36]] as const).map(([x, y], i) => <rect key={x} x={x} y={y} width="12" height={72 - y} rx="2" fill={i % 2 ? '#FF5C33' : '#2F62C4'} />)}
  </svg>
);

export function WriteItT1() {
  return (
    <div className={CARD + ' flex w-full flex-col gap-3 p-4 sm:w-[600px] sm:flex-row sm:items-center sm:gap-5 sm:p-5'}>
      <MiniChart />
      <div className="min-w-0 flex-1">
        <div className="mb-3 flex items-center gap-2.5"><span className="flex-1 text-[13px] text-[#737373]">Số từ: <b className="text-[#2D881A]">168</b> / 150</span><Btn blue>Nộp bài</Btn></div>
        <div className="rounded-[10px] border border-solid border-[#E5E5E5] p-3 text-[14px] leading-[1.7] text-[#262626]">The chart show how many people used two types of transport. Overall, both of them was increase from 2000 to 2020.</div>
      </div>
    </div>
  );
}

export function ScoresT1() {
  const rows = [['TA', '6', 'Đúng số liệu, đủ điểm chính'], ['CC', '6', 'Câu và đoạn nối với nhau rõ'], ['LR', '5', 'Từ vựng'], ['GRA', '5', 'Ngữ pháp']] as const;
  return (
    <div className={CARD + ' flex w-full flex-col gap-5 p-5 sm:w-[540px] sm:flex-row sm:items-center sm:gap-10 sm:px-[30px] sm:py-[26px]'}>
      <span className="text-[52px] font-bold leading-none tracking-[-.02em] text-[#2F62C4] sm:text-[76px]">5.5</span>
      <span className="flex flex-col gap-3">
        {rows.map(([id, v, what]) => <span key={id} className="flex items-center gap-3 text-[14.5px] text-ink"><span className="flex w-[66px] shrink-0"><Crit id={id}>{id} {v}</Crit></span>{what}</span>)}
      </span>
    </div>
  );
}

export function FixIdeasT1() {
  return (
    <Pair title="Số năm 2020 chưa đúng biểu đồ" why="Cột năm 2020 chỉ tới 40%, viết 60% là người đọc hiểu sai mức tăng."
      text={<><Wide>In 2000, 20% of people went by bus. </Wide><span className="rounded bg-[#FDDDD5] px-0.5 py-px">By 2020, this figure had risen to 60%.</span><Wide> Trains were less popular.</Wide></>}>
      <div className="mt-2.5 rounded-[9px] border border-solid border-[#77A1DD] px-[11px] py-[9px] text-[13.5px] text-[#8A8A8A]">Gõ câu thay…</div>
      <div className="mt-2.5 flex justify-between"><Btn>Gợi ý</Btn><Btn blue>Kiểm tra</Btn></div>
    </Pair>
  );
}

export function FixWordsT1() {
  const words = ['B***', 'f******', 'r***', 'b******', '2000', 'a**', '2020.'];
  return (
    <Pair title="“was increase” sai dạng động từ" why="Sau “was” không dùng động từ nguyên mẫu được nha."
      text={<><Wide>The chart show how many people used two types of transport. </Wide><Bad>Overall, both of them was increase from 2000 to 2020.</Bad></>}>
      <div className="mt-3 rounded-[10px] bg-[#F7F9FD] p-3">
        <div className="mb-[9px] text-sm font-semibold leading-normal text-ink">Nhìn chung, cả hai đều tăng từ 2000 đến 2020.</div>
        <div className="flex flex-wrap gap-[5px]">{words.map((w, i) => <span key={i} className="rounded-[7px] border border-solid border-[#DCDCDC] bg-white px-2 py-1 text-[13.5px] text-[#737373]">{w}</span>)}</div>
      </div>
    </Pair>
  );
}

export function NewScoreT1() {
  return (
    <div className={CARD + ' w-full p-[18px] sm:w-[560px] sm:p-6'}>
      <div className="flex flex-wrap items-center gap-3 sm:gap-4">
        <span className="text-[34px] font-bold leading-none text-[#A3A3A3] sm:text-[40px]">5.5</span>
        <svg width="26" height="14" viewBox="0 0 26 14" fill="none"><path d="M1 7h23M18.5 1.5 24 7l-5.5 5.5" stroke="#A3A3A3" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        <span className="text-[52px] font-bold leading-none tracking-[-.02em] text-[#2F62C4] sm:text-[64px]">6.5</span>
        <span className="flex basis-full gap-1.5 sm:ml-auto sm:basis-auto"><Crit id="TA">TA 7 ↑</Crit><Crit id="CC">CC 7 ↑</Crit><Crit id="LR">LR 6 ↑</Crit><Crit id="GRA">GRA 6 ↑</Crit></span>
      </div>
      <div className="mt-[18px] border-0 border-t border-solid border-[#EDEDED] pt-4 text-[14.5px] leading-[1.9]"><Bad>Overall, both of them was increase from 2000 to 2020.</Bad> <Good>Overall, both figures rose between 2000 and 2020.</Good></div>
    </div>
  );
}
