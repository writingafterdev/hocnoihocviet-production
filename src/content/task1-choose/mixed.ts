import { cells, Q, R, W, X, type T1Choose } from './types';

const a = cells('a'), b = cells('b'), c = cells('c');

export const MIXED: Record<string, T1Choose> = {
  't1-library-survey': {
    units: [
      { key: 'users', name: 'Library users', color: '#2F62C4', cells: a('*'), sec: 'a' },
      { key: 'staffh', name: 'Helpfulness of staff', cells: b('staffh'), sec: 'b' },
      { key: 'hours', name: 'Opening hours', cells: b('hours'), sec: 'b' },
      { key: 'books', name: 'Books', cells: b('books'), sec: 'b' },
      { key: 'journals', name: 'Journals', cells: b('journals'), sec: 'b' },
      { key: 'wifi', name: 'Wifi', cells: b('wifi'), sec: 'b' },
    ],
    overview: [
      Q('Ai dùng thư viện?', 'đề hỗn hợp: mỗi biểu đồ đóng góp một điều cho tổng quan.',
        R('ls-o1', 'là nhóm đông nhất, gần một nửa (44%)', { w: ['a.ftu'], r: a('ftu', 0) }, 'Overall, full-time undergraduates were the main users of the library.', 'Nhìn chung, sinh viên đại học chính quy là người dùng chính của thư viện.'),
        X('ls-o2', 'là nhóm đông nhất', { w: ['a.staff'], r: [...a('staff', 0), ...a('ftu', 0)] }, 'Giảng viên ít nhất, 7%.'),
      ),
      Q('Hài lòng ra sao?', 'bảng mức độ (rất / khá / không): nhìn cột "rất" để tìm tốt nhất, cột "không" để tìm tệ nhất.',
        R('ls-o3', 'được hài lòng nhất; tạp chí và Wifi bị phàn nàn nhiều nhất', { w: ['staffh'], r: [...b('staffh', 0), ...b('journals', 2), ...b('wifi', 2)] }, 'Most users were happy with the staff, but journals and Wifi drew the most complaints.', 'Hầu hết người dùng hài lòng với nhân viên, nhưng tạp chí và Wifi bị phàn nàn nhiều nhất.'),
        X('ls-o4', 'được hài lòng nhất', { w: ['wifi'], r: [...b('wifi', 0), ...b('staffh', 0)] }, 'Wifi 48% rất hài lòng; nhân viên 95%.'),
      ),
    ],
    main: {
      correct: ['users', 'staffh', 'hours'],
      why: {
        users: [true, 'biểu đồ thứ nhất, cần một câu riêng.'],
        staffh: [true, 'tốt nhất: 95% rất hài lòng.'],
        hours: [true, 'không ai không hài lòng (0%), giống nhân viên.'],
        books: [false, 'ý kiến lẫn lộn giống tạp chí và Wifi: gộp lại.'], journals: [false, 'gộp với sách và Wifi.'], wifi: [false, 'gộp với sách và tạp chí.'],
      },
      groups: [{ key: 'g1', members: ['books', 'journals', 'wifi'], name: 'Books · Journals · Wifi', preview: 'Sách, tạp chí, Wifi: rất hài lòng 45–50%, không hài lòng 10–20%.' }],
    },
    walk: {
      users: [
        Q('Chia ra sao?', 'nhiều phần thì gom: nhóm lớn nhất, rồi các nhóm vừa, rồi các nhóm nhỏ cộng lại.',
          R('ls-u1', 'Đại học chính quy 44%, cao học 41% (25% + 16%), còn lại 15%', { r: a('*', 0) }, 'Full-time undergraduates made up 44% of users, followed by postgraduates (25% full-time and 16% part-time), while distance learners and staff together accounted for only 15%.', 'Sinh viên đại học chính quy chiếm 44%, tiếp theo là học viên cao học (25% chính quy và 16% bán thời gian), còn học từ xa và giảng viên cộng lại chỉ 15%.'),
          X('ls-u2', 'Cao học chính quy đông nhất', { r: [...a('ftp', 0), ...a('ftu', 0)] }, '25% so với 44% của đại học.'),
        ),
      ],
      staffh: [
        Q('Mức hài lòng', 'mục tốt nhất: nêu số "rất", và nói không ai ở mức "không".',
          R('ls-s1', '95% rất hài lòng, không ai không hài lòng', { r: b('staffh', 0, 2) }, 'Staff helpfulness received the most positive response, with 95% very satisfied and nobody dissatisfied.', 'Sự nhiệt tình của nhân viên được đánh giá tốt nhất, 95% rất hài lòng và không ai không hài lòng.'),
          X('ls-s2', '65% rất hài lòng', { r: b('hours', 0) }, '65% là giờ mở cửa.'),
        ),
      ],
      hours: [
        Q('Mức hài lòng', 'hai mục cùng đặc điểm (0% không hài lòng) thì nối vào nhau bằng "also", "likewise".',
          R('ls-h1', '65% rất, 35% khá, không ai không hài lòng', { r: b('hours', '*') }, 'Opening hours likewise left no one dissatisfied, with 65% very satisfied.', 'Giờ mở cửa cũng không làm ai không hài lòng, 65% rất hài lòng.'),
          X('ls-h2', '10% không hài lòng', { r: b('books', 2) }, '10% là sách; giờ mở cửa 0%.'),
        ),
      ],
      g1: [
        Q('Cả nhóm nói thế nào?', 'nhóm ý kiến lẫn lộn: nêu khoảng "rất hài lòng" và khoảng "không hài lòng".',
          R('ls-g1', 'Rất hài lòng 45–50%, không hài lòng 10–20%', { r: [...b('books', 0, 2), ...b('journals', 0, 2), ...b('wifi', 0, 2)] }, 'Views were more mixed on books, journals and Wifi: 45–50% were very satisfied, but 10–20% were not.', 'Ý kiến về sách, tạp chí và Wifi lẫn lộn hơn: 45–50% rất hài lòng, nhưng 10–20% không hài lòng.'),
          X('ls-g2', 'Không ai không hài lòng', { s: [...b('books', 2), ...b('journals', 2), ...b('wifi', 2)] }, 'Tạp chí 20%, Wifi 19%, sách 10% không hài lòng.'),
        ),
      ],
    },
    walkLabel: 'Đi từng phần',
    ways: [
      W('Theo từng biểu đồ', ['users'], ['staffh', 'hours', 'g1'], 'là biểu đồ tròn (ai dùng thư viện)', 'là bảng (hài lòng ra sao)'),
    ],
    chartOf: { users: 'pie', staffh: 'table', hours: 'table', g1: 'table' },
    chartName: { pie: 'biểu đồ tròn', table: 'bảng' },
  },

  't1-city-weather': {
    units: [
      { key: 'lon', name: 'London', cells: [...a('lon'), ...b('lon')] },
      { key: 'ny', name: 'New York', cells: [...a('ny'), ...b('ny')] },
      { key: 'syd', name: 'Sydney', cells: [...a('syd'), ...b('syd')] },
    ],
    overview: [
      Q('Nhiệt độ', 'đề có hai biểu đồ: mỗi biểu đồ góp một điều cho tổng quan.',
        R('cw-o1', 'London và New York nóng giữa năm, Sydney ngược lại', { s: a('*', '*') }, 'Overall, London and New York are warmest in the middle of the year, whereas Sydney follows the opposite pattern.', 'Nhìn chung, London và New York nóng nhất vào giữa năm, còn Sydney thì ngược lại.'),
        X('cw-o2', 'Cả ba thành phố nóng nhất vào tháng 7', { r: a('syd', 6) }, 'Sydney lạnh nhất tháng 7 (15°C).'),
      ),
      Q('Giờ nắng', 'bảng chỉ có một cột: tìm số lớn nhất và nhỏ nhất, xem chúng chênh bao nhiêu.',
        R('cw-o3', 'ít nắng hơn hẳn hai thành phố kia', { w: ['lon'], r: b('*', 0) }, 'London also gets far less sunshine than the other two cities.', 'London cũng có ít giờ nắng hơn hẳn hai thành phố kia.'),
        X('cw-o4', 'nhiều nắng nhất', { w: ['syd'], r: [...b('syd', 0), ...b('ny', 0)] }, 'New York 2.535 giờ, Sydney 2.473 giờ.'),
      ),
    ],
    walk: {
      ny: [
        Q('Nhiệt độ', 'đường lên xuống theo mùa: nói thấp nhất và cao nhất, kèm tháng.',
          R('cw-n1', 'Từ 5°C tháng 1 lên đỉnh 30°C tháng 7, rồi về 5°C tháng 12', { r: a('ny', 0, 6, 11) }, 'New York has the widest range, from 5°C in January to a peak of 30°C in July, falling back to 5°C in December.', 'New York có biên độ lớn nhất, từ 5°C tháng 1 lên đỉnh 30°C tháng 7, rồi giảm về 5°C tháng 12.'),
          X('cw-n2', 'Đỉnh 30°C tháng 8', { r: a('ny', 6, 7) }, 'Tháng 8 là 28°C; đỉnh 30°C là tháng 7.'),
        ),
        Q('Giờ nắng', 'nói số giờ nắng và thứ hạng của nó.',
          R('cw-n3', 'Nhiều giờ nắng nhất: 2.535 giờ', { r: b('ny', 0) }, 'It also has the most sunshine, at 2,535 hours a year.', 'Đây cũng là nơi nhiều nắng nhất, 2.535 giờ mỗi năm.'),
          X('cw-n4', 'Ít giờ nắng nhất', { r: [...b('ny', 0), ...b('lon', 0)] }, 'London ít nhất, 1.158 giờ.'),
        ),
      ],
      lon: [
        Q('Nhiệt độ', 'đường đi giống đường khác nhưng hẹp hơn: nói "a similar pattern but…".',
          R('cw-l1', 'Từ 8°C tháng 1 lên 25°C tháng 7', { r: a('lon', 0, 6) }, 'London’s temperatures follow a similar pattern but within a narrower range, from 8°C in January to 25°C in July.', 'Nhiệt độ ở London đi theo hướng tương tự nhưng biên độ hẹp hơn, từ 8°C tháng 1 lên 25°C tháng 7.'),
          X('cw-l2', 'Lạnh hơn New York cả năm', { r: [...a('lon', 0), ...a('ny', 0)] }, 'Tháng 1 London 8°C, New York 5°C.'),
        ),
        Q('Giờ nắng', 'số rất nhỏ so với nơi khác thì đổi thành mức ("chưa bằng một nửa").',
          R('cw-l3', 'Chỉ 1.158 giờ nắng, chưa bằng một nửa New York', { r: [...b('lon', 0), ...b('ny', 0)] }, 'However, it receives only 1,158 hours of sunshine, less than half the figure for New York.', 'Tuy nhiên, London chỉ có 1.158 giờ nắng, chưa bằng một nửa New York.'),
          X('cw-l4', '2.535 giờ nắng', { r: b('ny', 0) }, 'Đó là New York; London 1.158 giờ.'),
        ),
      ],
      syd: [
        Q('Nhiệt độ', 'thành phố đi ngược: nói tháng nóng, tháng lạnh, và nói nó ngược với hai nơi kia.',
          R('cw-s1', 'Lạnh nhất tháng 7 (15°C), nóng nhất tháng 12 (26°C)', { r: a('syd', 6, 11) }, 'Sydney is coolest in July at 15°C and warmest in December at 26°C, the reverse of the other two cities.', 'Sydney mát nhất vào tháng 7 với 15°C và nóng nhất vào tháng 12 với 26°C, ngược với hai thành phố kia.'),
          X('cw-s2', 'Nóng nhất tháng 7', { r: a('syd', 6) }, 'Tháng 7 Sydney chỉ 15°C.'),
        ),
        Q('Giờ nắng', 'hai số gần nhau thì nói "close to", không cần tính chênh lệch.',
          R('cw-s3', 'Gần bằng New York: 2.473 giờ', { r: [...b('syd', 0), ...b('ny', 0)] }, 'Its sunshine total of 2,473 hours is close to New York’s.', 'Tổng số giờ nắng của Sydney là 2.473 giờ, gần bằng New York.'),
          X('cw-s4', 'Gấp đôi New York', { r: [...b('syd', 0), ...b('ny', 0)] }, '2.473 so với 2.535: gần bằng nhau.'),
        ),
      ],
    },
    walkLabel: 'Đi từng thành phố',
    ways: [
      W('Tách ngoại lệ', ['lon', 'ny'], ['syd'], 'là hai thành phố nóng giữa năm (London, New York)', 'là Sydney, đi ngược lại'),
      W('Theo lớn – nhỏ', ['ny', 'syd'], ['lon'], 'là hai thành phố nhiều nắng (New York, Sydney)', 'là London, ít nắng nhất'),
    ],
  },

  't1-world-water': {
    units: [
      { key: 'all', name: 'All water', color: '#D2401B', cells: a('*'), sec: 'ab' },
      { key: 'fresh', name: 'Fresh water', color: '#77A1DD', cells: b('*'), sec: 'ab' },
      { key: 'eg', name: 'Egypt', cells: c('*', 0), sec: 'c' },
      { key: 'sa', name: 'Saudi Arabia', cells: c('*', 1), sec: 'c' },
      { key: 'ca', name: 'Canada', cells: c('*', 2), sec: 'c' },
    ],
    secTitles: { ab: 'The world’s water (two pie charts)', c: 'The use of water (%)' },
    overview: [
      Q('Nước trên Trái Đất', 'đề có biểu đồ "phần của phần" thì tổng quan nói cả hai tầng: cái lớn, rồi phần nhỏ trong nó.',
        R('wa-o1', 'Gần như toàn bộ là nước mặn; nước ngọt hiếm và phần lớn đóng băng', { r: [...a('salt', 0), ...b('ice', 0)] }, 'Overall, almost all of the world’s water is salt water, and most of the little fresh water is frozen.', 'Nhìn chung, gần như toàn bộ nước trên Trái Đất là nước mặn, và phần lớn chút nước ngọt ít ỏi là băng.'),
        X('wa-o2', 'Nước ngọt chiếm khoảng một phần năm', { r: [...a('fresh', 0), ...b('ground', 0)] }, '20% là nước ngầm trong phần nước ngọt; nước ngọt chỉ 3% tổng.'),
      ),
      Q('Dùng nước', 'với cột theo nước, tìm màu cao nhất ở mỗi nước, rồi tìm nước khác số đông.',
        R('wa-o3', 'Egypt và Saudi Arabia dùng phần lớn cho nông nghiệp, Canada cho công nghiệp', { r: [...c('agri', 0, 1), ...c('ind', 2)] }, 'Egypt and Saudi Arabia use most of their water for farming, whereas Canada uses most for industry.', 'Ai Cập và Ả Rập Xê Út dùng phần lớn nước cho nông nghiệp, còn Canada dùng nhiều nhất cho công nghiệp.'),
        X('wa-o4', 'Cả ba nước dùng phần lớn cho nông nghiệp', { r: c('agri', 2) }, 'Canada chỉ 10% cho nông nghiệp.'),
      ),
    ],
    main: {
      correct: ['all', 'fresh', 'ca'],
      why: {
        all: [true, 'tầng đầu tiên: mặn 97%, ngọt 3%.'],
        fresh: [true, 'phần của phần: 3% nước ngọt nằm ở đâu.'],
        ca: [true, 'ngược hai nước kia: công nghiệp 79%.'],
        eg: [false, 'giống Saudi Arabia: gộp lại.'], sa: [false, 'giống Egypt: gộp lại.'],
      },
      groups: [{ key: 'g1', members: ['eg', 'sa'], name: 'Egypt · Saudi Arabia', preview: 'Egypt, Saudi Arabia: nông nghiệp 78–80%, sinh hoạt 12%, công nghiệp 8–10%.' }],
    },
    walk: {
      all: [
        Q('Chia ra sao?', 'phần rất nhỏ thì nói "only", "just", và nói nó là phần còn lại của cái lớn.',
          R('wa-a1', '97% là nước mặn, chỉ 3% là nước ngọt', { r: a('*', 0) }, 'Salt water makes up 97% of the world’s water, leaving just 3% fresh.', 'Nước mặn chiếm 97% nước trên thế giới, chỉ còn 3% là nước ngọt.'),
          X('wa-a2', '79% là nước mặn', { r: b('ice', 0) }, '79% là băng, trong biểu đồ nước ngọt.'),
        ),
      ],
      fresh: [
        Q('Nước ngọt nằm ở đâu?', 'nói đủ các phần theo thứ tự lớn tới nhỏ.',
          R('wa-f1', '79% ở băng, 20% dưới đất, chỉ 1% trên mặt', { r: b('*', 0) }, 'Of this fresh water, 79% is frozen in ice and glaciers, 20% lies underground and only 1% is surface water.', 'Trong số nước ngọt này, 79% đóng băng, 20% nằm dưới đất và chỉ 1% là nước mặt.'),
          X('wa-f2', 'Phần lớn là nước mặt', { r: b('surface', 0) }, 'Nước mặt chỉ 1%.'),
        ),
        Q('Nối với biểu đồ trước', 'biểu đồ con thì nói rõ nó là phần của cái gì, để người đọc không tưởng là phần của toàn bộ.',
          R('wa-f3', '1% nước mặt chỉ là 1% của 3% nước ngọt', { r: [...a('fresh', 0), ...b('surface', 0)] }, 'In other words, surface water is only a tiny fraction of the 3% of water that is fresh.', 'Nói cách khác, nước mặt chỉ là một phần rất nhỏ của 3% nước ngọt.'),
          X('wa-f4', 'Nước mặt chiếm 1% toàn bộ nước trên Trái Đất', { r: [...a('fresh', 0), ...b('surface', 0)] }, '1% là của nước ngọt, mà nước ngọt chỉ 3% tổng.'),
        ),
      ],
      ca: [
        Q('Dùng nước vào việc gì?', 'nước khác số đông: nói số của nó cạnh số của nhóm kia.',
          R('wa-c1', '79% cho công nghiệp, chỉ 10% cho nông nghiệp', { r: [...c('ind', 2), ...c('agri', 2)] }, 'Canada, by contrast, uses 79% of its water for industry and just 10% for agriculture.', 'Ngược lại, Canada dùng 79% nước cho công nghiệp và chỉ 10% cho nông nghiệp.'),
          X('wa-c2', '80% cho nông nghiệp', { r: c('agri', 0) }, '80% là của Egypt.'),
        ),
        Q('Điều giống nhau ở cả ba nước', 'tìm cả điều KHÔNG đổi giữa các nhóm; nó cũng đáng một câu ngắn.',
          R('wa-c3', 'Sinh hoạt gần như bằng nhau ở cả ba nước (11–12%)', { r: c('dom', '*') }, 'Domestic use, meanwhile, is almost the same in all three countries, at 11–12%.', 'Trong khi đó, nước sinh hoạt gần như bằng nhau ở cả ba nước, 11–12%.'),
          X('wa-c4', 'Canada dùng nhiều nước sinh hoạt hơn hẳn', { r: c('dom', '*') }, 'Canada 11%, Egypt và Saudi Arabia 12%.'),
        ),
      ],
      g1: [
        Q('Cả nhóm nói thế nào?', 'hai mục giống nhau thì gộp, nêu khoảng số cho từng màu.',
          R('wa-g1', 'Nông nghiệp 78–80%, sinh hoạt 12%, công nghiệp 8–10%', { r: c('agri', 0, 1) }, 'Egypt and Saudi Arabia use most of their water for agriculture (78–80%), with domestic use at 12% and industry at 8–10%.', 'Ai Cập và Ả Rập Xê Út dùng phần lớn nước cho nông nghiệp (78–80%), sinh hoạt 12% và công nghiệp 8–10%.'),
          X('wa-g2', 'Công nghiệp nhiều nhất', { r: c('ind', 0, 1) }, 'Công nghiệp chỉ 8–10% ở hai nước này.'),
        ),
      ],
    },
    walkLabel: 'Đi từng phần',
    ways: [
      W('Theo từng biểu đồ', ['all', 'fresh'], ['ca', 'g1'], 'là hai biểu đồ tròn (nước trên Trái Đất)', 'là biểu đồ cột (dùng nước ở ba nước)'),
    ],
    chartOf: { all: 'pie', fresh: 'pie', ca: 'bar', g1: 'bar' },
    chartName: { pie: 'biểu đồ tròn', bar: 'biểu đồ cột' },
  },
};
