/**
 * Vocabulary sets. MOCK: hand-written topics and pre-written practice paragraphs. In production,
 * sets are imported and paragraphs are generated on demand from the phrases the student ticks.
 */
import type { GuidedSample } from '../task2/guided/data';
import T2_BANK from './bank/task2.json';

export interface VocabItem {
  en: string;
  ipa: string;
  pos: string;
  vi: string;
  /** "Hiểu sâu": usage notes in Vietnamese. */
  deep: string;
  colls: string[];
  ex: string[];
}

export interface VocabTopic {
  id: string;
  /** "Chung": words for any essay (Task 2) or any chart (Task 1), shown first. */
  general?: boolean;
  name: string;
  vi: string;
  ill?: string;
  items: VocabItem[];
  samples: GuidedSample[];
}

export type SkillIcon = 'pen' | 'chart' | 'message';

export interface VocabSkill {
  id: 'task2' | 'task1';
  pillar: string;
  soft: string;
  ill: string;
  icon: SkillIcon;
  eyebrow: string;
  title: string;
  desc: string;
  topics: VocabTopic[];
}

const vbMk = (en: string, ipa: string, pos: string, vi: string, deep: string, colls: string[], ex: string[]): VocabItem => ({ en, ipa, pos, vi, deep, colls, ex });

const VB_T2_TOPICS: VocabTopic[] = [
  {
    id: 'education', name: 'Education', vi: 'Giáo dục', ill: 'il-study',
    items: T2_BANK.education,
    samples: [],
  },
  {
    id: 'environment', name: 'Environment', vi: 'Môi trường', ill: 'il-knowledge',
    items: [
      vbMk('take drastic measures', '/teɪk ˈdræstɪk ˈmeʒəz/', 'verb phrase', 'có biện pháp mạnh', 'Drastic = mạnh tay, quyết liệt. Measures luôn ở số nhiều trong cụm này. Gần nghĩa: take decisive action.', ['take drastic measures to', 'drastic action', 'drastic cuts'], ['Governments must take drastic measures to cut pollution.', 'Without drastic action, cities will become unliveable.']),
      vbMk('carbon emissions', '/ˈkɑːbən iˈmɪʃnz/', 'noun', 'lượng khí thải carbon', 'Emissions thường số nhiều. Động từ hay đi kèm: cut, reduce, curb. Liên quan: carbon footprint (dấu chân carbon của một người hay một sản phẩm).', ['cut carbon emissions', 'curb emissions', 'carbon footprint'], ['Factories must cut carbon emissions by half.', 'Flying is a major source of carbon emissions.']),
      vbMk('renewable energy', '/rɪˈnjuːəbl ˈenədʒi/', 'noun', 'năng lượng tái tạo', 'Năng lượng từ nguồn không cạn: gió, mặt trời, nước. Viết ngắn: renewables. Đối lập với fossil fuels.', ['invest in renewable energy', 'renewable energy sources', 'switch to renewables'], ['Many countries are investing heavily in renewable energy.', 'Renewable energy sources are becoming cheaper every year.']),
      vbMk('public transport', '/ˌpʌblɪk ˈtrænspɔːt/', 'noun', 'giao thông công cộng', 'Tiếng Anh–Anh; tiếng Anh–Mỹ là public transportation. Danh từ không đếm được: không viết "a public transport".', ['use public transport', 'rely on public transport', 'a public transport network'], ['Cheap public transport encourages people to leave their cars at home.', 'Rural areas often lack reliable public transport.']),
      vbMk('single-use plastic', '/ˌsɪŋɡl juːs ˈplæstɪk/', 'noun', 'nhựa dùng một lần', 'Túi, ống hút, chai dùng một lần rồi bỏ. Có gạch nối giữa single và use.', ['ban single-use plastic', 'cut down on single-use plastic'], ['Several countries have banned single-use plastic bags.', 'Supermarkets can cut down on single-use plastic packaging.']),
      vbMk('raise awareness', '/reɪz əˈweənəs/', 'verb phrase', 'nâng cao nhận thức', 'Đi với of hoặc about. Raise tự nhiên hơn increase trong cụm này.', ['raise awareness of', 'raise public awareness', 'an awareness campaign'], ['Campaigns can raise awareness of the dangers of air pollution.', 'Schools play a key role in raising public awareness.']),
      vbMk('environmentally friendly', '/ɪnˌvaɪrənˈmentəli ˈfrendli/', 'adjective', 'thân thiện với môi trường', 'Gần nghĩa: eco-friendly, green. Đứng trước danh từ: environmentally friendly products.', ['environmentally friendly products', 'an environmentally friendly alternative'], ['Consumers increasingly choose environmentally friendly products.', 'Cycling is an environmentally friendly way to commute.']),
      vbMk('long-term consequences', '/ˌlɒŋ ˈtɜːm ˈkɒnsɪkwənsɪz/', 'noun phrase', 'hậu quả lâu dài', 'Hợp với lập luận Dài hạn: cái giá không thấy ngay mà tích tụ dần. Thường đi với have hoặc serious.', ['have long-term consequences', 'serious long-term consequences'], ['Deforestation has serious long-term consequences for the climate.', 'Few people consider the long-term consequences of fast fashion.']),
    ],
    samples: [
      {
        id: 'env-1',
        prompt: 'Some people believe that individuals can do little to improve the environment and that only governments and large companies can make a real difference. To what extent do you agree or disagree?',
        paragraphs: [[
          { vocab: ['take drastic measures', 'carbon emissions'], en: 'It is true that governments can take drastic measures, such as taxing carbon emissions, that no individual could take alone.', vi: 'Đúng là chính phủ có thể đưa ra những biện pháp mạnh, như đánh thuế khí thải carbon, mà không cá nhân nào tự làm được.' },
          { vocab: ['renewable energy'], en: 'Large companies can also invest in renewable energy on a scale that ordinary people cannot match.', vi: 'Các công ty lớn cũng có thể đầu tư vào năng lượng tái tạo ở quy mô mà người bình thường không thể sánh được.' },
          { vocab: ['public transport', 'single-use plastic'], en: 'However, when millions of people switch to public transport or stop using single-use plastic, the combined effect is significant.', vi: 'Tuy nhiên, khi hàng triệu người chuyển sang giao thông công cộng hoặc bỏ nhựa dùng một lần, tác động cộng lại là rất đáng kể.' },
          { vocab: ['raise awareness', 'environmentally friendly'], en: 'Individual choices also raise awareness, which pushes companies to offer more environmentally friendly products.', vi: 'Lựa chọn của từng người còn giúp nâng cao nhận thức, từ đó buộc các công ty đưa ra nhiều sản phẩm thân thiện với môi trường hơn.' },
        ]],
      },
    ],
  },
];

const VB_T1_TOPICS: VocabTopic[] = [
  {
    id: 'trends', name: 'Trends', vi: 'Mô tả xu hướng',
    items: [
      vbMk('rise sharply', '/raɪz ˈʃɑːpli/', 'verb phrase', 'tăng mạnh', 'Sharply = nhanh và nhiều trong thời gian ngắn. Thay được bằng increase dramatically / significantly. Dạng danh từ: a sharp rise in sth.', ['rise sharply to', 'a sharp rise in', 'rise sharply between X and Y'], ['The number of visitors rose sharply to 2 million in 2015.', 'There was a sharp rise in sales after 2018.']),
      vbMk('fall steadily', '/fɔːl ˈstedɪli/', 'verb phrase', 'giảm đều', 'Steadily = đều đặn, không đột ngột. Dùng khi đường đi xuống liên tục qua nhiều năm. Danh từ: a steady fall / decline.', ['fall steadily from X to Y', 'a steady decline in'], ['Car sales fell steadily from 2010 to 2020.', 'The chart shows a steady decline in birth rates.']),
      vbMk('fluctuate', '/ˈflʌktʃueɪt/', 'verb', 'dao động, lên xuống thất thường', 'Dùng khi số liệu lên xuống nhiều lần, không theo một hướng. Thường đi với between X and Y hoặc around X.', ['fluctuate between X and Y', 'fluctuate around', 'fluctuations in'], ['Oil prices fluctuated between 40 and 60 dollars.', 'Visitor numbers fluctuated around 500 a day.']),
      vbMk('peak at', '/piːk æt/', 'verb phrase', 'đạt đỉnh ở mức', 'Peak (v) = lên tới điểm cao nhất. Đi với at + số liệu và in + năm. Danh từ: reach a peak of.', ['peak at X in', 'reach a peak of'], ['Sales peaked at 9,000 units in 2016.', 'Unemployment reached a peak of 12% in 2009.']),
      vbMk('remain stable', '/rɪˈmeɪn ˈsteɪbl/', 'verb phrase', 'giữ ổn định', 'Dùng khi đường gần như nằm ngang. Gần nghĩa: level off (sau khi tăng/giảm thì chững lại), stay the same.', ['remain stable at', 'level off at'], ['The figure remained stable at around 30% for five years.', 'After 2015, prices levelled off at 200 dollars.']),
    ],
    samples: [
      {
        id: 't1-trends-1',
        prompt: 'The line graph shows the number of visitors to a city museum between 2010 and 2020. Summarise the information by selecting and reporting the main features.',
        paragraphs: [[
          { vocab: ['rise sharply'], hl: ['rose sharply'], en: 'Visitor numbers rose sharply in the first five years, from 200,000 to 600,000.', vi: 'Số lượt khách tăng mạnh trong năm năm đầu, từ 200.000 lên 600.000.' },
          { vocab: ['peak at'], hl: ['peaked at'], en: 'The figure peaked at 650,000 in 2016.', vi: 'Con số này đạt đỉnh ở mức 650.000 vào năm 2016.' },
          { vocab: ['fluctuate'], hl: ['fluctuated'], en: 'Over the next three years, it fluctuated between 550,000 and 620,000.', vi: 'Trong ba năm tiếp theo, nó dao động trong khoảng 550.000 đến 620.000.' },
          { vocab: ['remain stable'], hl: ['remained stable'], en: 'By the end of the period, the number of visitors remained stable at about 600,000.', vi: 'Đến cuối giai đoạn, số lượt khách giữ ổn định ở khoảng 600.000.' },
        ]],
      },
    ],
  },
  {
    id: 'comparison', name: 'Comparison', vi: 'So sánh số liệu',
    items: [
      vbMk('twice as many as', '/twaɪs əz ˈmeni əz/', 'structure', 'gấp đôi (số lượng)', 'Dùng many với danh từ đếm được, much với không đếm được: twice as much money as. Gấp ba: three times as many as.', ['twice as many X as Y', 'three times as much as'], ['Twice as many men as women used the gym.', 'City A produced three times as much waste as City B.']),
      vbMk('account for', '/əˈkaʊnt fɔː/', 'verb phrase', 'chiếm (bao nhiêu phần trăm)', 'Rất hay dùng với biểu đồ tròn: X accounts for 30% of Y. Gần nghĩa: make up, represent.', ['account for X% of', 'make up', 'the largest share'], ['Coal accounted for 40% of total energy use.', 'Students made up a quarter of all visitors.']),
      vbMk('slightly higher than', '/ˈslaɪtli ˈhaɪə ðæn/', 'structure', 'cao hơn một chút', 'Slightly / marginally = chênh ít; considerably / significantly = chênh nhiều. Chọn trạng từ đúng mức chênh là cách ghi điểm Task 1.', ['slightly higher than', 'considerably lower than', 'marginally more'], ['The figure for France was slightly higher than that for Spain.', 'Spending on food was considerably lower than on housing.']),
      vbMk('in contrast', '/ɪn ˈkɒntrɑːst/', 'linking phrase', 'ngược lại', 'Nối hai câu có xu hướng trái nhau. Đầu câu, có dấu phẩy: In contrast, … Gần nghĩa: by contrast, whereas (nối trong một câu).', ['in contrast,', 'by contrast', 'whereas'], ['Sales in Asia grew. In contrast, sales in Europe fell.', 'Men preferred football, whereas women preferred tennis.']),
    ],
    samples: [],
  },
];

export const VB_SKILLS: VocabSkill[] = [
  { id: 'task2', pillar: '#FFF0EB', soft: '#FFF0EB', ill: '/illustrations/person-typing-essay-on-laptop-digital-writing-or-blogging.svg', icon: 'pen', eyebrow: 'Writing Task 2', title: 'Từ vựng Task 2', desc: 'Từ và collocation theo chủ đề nghị luận: giáo dục, môi trường, công nghệ…', topics: VB_T2_TOPICS },
  { id: 'task1', pillar: '#EEF3FC', soft: '#EEF3FC', ill: '/illustrations/hands-holding-different-charts.svg', icon: 'chart', eyebrow: 'Writing Task 1', title: 'Từ vựng Task 1', desc: 'Ngôn ngữ mô tả xu hướng, so sánh số liệu, quy trình và bản đồ.', topics: VB_T1_TOPICS },
];

/**
 * Theme of each phrase inside its topic, so many ticked phrases can be split into paragraphs that belong
 * together without an AI call. New phrases need a theme here (a classifier could suggest one at import time).
 */
const VB_THEMES: Record<string, string[]> = {
  'Cách học và tư duy': ['rote learning', 'critical thinking', 'academic performance'],
  'Kỹ năng cho tương lai': ['equip students with', 'a well-rounded education', 'lifelong learning', 'vocational training'],
  'Cơ hội và công bằng': ['tuition fees', 'widen inequality', 'bridge the gap'],
  'Nguyên nhân và tác hại': ['carbon emissions', 'single-use plastic', 'long-term consequences'],
  'Giải pháp cho môi trường': ['take drastic measures', 'renewable energy', 'public transport', 'raise awareness', 'environmentally friendly'],
  'Mô tả xu hướng': ['rise sharply', 'fall steadily', 'fluctuate', 'peak at', 'remain stable'],
  'So sánh số liệu': ['twice as many as', 'account for', 'slightly higher than', 'in contrast'],
};
const THEME_OF = new Map(Object.entries(VB_THEMES).flatMap(([theme, ps]) => ps.map((p) => [p, theme] as [string, string])));

/** The themes used by a skill's phrases: the label set a classifier chooses from. */
export function themesFor(skill: VocabSkill): string[] {
  const mine = new Set(skill.topics.flatMap((t) => t.items.map((i) => i.en)));
  return Object.entries(VB_THEMES).filter(([, ps]) => ps.some((p) => mine.has(p))).map(([name]) => name);
}

export interface VocabGroup { name: string; phrases: string[] }
export const GROUP_MAX = 6;

/**
 * Splits ticked phrases into paragraph-sized groups (≤ GROUP_MAX) of the same theme, in topic order.
 * Small groups (< 3) are merged with a neighbour from the same topic when they fit together.
 */
export function groupPhrases(skill: VocabSkill, phrases: string[], themeOf: (phrase: string) => string | undefined = (p) => THEME_OF.get(p)): VocabGroup[] {
  if (phrases.length <= GROUP_MAX) return [{ name: '', phrases }];
  const groups: (VocabGroup & { topic: string })[] = [];
  skill.topics.forEach((t) => {
    const mine = t.items.map((i) => i.en).filter((p) => phrases.includes(p));
    const byTheme = new Map<string, string[]>();
    mine.forEach((p) => { const th = themeOf(p) || THEME_OF.get(p) || t.vi; byTheme.set(th, [...(byTheme.get(th) || []), p]); });
    byTheme.forEach((ps, name) => {
      // Split an oversized theme evenly, e.g. 8 → 4 + 4 rather than 6 + 2.
      const n = Math.ceil(ps.length / GROUP_MAX), size = Math.ceil(ps.length / n);
      for (let i = 0; i < ps.length; i += size) groups.push({ name, topic: t.id, phrases: ps.slice(i, i + size) });
    });
  });
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i];
    if (g.phrases.length >= 3) continue;
    const near = [groups[i - 1], groups[i + 1]].filter((x) => x && x.topic === g.topic && x.phrases.length + g.phrases.length <= GROUP_MAX)
      .sort((a, b) => a.phrases.length - b.phrases.length)[0];
    if (near) {
      const before = groups.indexOf(near) < i;
      near.phrases = before ? [...near.phrases, ...g.phrases] : [...g.phrases, ...near.phrases];
      near.name = before ? near.name + ' · ' + g.name : g.name + ' · ' + near.name;
      groups.splice(i, 1); i--;
    }
  }
  return groups.map(({ name, phrases: ps }) => ({ name, phrases: ps }));
}
