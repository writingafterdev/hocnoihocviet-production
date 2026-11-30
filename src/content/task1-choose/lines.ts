import { cells, Q, R, W, X, type T1Choose } from './types';

const a = cells('a');

export const LINES: Record<string, T1Choose> = {
  't1-cinema': {
    overview: [
      Q('Xu hướng chung', 'nhìn điểm đầu và điểm cuối của từng đường trước, rồi xem các đường có đi cùng chiều không.',
        R('cin-o1', 'Cả bốn nhóm tuổi đều đi xem phim nhiều hơn', { r: [...a('*', 0), ...a('*', 11)] }, 'Overall, cinema-going rose among all four age groups over the period.', 'Nhìn chung, tỷ lệ đi xem phim tăng ở cả bốn nhóm tuổi trong giai đoạn này.'),
        X('cin-o2', 'giảm dần', { w: ['y35'], r: a('y35', 0, 11) }, '35 and over đi từ 1,5% lên 13,5%.'),
      ),
      Q('Thứ hạng', 'tìm đường nằm trên cùng và dưới cùng ở gần như mọi năm.',
        R('cin-o3', 'luôn đi xem nhiều nhất', { w: ['y1524'] }, 'People aged 15 to 24 were the most frequent cinema-goers throughout.', 'Người 15–24 tuổi luôn là nhóm đi xem phim thường xuyên nhất.'),
        R('cin-o4', 'luôn đi xem ít nhất', { w: ['y35'] }, 'Those aged 35 and over went the least throughout.', 'Người từ 35 tuổi trở lên luôn đi ít nhất.'),
        X('cin-o5', 'luôn đứng thứ hai', { w: ['y714'], r: [...a('y714', 5), ...a('y2535', 5)] }, 'Năm 1994, 25-35 (14,5%) nhỉnh hơn 7-14 (14%).'),
      ),
    ],
    main: {
      correct: ['y1524', 'y35'],
      why: {
        y1524: [true, 'cao nhất ở mọi năm.'], y35: [true, 'thấp nhất ở mọi năm.'],
        y714: [false, 'ở giữa, đi sát 25-35: gộp lại.'], y2535: [false, 'ở giữa, đi sát 7-14: gộp lại.'],
      },
      groups: [{ key: 'g1', members: ['y714', 'y2535'], name: '7-14 · 25-35', preview: '7-14, 25-35: từ 4,5–11% năm 1984 lên 30–31% năm 2003.' }],
    },
    walk: {
      y1524: [
        Q('Từ đầu tới cuối', 'với một đường, nói điểm đầu, điểm cuối, rồi đỉnh nếu đỉnh không nằm ở cuối.',
          R('cin-a1', '16% năm 1984, lên đỉnh 57% năm 2002, rồi 52,5% năm 2003', { r: a('y1524', 0, 10, 11) }, 'The figure for 15 to 24-year-olds rose from 16% in 1984 to a peak of 57% in 2002, before dipping to 52.5% in 2003.', 'Tỷ lệ ở nhóm 15–24 tuổi tăng từ 16% năm 1984 lên đỉnh 57% năm 2002, rồi giảm nhẹ còn 52,5% năm 2003.'),
          X('cin-a2', 'Lên đỉnh 57% năm 2003', { r: a('y1524', 10, 11) }, 'Đỉnh 57% là năm 2002; năm 2003 còn 52,5%.'),
          X('cin-a3', '16% năm 1984, lên 44,5% năm 2003', { r: a('y1524', 5, 11) }, '44,5% là năm 1994; năm 2003 là 52,5%.'),
        ),
        Q('Đường đi có đều không?', 'đường đi lên nhưng có vài lần tụt thì nói "with some fluctuations" hoặc kể năm tụt.',
          R('cin-a4', 'Tăng nhưng có hai lần tụt, năm 1996 và 2000', { r: a('y1524', 5, 6, 7, 8) }, 'Its rise was not steady, with drops in 1996 and 2000.', 'Đà tăng không đều, có những lần giảm vào năm 1996 và 2000.'),
          X('cin-a5', 'Tăng đều mỗi năm', { r: a('y1524', 5, 6) }, 'Năm 1996 tụt từ 44,5% xuống 35%.'),
        ),
      ],
      y35: [
        Q('Từ đầu tới cuối', 'nhóm thấp nhất vẫn cần số đầu và số cuối; nếu tăng gấp nhiều lần thì nói ra.',
          R('cin-b1', 'Từ 1,5% lên 13,5%, gấp chín lần nhưng vẫn thấp nhất', { r: a('y35', 0, 11) }, 'Attendance among the over-35s grew from just 1.5% to 13.5%, a ninefold increase, yet it remained the lowest.', 'Tỷ lệ ở nhóm trên 35 tuổi tăng từ chỉ 1,5% lên 13,5%, gấp chín lần, nhưng vẫn thấp nhất.'),
          X('cin-b2', 'Từ 1,5% lên 30%', { r: a('y2535', 11) }, '30% là của 25-35 năm 2003.'),
        ),
      ],
      g1: [
        Q('Cả nhóm nói thế nào?', 'hai đường đi sát nhau thì gộp: nói khoảng số đầu và khoảng số cuối.',
          R('cin-c1', 'Từ 4,5–11% năm 1984 lên 30–31% năm 2003', { r: [...a('y714', 0, 11), ...a('y2535', 0, 11)] }, 'The 7-14 and 25-35 age groups followed similar paths, climbing from 4.5–11% in 1984 to around 30% in 2003.', 'Hai nhóm 7–14 và 25–35 tuổi đi theo hướng giống nhau, tăng từ 4,5–11% năm 1984 lên khoảng 30% năm 2003.'),
          X('cin-c2', 'Từ 11–16% lên 31–52,5%', { r: a('y1524', 0, 11) }, '16% và 52,5% là của nhóm 15-24.'),
        ),
        Q('Một chi tiết trong nhóm', 'trong nhóm, chỉ thêm chi tiết khi hai đường gặp hoặc vượt nhau.',
          R('cin-c3', '25-35 nhỉnh hơn 7-14 năm 1994 và gần bằng năm 2003', { r: [...a('y714', 5, 11), ...a('y2535', 5, 11)] }, 'The 25-35 group briefly overtook the 7-14 group in 1994 and almost caught up with it again by 2003 (30% against 31%).', 'Nhóm 25–35 vượt nhóm 7–14 trong thời gian ngắn năm 1994 và gần đuổi kịp lần nữa vào năm 2003 (30% so với 31%).'),
        ),
      ],
    },
    walkLabel: 'Đi từng nhóm tuổi',
    ways: [
      W('Theo lớn – nhỏ', ['y1524'], ['g1', 'y35'], 'là nhóm đi xem nhiều nhất (15-24)', 'là các nhóm còn lại, từ giữa xuống thấp nhất'),
      W('Theo lớn – nhỏ', ['y1524', 'y35'], ['g1'], 'là hai đầu: cao nhất và thấp nhất', 'là hai nhóm ở giữa, đi sát nhau'),
    ],
  },

  't1-china-food': {
    overview: [
      Q('Xu hướng chung', 'nhìn điểm đầu và điểm cuối của từng đường trước, rồi gom những đường đi cùng chiều.',
        X('chf-o1', 'Cả ba loại đều tăng', { r: a('salt', 0, 5) }, 'Salt đi từ 490 xuống 200.'),
        R('chf-o2', 'tăng, Salt giảm', { w: ['fish', 'meat'], r: [...a('fish', 0, 5), ...a('meat', 0, 5), ...a('salt', 0, 5)] }, 'Overall, the consumption of fish and meat rose over the period, whereas that of salt fell.', 'Nhìn chung, lượng cá và thịt được ăn tăng lên, còn muối giảm xuống.'),
        X('chf-o3', 'tăng, chỉ Meat giảm', { w: ['fish', 'salt'], s: [...a('salt'), ...a('meat')] }, 'Ngược lại: Meat tăng, Salt giảm.'),
      ),
      Q('Thứ hạng', 'tìm đường nằm trên cùng (hoặc dưới cùng) ở mọi năm; đó là điều dễ nói nhất trong tổng quan.',
        R('chf-o4', 'cao nhất suốt giai đoạn', { w: ['fish'] }, 'Fish was by far the most consumed food throughout.', 'Cá là thực phẩm được ăn nhiều nhất trong suốt giai đoạn.'),
        X('chf-o5', 'cao nhất, trừ năm 1995', { w: ['fish'], r: [...a('fish', 2), ...a('salt', 2)] }, 'Năm 1995 Fish 600 vẫn cao hơn Salt 360.'),
        X('chf-o6', 'luôn thấp nhất', { w: ['meat'], r: [...a('meat', 5), ...a('salt', 5)] }, 'Năm 2010 Meat bằng Salt (200), không còn thấp nhất.'),
      ),
    ],
    walk: {
      fish: [
        Q('Đi thế nào?', 'với mỗi đường, nói hướng chung trước, rồi mới nói chỗ đổi chiều.',
          R('chf-f1', 'Dao động tới 1995, rồi tăng đều tới cuối', { r: a('fish', 1, 2) }, 'Fish consumption fluctuated until 1995, before rising steadily for the rest of the period.', 'Lượng cá dao động tới năm 1995, rồi tăng đều tới cuối giai đoạn.'),
          X('chf-f2', 'Tăng đều suốt giai đoạn', { r: a('fish', 2) }, 'Năm 1995 Fish quay về 600.'),
        ),
        Q('Bắt đầu và kết thúc', 'mục nào cũng nên có ít nhất số đầu và số cuối.',
          R('chf-f3', 'Từ 600 lên 850 gram', { r: a('fish', 0, 5) }, 'It went from 600 grams per person per week in 1985 to 850 grams in 2010.', 'Nó đi từ 600 gram mỗi người mỗi tuần năm 1985 lên 850 gram năm 2010.'),
          X('chf-f4', 'Từ 600 lên 750 gram', { r: a('fish', 4, 5) }, '750 là năm 2005; năm 2010 là 850.'),
        ),
      ],
      salt: [
        Q('Đi thế nào?', 'năm nào cũng giảm thì nói "giảm đều", không cần kể từng năm.',
          R('chf-s1', 'Giảm đều suốt giai đoạn', { w: ['salt'] }, 'Salt consumption declined steadily over the 25 years.', 'Lượng muối giảm đều trong 25 năm.'),
          X('chf-s2', 'Giảm mạnh rồi chững lại', { w: ['salt'] }, 'Không có đoạn nào nằm yên; năm nào cũng giảm.'),
        ),
        Q('Mức thay đổi', 'đổi hai con số thành một mức: gấp đôi, một nửa, một phần ba… để câu gọn hơn.',
          R('chf-s3', 'Giảm hơn một nửa, từ 490 xuống 200', { r: a('salt', 0, 5) }, 'It more than halved, from 490 to 200 grams.', 'Nó giảm hơn một nửa, từ 490 xuống 200 gram.'),
          X('chf-s4', 'Giảm khoảng một phần ba', { r: a('salt', 0, 5) }, '490 xuống 200 là mất gần 60%, hơn một nửa.'),
        ),
        Q('So với loại khác', 'xem hai đường có gặp nhau không; điểm gặp là một chi tiết đáng nói.',
          R('chf-s5', 'bằng Salt năm 2010 (200)', { w: ['meat'], r: [...a('salt', 5), ...a('meat', 5)] }, 'By 2010, salt and meat were consumed in the same amount, at 200 grams.', 'Tới năm 2010, muối và thịt được ăn bằng nhau, 200 gram.'),
          X('chf-s6', 'vượt Salt năm 2005', { w: ['meat'], r: [...a('salt', 4), ...a('meat', 4)] }, 'Năm 2005 Meat 195, Salt 250.'),
        ),
      ],
      meat: [
        Q('Đi thế nào và mức thay đổi', 'một đường tăng chậm dần: nói "tăng đều rồi chậm lại", kèm mức (gấp đôi).',
          R('chf-m1', 'Tăng gấp đôi, chậm lại sau 2000', { r: a('meat', 0, 3, 5) }, 'Meat consumption doubled from 100 to 200 grams, with the growth slowing after 2000.', 'Lượng thịt tăng gấp đôi, từ 100 lên 200 gram, và tăng chậm lại sau năm 2000.'),
          X('chf-m2', 'Tăng gấp ba', { r: a('meat', 0, 5) }, '100 lên 200 là gấp đôi.'),
        ),
      ],
    },
    walkLabel: 'Đi từng đường',
    ways: [
      W('Theo chiều', ['fish', 'meat'], ['salt'], 'là những loại tăng (Fish, Meat)', 'là loại giảm (Salt)'),
      W('Theo lớn – nhỏ', ['fish'], ['salt', 'meat'], 'là loại luôn nhiều nhất (Fish)', 'là hai loại nhỏ hơn, gặp nhau ở 200 gram năm 2010'),
    ],
  },

  't1-uk-forest': {
    overview: [
      Q('Xu hướng chung', 'nhìn điểm đầu và điểm cuối của từng đường trước, rồi gom những đường đi cùng chiều.',
        R('ukf-o1', 'tăng, hai loại kia giảm', { w: ['paper'], r: [...a('*', 0), ...a('*', 2)] }, 'Overall, the production of paper and packaging increased, while that of sawn-wood and wood pulp fell.', 'Nhìn chung, sản lượng giấy và bao bì tăng, còn gỗ xẻ và bột gỗ giảm.'),
        X('ukf-o2', 'Cả ba loại đều tăng', { r: a('sawn', 0, 2) }, 'Sawn-wood đi từ 195 xuống 125 triệu tấn.'),
      ),
      Q('Thứ hạng', 'tìm đường nằm trên cùng ở mọi năm, rồi xem thứ hạng các đường còn lại có đổi không.',
        R('ukf-o3', 'luôn cao nhất, và ngày càng bỏ xa', { w: ['paper'] }, 'Paper and packaging was the largest product throughout, and its lead widened.', 'Giấy và bao bì luôn có sản lượng lớn nhất, và khoảng cách ngày càng lớn.'),
        X('ukf-o4', 'luôn thấp nhất', { w: ['sawn'], r: [...a('sawn', 0), ...a('pulp', 0)] }, 'Năm 1980, Wood pulp (170) thấp hơn Sawn-wood (195).'),
      ),
    ],
    walk: {
      paper: [
        Q('Đi lên thế nào?', 'đường tăng nhanh dần thì nói hai chặng: chặng đầu chậm, chặng sau nhanh.',
          R('ukf-p1', 'Tăng chậm tới 1990 (230 lên 250), rồi vọt lên 350 năm 2000', { r: a('paper', 0, 1, 2) }, 'Paper and packaging production rose slightly from 230 to 250 million tonnes between 1980 and 1990, then jumped to 350 million tonnes by 2000.', 'Sản lượng giấy và bao bì tăng nhẹ từ 230 lên 250 triệu tấn trong giai đoạn 1980–1990, rồi tăng vọt lên 350 triệu tấn vào năm 2000.'),
          X('ukf-p2', 'Tăng đều từ 230 lên 350', { r: a('paper', 0, 1, 2) }, 'Chặng 1980–1990 chỉ tăng 20, chặng sau tăng 100.'),
          X('ukf-p3', 'Từ 250 lên 350', { r: a('paper', 0, 1) }, '250 là năm 1990; năm 1980 là 230.'),
        ),
      ],
      sawn: [
        Q('Đi xuống thế nào?', 'đường giảm suốt giai đoạn: nói số đầu, số cuối, và nói nó giảm liên tục.',
          R('ukf-s1', 'Giảm liên tục từ 195 xuống 125', { r: a('sawn', 0, 2) }, 'Sawn-wood production fell continuously, from 195 to 125 million tonnes.', 'Sản lượng gỗ xẻ giảm liên tục, từ 195 xuống 125 triệu tấn.'),
          X('ukf-s2', 'Giảm rồi tăng lại', { s: a('pulp') }, 'Đó là Wood pulp; Sawn-wood giảm ở cả hai chặng.'),
        ),
      ],
      pulp: [
        Q('Đường đi ra sao?', 'đường giảm rồi tăng lại: nói điểm thấp nhất ở giữa.',
          R('ukf-u1', 'Giảm từ 170 xuống 150 năm 1990, rồi nhích lên 160', { r: a('pulp', 0, 1, 2) }, 'Wood pulp dipped from 170 to 150 million tonnes in 1990 before recovering slightly to 160 million tonnes.', 'Bột gỗ giảm từ 170 xuống 150 triệu tấn năm 1990, rồi phục hồi nhẹ lên 160 triệu tấn.'),
          X('ukf-u2', 'Giữ nguyên ở khoảng 150', { r: a('pulp', 0, 2) }, '170 năm 1980, 160 năm 2000.'),
        ),
        Q('So với Sawn-wood', 'khi hai đường cắt nhau, nói năm chúng cắt và đường nào lên trên.',
          R('ukf-u3', 'Bằng Sawn-wood năm 1990 (150), rồi vượt lên', { r: [...a('pulp', 1, 2), ...a('sawn', 1, 2)] }, 'The two met at 150 million tonnes in 1990, after which wood pulp overtook sawn-wood.', 'Hai loại gặp nhau ở mức 150 triệu tấn năm 1990, sau đó bột gỗ vượt gỗ xẻ.'),
          X('ukf-u4', 'Luôn thấp hơn Sawn-wood', { r: [...a('pulp', 2), ...a('sawn', 2)] }, 'Năm 2000, Wood pulp 160, Sawn-wood 125.'),
        ),
      ],
    },
    walkLabel: 'Đi từng đường',
    ways: [
      W('Theo chiều', ['paper'], ['sawn', 'pulp'], 'là loại tăng (Paper & Packaging)', 'là hai loại giảm (Sawn-wood, Wood pulp)'),
    ],
  },

  't1-women-work': {
    overview: [
      Q('Xu hướng chung', 'nhiều đường thì đếm: bao nhiêu đường tăng, bao nhiêu đường giảm.',
        R('ww-o1', 'Phần lớn các nước tăng nhẹ, chỉ Iceland giảm', { r: [...a('*', 0), ...a('*', 3)] }, 'Overall, the employment rate for women rose slightly in most of the countries, with Iceland the only one to see a fall.', 'Nhìn chung, tỷ lệ phụ nữ có việc làm tăng nhẹ ở hầu hết các nước, chỉ Iceland giảm.'),
        X('ww-o2', 'Cả năm nước đều tăng mạnh', { r: [...a('iceland', 0, 3), ...a('canada', 0, 3)] }, 'Iceland giảm (81 xuống 78%), Canada chỉ tăng 1 điểm.'),
      ),
      Q('Khoảng cách giữa các nước', 'xem các đường có xích lại gần nhau không, hay khoảng cách vẫn lớn.',
        R('ww-o3', 'Khoảng cách vẫn rất lớn: Iceland gấp ba Turkey', { r: [...a('iceland', 3), ...a('turkey', 3)] }, 'There was a wide gap between the countries throughout, with Iceland’s rate about three times Turkey’s.', 'Khoảng cách giữa các nước luôn rất lớn, tỷ lệ của Iceland gấp khoảng ba lần Turkey.'),
        X('ww-o4', 'Các nước xích lại gần nhau', { r: [...a('iceland', 3), ...a('turkey', 3)] }, 'Năm 2009 vẫn chênh 53 điểm (78% và 25%).'),
      ),
    ],
    main: {
      correct: ['iceland', 'turkey'],
      why: {
        iceland: [true, 'cao nhất mọi năm, và là nước duy nhất giảm (81 xuống 78%).'],
        turkey: [true, 'thấp nhất mọi năm, giảm rồi quay lại 25%.'],
        canada: [false, 'tăng nhẹ giống Germany, Chile: gộp lại.'],
        germany: [false, 'tăng, giống Canada và Chile: gộp lại.'],
        chile: [false, 'tăng, giống Canada và Germany: gộp lại.'],
      },
      groups: [{ key: 'g1', members: ['canada', 'germany', 'chile'], name: 'Canada · Germany · Chile', preview: 'Canada, Germany, Chile: đều tăng, từ 1 tới 6 điểm.' }],
    },
    walk: {
      iceland: [
        Q('Từ đầu tới cuối', 'đường gần như phẳng rồi đổi ở cuối: nói "remained … before …".',
          R('ww-i1', 'Giữ 81% tới 2007, rồi giảm còn 78% năm 2009', { r: a('iceland', 0, 2, 3) }, 'Iceland’s rate remained at 81% until 2007, before falling to 78% in 2009.', 'Tỷ lệ của Iceland giữ ở 81% tới năm 2007, rồi giảm còn 78% năm 2009.'),
          X('ww-i2', 'Giảm đều từ 81% xuống 78%', { r: a('iceland', 0, 1, 2, 3) }, 'Ba mốc đầu đều là 81%, chỉ giảm ở chặng cuối.'),
        ),
      ],
      turkey: [
        Q('Từ đầu tới cuối', 'đường giảm rồi quay về chỗ cũ: nói điểm thấp nhất và nói nó quay lại mức ban đầu.',
          R('ww-t1', 'Giảm từ 25% xuống 22% năm 2005, rồi quay lại 25%', { r: a('turkey', 0, 1, 3) }, 'Turkey had the lowest rate, which dipped from 25% to 22% in 2005 before returning to 25%.', 'Turkey có tỷ lệ thấp nhất, giảm từ 25% xuống 22% năm 2005 rồi quay lại 25%.'),
          X('ww-t2', 'Tăng từ 22% lên 25%', { r: a('turkey', 0, 1) }, 'Năm 2003 là 25%, không phải 22%.'),
        ),
      ],
      g1: [
        Q('Cả nhóm nói thế nào?', 'nhóm cùng xu hướng: nói chung chiều, rồi nêu mức tăng nhỏ nhất và lớn nhất.',
          R('ww-g1', 'Đều tăng: Canada chỉ 1 điểm (69 lên 70%), Germany và Chile 6 điểm', { r: [...a('canada', 0, 3), ...a('germany', 0, 3), ...a('chile', 0, 3)] }, 'The rates in Canada, Germany and Chile all rose, by just one point in Canada (69% to 70%) and by six points in both Germany and Chile.', 'Tỷ lệ ở Canada, Germany và Chile đều tăng, ở Canada chỉ 1 điểm (69% lên 70%), còn ở Germany và Chile là 6 điểm.'),
          X('ww-g2', 'Đều tăng khoảng 10 điểm', { r: [...a('germany', 0, 3), ...a('chile', 0, 3)] }, 'Germany 59→65%, Chile 35→41%: 6 điểm; Canada 1 điểm.'),
        ),
        Q('Mức năm cuối', 'trong nhóm, nói mức của từng nước năm cuối nếu chúng khác nhau xa.',
          R('ww-g3', 'Năm 2009: Canada 70%, Germany 65%, Chile chỉ 41%', { r: [...a('canada', 3), ...a('germany', 3), ...a('chile', 3)] }, 'By 2009, the figures stood at 70%, 65% and 41% respectively.', 'Đến năm 2009, các con số lần lượt là 70%, 65% và 41%.'),
          X('ww-g4', 'Năm 2009: cả ba đều trên 60%', { r: a('chile', 3) }, 'Chile chỉ 41%.'),
        ),
      ],
    },
    walkLabel: 'Đi từng nước',
    ways: [
      W('Theo chiều', ['g1'], ['iceland', 'turkey'], 'là các nước tăng (Canada, Germany, Chile)', 'là hai nước không tăng: Iceland giảm, Turkey quay về chỗ cũ'),
    ],
  },

  't1-household-devices': {
    overview: [
      Q('Xu hướng chung', 'nhìn điểm đầu và điểm cuối của từng đường trước.',
        R('hd-o1', 'Cả bốn loại đều tăng', { r: [...a('*', 1), ...a('*', 4)] }, 'Overall, ownership of all four devices increased over the 20 years.', 'Nhìn chung, tỷ lệ sở hữu cả bốn loại thiết bị đều tăng trong 20 năm.'),
        X('hd-o2', 'giảm sau 2010', { w: ['mp3'], r: a('mp3', 3, 4) }, 'MP3 player đi từ 28% lên 30% trong 2010–2015.'),
      ),
      Q('Thứ hạng cuối kỳ', 'nhìn năm cuối: đường nào dẫn đầu, đường nào tụt xuống cuối.',
        R('hd-o3', 'gần như nhà nào cũng có, MP3 player tụt xuống cuối', { w: ['mobile', 'computer'], r: [...a('mobile', 4), ...a('computer', 4), ...a('mp3', 4)] }, 'Mobile phones and computers became almost universal, whereas MP3 players ended up as the least common device.', 'Điện thoại di động và máy tính gần như nhà nào cũng có, còn máy MP3 trở thành thiết bị ít phổ biến nhất.'),
        X('hd-o4', 'phổ biến nhất năm 2015', { w: ['tablet'], r: [...a('tablet', 4), ...a('mobile', 4)] }, 'Tablet 80%, Mobile 95%.'),
      ),
    ],
    main: {
      correct: ['tablet', 'mp3'],
      why: {
        tablet: [true, 'có muộn nhất (từ 2000) nhưng tăng nhanh nhất, nhất là 2005–2010.'],
        mp3: [true, 'tăng chậm nhất, từ dẫn đầu năm 1995 xuống cuối.'],
        mobile: [false, 'đi cùng Computer, cùng điểm đầu và gần cùng điểm cuối: gộp lại.'],
        computer: [false, 'gộp với Mobile.'],
      },
      groups: [{ key: 'g1', members: ['mobile', 'computer'], name: 'Mobile · Computer', preview: 'Mobile, Computer: cùng từ 8% năm 1995 lên 92–95% năm 2015.' }],
    },
    walk: {
      tablet: [
        Q('Đi lên thế nào?', 'thứ chưa có ở năm đầu: nói năm nó xuất hiện, rồi chặng tăng mạnh nhất.',
          R('hd-t1', 'Có từ 2000 (2%), vọt từ 10% lên 62% trong 2005–2010, đạt 80% năm 2015', { r: a('tablet', 1, 2, 3, 4) }, 'Tablets, first recorded in 2000 at 2%, surged from 10% to 62% between 2005 and 2010 and reached 80% in 2015.', 'Máy tính bảng, lần đầu có số liệu năm 2000 với 2%, tăng vọt từ 10% lên 62% trong giai đoạn 2005–2010 và đạt 80% năm 2015.'),
          X('hd-t2', 'Từ 0% năm 1995 lên 80%', { r: a('tablet', 1) }, 'Năm 1995 Tablet chưa có số liệu, không phải 0%.'),
          X('hd-t3', 'Tăng đều khoảng 20 điểm mỗi mốc', { r: a('tablet', 1, 2, 3) }, '2000–2005 chỉ tăng 8 điểm, 2005–2010 tăng 52 điểm.'),
        ),
      ],
      mp3: [
        Q('Đi lên thế nào?', 'đường tăng chậm: nói số đầu và số cuối, và nói nó bị các đường khác vượt.',
          R('hd-m1', 'Tăng chậm từ 15% lên 30%, từ dẫn đầu xuống cuối', { r: a('mp3', 0, 4) }, 'MP3 players, the most common device in 1995 at 15%, rose only gradually to 30% and ended up the least common.', 'Máy MP3, phổ biến nhất năm 1995 với 15%, chỉ tăng dần lên 30% và cuối cùng ít phổ biến nhất.'),
          X('hd-m2', 'Từ 15% lên 80%', { r: a('tablet', 4) }, '80% là của Tablet năm 2015.'),
        ),
      ],
      g1: [
        Q('Cả nhóm nói thế nào?', 'hai đường cùng điểm đầu, gần cùng điểm cuối: gộp, rồi nói chỗ chúng khác nhau.',
          R('hd-g1', 'Cùng từ 8% lên 92–95%', { r: [...a('mobile', 0, 4), ...a('computer', 0, 4)] }, 'Mobile phones and computers both started at 8% in 1995 and reached 95% and 92% respectively in 2015.', 'Điện thoại di động và máy tính đều bắt đầu ở 8% năm 1995 và đạt lần lượt 95% và 92% năm 2015.'),
          X('hd-g2', 'Cùng từ 15% lên 95%', { r: a('mp3', 0) }, '15% là MP3 player năm 1995.'),
        ),
        Q('Hai đường khác nhau ở đâu?', 'trong nhóm, nói chỗ hai đường tách ra rồi gặp lại.',
          R('hd-g3', 'Mobile vọt lên 60% ngay năm 2000, Computer tăng đều hơn', { r: [...a('mobile', 1), ...a('computer', 1)] }, 'However, mobile ownership jumped to 60% as early as 2000, while computer ownership climbed more steadily.', 'Tuy nhiên, tỷ lệ có điện thoại di động vọt lên 60% ngay từ năm 2000, còn máy tính tăng đều hơn.'),
          X('hd-g4', 'Computer vượt Mobile năm 2010', { r: [...a('mobile', 3), ...a('computer', 3)] }, 'Năm 2010 Computer 72%, Mobile 85%.'),
        ),
      ],
    },
    walkLabel: 'Đi từng thiết bị',
    ways: [
      W('Theo lớn – nhỏ', ['g1'], ['tablet', 'mp3'], 'là hai thiết bị phổ biến nhất (Mobile, Computer)', 'là hai thiết bị còn lại: Tablet tăng nhanh, MP3 player tăng chậm'),
      W('Tách ngoại lệ', ['g1', 'tablet'], ['mp3'], 'là ba thiết bị tăng mạnh', 'là MP3 player, tăng chậm và tụt xuống cuối'),
    ],
  },
};
