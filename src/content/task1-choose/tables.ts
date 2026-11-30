import { cells, Q, R, W, X, type T1Choose } from './types';

const a = cells('a'), b = cells('b');
const both = (id: string, name: string) => ({ key: id, name, cells: [...a(id), ...b(id)] });

export const TABLES: Record<string, T1Choose> = {
  't1-australia-visitors': {
    nums: [500000, 1000000, 200],
    units: [both('nz', 'New Zealand'), both('uk', 'United Kingdom'), both('us', 'United States'), both('id', 'Indonesia'), both('fj', 'Fiji'), both('jp', 'Japan'), both('cn', 'China')],
    overview: [
      Q('Xu hướng chung', 'với bảng hai năm, so cột năm sau với năm trước cho mọi hàng trước tiên.',
        R('av-o1', 'Khách tới cả bảy nơi đều tăng', { s: a('*', '*') }, 'Overall, all seven destinations received more Australian visitors in 2009 than in 1999.', 'Nhìn chung, năm 2009 cả bảy nơi đều đón nhiều khách Úc hơn năm 1999.'),
        X('av-o2', 'Khách tới hầu hết các nơi tăng, chỉ US giảm', { r: a('us', 0, 1) }, 'US vẫn tăng, từ 300.000 lên 400.000.'),
      ),
      Q('Điều nổi bật nhất', 'bảng có hai phần thì tìm một điều nổi bật ở mỗi phần.',
        R('av-o3', 'đông khách nhất cả hai năm', { w: ['nz'], r: a('nz', 0, 1) }, 'New Zealand remained the most popular destination in both years.', 'New Zealand vẫn là nơi được đến nhiều nhất trong cả hai năm.'),
        R('av-o4', 'tăng nhanh nhất (249%)', { w: ['cn'], r: b('cn', 0) }, 'China saw by far the fastest growth, at 249%.', 'China tăng nhanh nhất, hơn hẳn các nơi khác, 249%.'),
        X('av-o5', 'tăng nhanh nhất (150%)', { w: ['jp'], r: [...b('jp', 0), ...b('cn', 0)] }, 'Japan đứng thứ hai; China 249%.'),
      ),
    ],
    main: {
      correct: ['nz', 'cn'],
      why: {
        nz: [true, 'đông khách nhất cả hai năm, hơn gấp đôi.'],
        cn: [true, 'tăng nhanh nhất (249%) và vượt Fiji, Japan.'],
        uk: [false, 'đông thứ hai, nhưng tăng chậm cùng US: đi thành nhóm "tăng chậm".'],
        us: [false, 'tăng chậm nhất, cùng UK: đi thành nhóm "tăng chậm".'],
        id: [false, 'tăng hơn gấp đôi giống Fiji và Japan: gộp lại.'],
        fj: [false, 'tăng hơn gấp đôi giống Indonesia và Japan: gộp lại.'],
        jp: [false, 'tăng hơn gấp đôi giống Indonesia và Fiji: gộp lại.'],
      },
      groups: [
        { key: 'g1', members: ['uk', 'us'], name: 'United Kingdom · United States', preview: 'United Kingdom, United States: tăng chậm nhất, 33–60%.' },
        { key: 'g2', members: ['id', 'fj', 'jp'], name: 'Indonesia · Fiji · Japan', preview: 'Indonesia, Fiji, Japan: tăng hơn gấp đôi, 114–150%.' },
      ],
    },
    walk: {
      nz: [
        Q('Từ năm 1999 tới 2009', 'số lớn thì làm tròn và nói mức: "hơn gấp đôi, lên hơn một triệu".',
          R('av-n1', 'Từ khoảng 500.000 lên hơn 1 triệu, hơn gấp đôi', { r: [...a('nz', 0, 1), ...b('nz', 0)] }, 'Visitor numbers to New Zealand more than doubled, from around 500,000 to over a million.', 'Số khách tới New Zealand tăng hơn gấp đôi, từ khoảng 500.000 lên hơn một triệu.'),
          X('av-n2', 'Từ khoảng 500.000 lên 640.000', { r: a('uk', 1) }, '640.000 là của United Kingdom.'),
        ),
      ],
      cn: [
        Q('Từ năm 1999 tới 2009', 'tỉ lệ tăng rất lớn thì đổi thành "gấp hơn ba lần" cho dễ hình dung.',
          R('av-c1', 'Từ 86.000 lên 300.000, gấp hơn ba lần (249%)', { r: [...a('cn', 0, 1), ...b('cn', 0)] }, 'China grew the fastest, more than tripling from 86,000 to 300,000 (249%).', 'China tăng nhanh nhất, gấp hơn ba lần, từ 86.000 lên 300.000 (249%).'),
          X('av-c2', 'Từ 86.000 lên 257.000', { r: a('fj', 1) }, '257.000 là của Fiji.'),
        ),
        Q('So với nơi khác', 'một mục đổi thứ hạng (vượt qua mục khác) luôn đáng một câu.',
          R('av-c3', 'bị China vượt vào năm 2009', { w: ['fj', 'jp'], r: [...a('cn', 0, 1), ...a('fj', 1), ...a('jp', 1)] }, 'As a result, China overtook both Fiji and Japan by 2009.', 'Nhờ vậy, tới năm 2009 China đã vượt cả Fiji và Japan.'),
          X('av-c4', 'bị China vượt vào năm 2009', { w: ['us'], r: [...a('cn', 1), ...a('us', 1)] }, 'US 400.000 vẫn hơn China 300.000.'),
        ),
      ],
      g1: [
        Q('Cả nhóm nói thế nào?', 'gom những mục cùng ở đầu thấp (hoặc cao) của một cột, rồi nêu khoảng số của nhóm.',
          R('av-u1', 'Tăng chậm nhất: 33–60%', { r: [...b('uk', 0), ...b('us', 0)] }, 'By contrast, the UK and the US recorded the slowest growth, at 60% and 33% respectively.', 'Ngược lại, UK và US tăng chậm nhất, lần lượt 60% và 33%.'),
          X('av-u2', 'Tăng hơn gấp đôi', { r: [...b('uk', 0), ...b('us', 0)] }, '33% và 60%, chưa tới gấp đôi.'),
        ),
        Q('Thêm một chi tiết', 'trong nhóm, chỉ thêm một chi tiết nếu nó làm nhóm khác các nhóm còn lại.',
          R('av-u3', 'vẫn đông thứ hai cả hai năm', { w: ['uk'], r: a('uk', 0, 1) }, 'Even so, the UK remained the second most popular destination.', 'Dù vậy, UK vẫn là nơi được đến nhiều thứ hai.'),
          X('av-u4', 'đông thứ hai cả hai năm', { w: ['us'], r: [...a('us', 1), ...a('uk', 1)] }, 'UK 640.000, US 400.000: US đứng thứ ba.'),
        ),
      ],
      g2: [
        Q('Cả nhóm nói thế nào?', 'gom những mục có mức tăng gần nhau; nêu khoảng số thay vì từng con số.',
          R('av-i1', 'Tăng hơn gấp đôi: 114–150%', { r: [...b('id', 0), ...b('fj', 0), ...b('jp', 0)] }, 'Indonesia, Fiji and Japan all more than doubled their visitor numbers (114–150%).', 'Indonesia, Fiji và Japan đều tăng hơn gấp đôi số khách (114–150%).'),
          X('av-i2', 'Tăng gấp ba', { r: [...b('id', 0), ...b('fj', 0), ...b('jp', 0)] }, 'Gấp ba là 200%; nhóm này 114–150%.'),
        ),
      ],
    },
    walkLabel: 'Đi từng nơi',
    ways: [
      W('Theo loại số', ['nz', 'g1'], ['cn', 'g2'], 'nói số khách (New Zealand, UK, US đông nhất)', 'nói tốc độ tăng (China, rồi Indonesia, Fiji, Japan)'),
      W('Tách ngoại lệ', ['nz', 'g1', 'g2'], ['cn'], 'là các nơi tăng bình thường', 'là China, tăng vượt hẳn (249%)'),
    ],
  },

  't1-australia-marriage': {
    units: [
      { key: 'rel', name: 'Religious marriage', cells: a('rel'), sec: 'a' },
      { key: 'civ', name: 'Civil marriage', cells: a('civ'), sec: 'a' },
      { key: 'bride', name: 'Bride', cells: b('bride'), sec: 'b' },
      { key: 'groom', name: 'Bridegroom', cells: b('groom'), sec: 'b' },
    ],
    overview: [
      Q('Số đám cưới', 'đề có hai bảng: mỗi bảng góp một điều cho tổng quan.',
        R('am-o1', 'tăng liên tục, cuối cùng vượt Religious', { w: ['civ'], r: [...a('civ', 4), ...a('rel', 4)] }, 'Overall, civil marriages rose steadily and eventually outnumbered religious ones.', 'Nhìn chung, số đám cưới dân sự tăng đều và cuối cùng vượt số đám cưới tôn giáo.'),
        X('am-o2', 'luôn nhiều hơn Civil marriage', { w: ['rel'], r: [...a('civ', 4), ...a('rel', 4)] }, 'Năm 2000, Civil 40.000, Religious 34.000.'),
      ),
      Q('Tuổi kết hôn', 'bảng thứ hai: hỏi cả hai dòng đi cùng chiều không.',
        R('am-o3', 'Cả cô dâu và chú rể đều cưới muộn hơn', { s: b('*', '*') }, 'People also married later, with the average age of both brides and grooms rising.', 'Người ta cũng cưới muộn hơn, tuổi trung bình của cả cô dâu và chú rể đều tăng.'),
        X('am-o4', 'Chú rể cưới sớm hơn cô dâu', { r: [...b('bride', 4), ...b('groom', 4)] }, 'Chú rể luôn lớn tuổi hơn cô dâu, ví dụ 32 so với 30 năm 2000.'),
      ),
    ],
    main: {
      correct: ['rel', 'civ'],
      why: {
        rel: [true, 'lên đỉnh 50.000 năm 1980 rồi giảm: cần câu riêng.'],
        civ: [true, 'tăng liên tục và vượt Religious năm 2000.'],
        bride: [false, 'tăng đều giống Bridegroom: gộp lại.'],
        groom: [false, 'tăng đều giống Bride: gộp lại.'],
      },
      groups: [{ key: 'g1', members: ['bride', 'groom'], name: 'Bride · Bridegroom', preview: 'Bride, Bridegroom: cùng tăng, 21–24 tuổi năm 1960 lên 30–32 tuổi năm 2000.' }],
    },
    walk: {
      rel: [
        Q('Qua các năm', 'dòng lên rồi xuống: nói đỉnh và nói nó còn bao nhiêu ở cuối.',
          R('am-r1', 'Từ 25.000 lên đỉnh 50.000 năm 1980, rồi còn 32.000–34.000', { r: a('rel', 0, 2, 3, 4) }, 'Religious marriages rose from 25,000 in 1960 to a peak of 50,000 in 1980, then fell to 32,000 in 1990 and 34,000 in 2000.', 'Số đám cưới tôn giáo tăng từ 25.000 năm 1960 lên đỉnh 50.000 năm 1980, rồi giảm còn 32.000 năm 1990 và 34.000 năm 2000.'),
          X('am-r2', 'Đỉnh 50.000 năm 2000', { r: a('rel', 2, 4) }, 'Đỉnh là năm 1980; năm 2000 là 34.000.'),
        ),
      ],
      civ: [
        Q('Qua các năm', 'dòng tăng mọi mốc: nói số đầu, số cuối, và đổi thành mức (gấp mấy lần).',
          R('am-c1', 'Tăng liên tục từ 8.000 lên 40.000, gấp năm lần', { r: a('civ', 0, 4) }, 'Civil marriages increased every decade, from 8,000 to 40,000, a fivefold rise.', 'Số đám cưới dân sự tăng qua từng thập kỷ, từ 8.000 lên 40.000, gấp năm lần.'),
          X('am-c2', 'Từ 8.000 lên 50.000', { r: a('rel', 2) }, '50.000 là Religious năm 1980.'),
        ),
        Q('So với Religious', 'khi một dòng vượt dòng kia, nói năm vượt.',
          R('am-c3', 'Vượt Religious năm 2000 (40.000 so với 34.000)', { r: [...a('civ', 4), ...a('rel', 4)] }, 'By 2000, civil marriages had overtaken religious ones (40,000 against 34,000).', 'Đến năm 2000, số đám cưới dân sự đã vượt đám cưới tôn giáo (40.000 so với 34.000).'),
          X('am-c4', 'Vượt Religious năm 1990', { r: [...a('civ', 3), ...a('rel', 3)] }, 'Năm 1990: Civil 23.000, Religious 32.000.'),
        ),
      ],
      g1: [
        Q('Cả nhóm nói thế nào?', 'hai dòng cùng tăng đều: gộp, nói số đầu và số cuối của từng dòng.',
          R('am-g1', 'Cô dâu 21 lên 30 tuổi, chú rể 24 lên 32 tuổi', { r: [...b('bride', 0, 4), ...b('groom', 0, 4)] }, 'The average age of brides rose from 21 to 30, and that of grooms from 24 to 32.', 'Tuổi trung bình của cô dâu tăng từ 21 lên 30, của chú rể từ 24 lên 32.'),
          X('am-g2', 'Cô dâu 21 lên 32 tuổi', { r: b('groom', 4) }, '32 là tuổi chú rể năm 2000.'),
        ),
        Q('Khoảng cách', 'hai dòng đi cùng nhau: xem khoảng cách giữa chúng có đổi không.',
          R('am-g3', 'Chú rể luôn lớn hơn cô dâu 2–3 tuổi', { s: b('*', '*') }, 'Grooms were consistently two to three years older than brides.', 'Chú rể luôn lớn hơn cô dâu 2–3 tuổi.'),
          X('am-g4', 'Khoảng cách ngày càng lớn', { r: [...b('bride', 0, 4), ...b('groom', 0, 4)] }, 'Năm 1960 chênh 3 tuổi, năm 2000 chênh 2 tuổi.'),
        ),
      ],
    },
    walkLabel: 'Đi từng dòng',
    ways: [
      W('Theo từng biểu đồ', ['rel', 'civ'], ['g1'], 'là số đám cưới', 'là tuổi kết hôn'),
    ],
    chartOf: { rel: 'num', civ: 'num', g1: 'age' },
    chartName: { num: 'bảng số đám cưới', age: 'bảng tuổi kết hôn' },
  },

  't1-health-spending': {
    overview: [
      Q('Các cột liên quan nhau thế nào?', 'bảng không có thời gian: trước hết xem các cột có cộng lại thành một cột khác không.',
        R('hs-o1', 'Ở nước nào, chi công cũng nhiều hơn hẳn chi tư', { s: [...a('*', 1), ...a('*', 2)] }, 'Overall, public spending made up the larger share of health spending in every country.', 'Nhìn chung, ở mọi nước, chi công chiếm phần lớn chi tiêu y tế.'),
        X('hs-o2', 'Ở Mỹ, chi tư nhiều hơn chi công', { r: a('us', 1, 2) }, 'Mỹ: công 6%, tư 2,6%.'),
      ),
      Q('Cao nhất và thấp nhất', 'với bảng tĩnh, tìm hàng cao nhất và thấp nhất ở cột quan trọng nhất (thường là cột tổng).',
        R('hs-o3', 'chi nhiều nhất, ở cả tổng lẫn chi công', { w: ['fr'], r: a('fr', 0, 1) }, 'France spent the most on health, both in total and from public funds.', 'Pháp chi nhiều nhất cho y tế, cả tổng lẫn từ ngân sách công.'),
        R('hs-o4', 'chi ít nhất, cả tổng lẫn chi tư', { w: ['jp'], r: a('jp', 0, 2) }, 'Japan spent the least, in total and privately.', 'Nhật chi ít nhất, cả tổng lẫn chi tư.'),
        X('hs-o5', 'chi nhiều nhất', { w: ['us'], r: [...a('us', 0), ...a('fr', 0)] }, 'Mỹ 8,6%; Pháp 11,4%.'),
      ),
    ],
    main: {
      correct: ['fr', 'jp'],
      why: {
        fr: [true, 'cao nhất ở tổng (11,4%) và chi công (8,6%).'],
        jp: [true, 'thấp nhất ở tổng (7,2%) và chi tư (1,4%).'],
        it: [false, 'ở giữa, giống Germany và USA: gộp lại.'], de: [false, 'ở giữa: gộp lại.'], us: [false, 'ở giữa: gộp lại.'],
      },
      groups: [{ key: 'g1', members: ['it', 'de', 'us'], name: 'Italy · Germany · USA', preview: 'Italy, Germany, USA: tổng 7,7–9,3%, công 5,3–7%, tư 2,3–2,6%.' }],
    },
    walk: {
      fr: [
        Q('Tổng và cách chia', 'với một hàng, nói số ở cột tổng, rồi nói nó chia ra hai phần thế nào.',
          R('hs-f1', 'Tổng 11,4%: 8,6% công, 2,8% tư', { r: a('fr', 0, 1, 2) }, 'France spent 11.4% of its GDP on health, 8.6% of it public and 2.8% private.', 'Pháp chi 11,4% GDP cho y tế, 8,6% là chi công và 2,8% chi tư.'),
          X('hs-f2', 'Tổng 11,4%: 7% công, 2,8% tư', { r: a('de', 1) }, '7% là chi công của Germany.'),
        ),
        Q('Mức chênh với nước thấp nhất', 'so cao nhất với thấp nhất bằng một mức ("gần gấp rưỡi") cho dễ hình dung.',
          R('hs-f3', 'Tổng của Pháp gần gấp rưỡi Japan (11,4% so với 7,2%)', { w: ['jp'], r: [...a('fr', 0), ...a('jp', 0)] }, 'This was almost one and a half times the figure for Japan.', 'Con số này gần gấp rưỡi của Nhật.'),
          X('hs-f4', 'Tổng của Pháp gấp đôi Japan', { w: ['jp'], r: [...a('fr', 0), ...a('jp', 0)] }, '11,4 so với 7,2: chưa tới gấp đôi.'),
        ),
      ],
      jp: [
        Q('Tổng và cách chia', 'thấp nhất ở hai cột thì nói gọn trong một câu: "the lowest in both…".',
          R('hs-j1', 'Tổng 7,2%, chi tư chỉ 1,4%, thấp nhất cả hai', { r: a('jp', 0, 2) }, 'Japan had the lowest total (7.2%) and the lowest private spending, at only 1.4%.', 'Nhật có tổng thấp nhất (7,2%) và chi tư thấp nhất, chỉ 1,4%.'),
          X('hs-j2', 'Chi công thấp nhất', { r: [...a('jp', 1), ...a('it', 1)] }, 'Chi công thấp nhất là Italy (5,3%), Japan 5,8%.'),
        ),
      ],
      g1: [
        Q('Cả nhóm nói thế nào?', 'nhóm ở giữa: nêu khoảng số của từng cột, không kể từng nước.',
          R('hs-g1', 'Tổng 7,7–9,3%; chi tư khá giống nhau, 2,3–2,6%', { r: [...a('it', 0, 2), ...a('de', 0, 2), ...a('us', 0, 2)] }, 'The other three countries spent between 7.7% and 9.3% in total, with private spending at a similar 2.3–2.6%.', 'Ba nước còn lại chi tổng cộng 7,7–9,3%, chi tư khá giống nhau, 2,3–2,6%.'),
          X('hs-g2', 'Tổng đều trên 10%', { s: [...a('it', 0), ...a('de', 0), ...a('us', 0)] }, 'Chỉ Pháp trên 10%.'),
        ),
        Q('Một chi tiết trong nhóm', 'trong nhóm, chỉ thêm chi tiết nếu nó đảo thứ tự so với cột khác.',
          R('hs-g3', 'có chi công thấp nhất (5,3%), dù tổng không thấp nhất', { w: ['it'], r: [...a('it', 0, 1), ...a('jp', 0, 1)] }, 'Interestingly, Italy had the lowest public spending (5.3%), even though its total was higher than Japan’s.', 'Thú vị là Ý có chi công thấp nhất (5,3%), dù tổng cao hơn Nhật.'),
          X('hs-g4', 'có chi tư cao nhất', { w: ['de'], r: [...a('de', 2), ...a('fr', 2)] }, 'Chi tư cao nhất là Pháp (2,8%); Germany 2,3%.'),
        ),
      ],
    },
    walkLabel: 'Đi từng nước',
    ways: [
      W('Theo lớn – nhỏ', ['fr', 'jp'], ['g1'], 'là hai đầu: cao nhất và thấp nhất', 'là ba nước ở giữa'),
      W('Theo lớn – nhỏ', ['fr', 'g1'], ['jp'], 'đi từ cao xuống: Pháp rồi nhóm giữa', 'là Nhật, thấp nhất'),
    ],
  },
};
