import { cells, Q, R, W, X, type T1Choose } from './types';

const a = cells('a');

export const BARS: Record<string, T1Choose> = {
  't1-fruit-veg': {
    overview: [
      Q('Xu hướng chung', 'nhìn năm đầu và năm cuối của từng màu, rồi xem có màu nào đi ngược không.',
        R('fv-o1', 'Cả ba nhóm đều tăng', { r: [...a('*', 0), ...a('*', 7)] }, 'Overall, the proportion of people eating five portions a day rose in all three groups.', 'Nhìn chung, tỷ lệ người ăn đủ năm phần mỗi ngày tăng ở cả ba nhóm.'),
        X('fv-o2', 'Cả ba nhóm tăng đều tới 2008', { r: a('women', 5, 7) }, 'Cả ba nhóm đều giảm nhẹ ở cuối, ví dụ Women từ 35% năm 2006 xuống 30%.'),
      ),
      Q('Thứ hạng', 'cột nhiều màu theo năm: hỏi màu nào cao nhất, màu nào thấp nhất ở mọi năm.',
        R('fv-o3', 'luôn cao nhất', { w: ['women'] }, 'Women were the most likely to eat five portions a day in every year.', 'Phụ nữ luôn là nhóm có tỷ lệ ăn đủ năm phần mỗi ngày cao nhất.'),
        R('fv-o4', 'thấp nhất, chỉ bằng Men năm 2007', { w: ['children'], r: [...a('children', 6), ...a('men', 6)] }, 'Children generally had the lowest figure, drawing level with men only in 2007.', 'Trẻ em thường có tỷ lệ thấp nhất, chỉ bằng nam giới vào năm 2007.'),
        X('fv-o5', 'thấp nhất mọi năm', { w: ['men'], r: [...a('men', 0), ...a('children', 0)] }, 'Children (12%) thấp hơn Men (17%) gần như mọi năm.'),
      ),
    ],
    walk: {
      women: [
        Q('Đi lên thế nào?', 'nói số đầu, đỉnh, và số cuối nếu đỉnh nằm ở giữa.',
          R('fv-w1', 'Từ 22% lên đỉnh 35% năm 2006, rồi còn 30% năm 2008', { r: a('women', 0, 5, 7) }, 'The figure for women rose from 22% in 2001 to a peak of 35% in 2006, then fell back to 30% in 2008.', 'Tỷ lệ ở phụ nữ tăng từ 22% năm 2001 lên đỉnh 35% năm 2006, rồi giảm còn 30% năm 2008.'),
          X('fv-w2', 'Đỉnh 35% năm 2008', { r: a('women', 5, 7) }, 'Đỉnh là năm 2006; năm 2008 là 30%.'),
        ),
      ],
      men: [
        Q('Đi lên thế nào?', 'đường đứng yên rồi mới tăng: nói nó đứng yên tới năm nào.',
          R('fv-m1', 'Giữ 17% tới 2003, lên 27% năm 2006–2007, còn 26% năm 2008', { r: a('men', 0, 2, 5, 6, 7) }, 'Among men, the rate stayed at 17% until 2003, rose to 27% in 2006 and 2007, and edged down to 26% in 2008.', 'Ở nam giới, tỷ lệ giữ ở 17% tới năm 2003, tăng lên 27% năm 2006 và 2007, rồi giảm nhẹ còn 26% năm 2008.'),
          X('fv-m2', 'Tăng từ 17% lên 30%', { r: a('women', 7) }, '30% là của Women năm 2008.'),
        ),
      ],
      children: [
        Q('Đi lên thế nào?', 'nhóm thấp nhất mà tăng gấp đôi thì nói "doubled".',
          R('fv-c1', 'Giữ 12% tới 2003, lên 27% năm 2007 (hơn gấp đôi), còn 24% năm 2008', { r: a('children', 0, 2, 6, 7) }, 'Children’s consumption was flat at 12% until 2003, then more than doubled to 27% in 2007, before dropping to 24%.', 'Tỷ lệ ở trẻ em đứng yên ở 12% tới năm 2003, rồi tăng hơn gấp đôi lên 27% năm 2007, trước khi giảm còn 24%.'),
          X('fv-c2', 'Tăng đều từ 12% lên 24%', { r: a('children', 0, 1, 2) }, 'Ba năm đầu đứng yên ở 12%, năm 2007 lên 27% rồi giảm.'),
        ),
        Q('So với Men', 'khi hai nhóm gặp nhau, nói năm gặp và con số.',
          R('fv-c3', 'Bằng Men năm 2007 (27%)', { r: [...a('children', 6), ...a('men', 6)] }, 'In 2007, children caught up with men at 27%.', 'Năm 2007, trẻ em đuổi kịp nam giới ở mức 27%.'),
          X('fv-c4', 'Vượt Men năm 2008', { r: [...a('children', 7), ...a('men', 7)] }, 'Năm 2008 Children 24%, Men 26%.'),
        ),
      ],
    },
    walkLabel: 'Đi từng nhóm',
    ways: [
      W('Theo lớn – nhỏ', ['women'], ['men', 'children'], 'là nhóm cao nhất (Women)', 'là hai nhóm thấp hơn, gặp nhau năm 2007'),
      W('Theo lớn – nhỏ', ['women', 'men'], ['children'], 'là hai nhóm người lớn, luôn cao hơn', 'là trẻ em, thấp nhất'),
    ],
  },

  't1-sports-males': {
    byCol: true,
    overview: [
      Q('So sánh hai nhóm', 'với biểu đồ cột hai màu, hỏi trước: màu nào cao hơn ở hầu hết các nhóm?',
        R('sp-o1', 'Ở hầu hết các môn, thích xem nhiều hơn thích chơi', { w: ['a.watch', 'a.play'], s: [...a('*', 0), ...a('*', 1), ...a('*', 2), ...a('*', 3), ...a('*', 5)] }, 'Overall, watching was more popular than taking part in most of the sports.', 'Nhìn chung, xem phổ biến hơn chơi ở hầu hết các môn.'),
        X('sp-o2', 'Hai nhóm gần ngang nhau ở hầu hết các môn', { s: [...a('*', 0), ...a('*', 5)] }, 'Football và Horse riding chênh gần 30 điểm.'),
      ),
      Q('Điểm khác thường', 'luôn tìm cái đi ngược số đông; nó thường là điều thứ hai trong tổng quan.',
        R('sp-o3', 'Fishing là môn duy nhất chơi nhiều hơn xem', { r: a('*', 4) }, 'Fishing was the only exception, being far more popular to do than to watch.', 'Fishing là ngoại lệ duy nhất: được thích chơi hơn hẳn thích xem.'),
        X('sp-o4', 'Badminton là môn duy nhất chơi nhiều hơn xem', { r: a('*', 3) }, 'Badminton: 29% xem, 25% chơi, vẫn xem nhiều hơn.'),
      ),
    ],
    main: {
      correct: ['0', '4', '5'],
      why: {
        '0': [true, 'được xem nhiều nhất (45%) và ít người chơi nhất (10%).'],
        '4': [true, 'ngược số đông: chơi 50%, xem 15%.'],
        '5': [true, 'được xem nhiều nhất, ngang Football (45%).'],
        '1': [false, 'xem nhiều hơn chơi một chút, giống hai môn bên cạnh: gộp lại.'],
        '2': [false, 'xem nhiều hơn chơi khoảng 12 điểm, không có gì nổi bật: gộp lại.'],
        '3': [false, 'gần ngang nhau, nằm giữa: gộp lại.'],
      },
      groups: [{ key: 'g1', members: ['1', '2', '3'], name: 'Rugby · Basketball · Badminton', preview: 'Rugby, Basketball, Badminton: xem 29–37,5%, chơi 20–25%.' }],
    },
    walk: {
      '0': [
        Q('Xem hay chơi nhiều hơn, chênh bao nhiêu?', 'nói con số của cả hai màu, rồi nói khoảng cách giữa chúng.',
          R('sp-a1', 'Xem 45%, chơi 10%: chênh 35 điểm', { r: a('*', 0) }, 'Football was watched by 45% of young men, but only 10% preferred to play it.', '45% nam thanh niên thích xem bóng đá, nhưng chỉ 10% thích chơi.'),
          X('sp-a2', 'Xem 45%, chơi 18%', { r: a('play', 0, 5) }, '18% là của Horse riding; Football chỉ 10%.'),
        ),
      ],
      '4': [
        Q('Xem hay chơi nhiều hơn?', 'ngoại lệ đáng một câu riêng, có đủ hai con số.',
          R('sp-e1', 'Chơi 50%, xem 15%: ngược hẳn các môn khác', { r: a('*', 4) }, 'Fishing, by contrast, was preferred as an activity by 50%, compared with just 15% who liked watching it.', 'Ngược lại, 50% thích câu cá như một hoạt động, so với chỉ 15% thích xem.'),
          X('sp-e2', 'Chơi 50%, xem 25%', { r: a('watch', 4) }, 'Xem chỉ 15%.'),
        ),
      ],
      '5': [
        Q('So với môn khác', 'hai mục bằng nhau thì gộp vào một câu: "A and B were equally…".',
          R('sp-h1', 'Được xem nhiều nhất, ngang Football (45%)', { r: a('watch', 0, 5) }, 'Horse riding was as popular to watch as football, at 45%, while 18% wanted to ride.', 'Cưỡi ngựa được thích xem ngang bóng đá, 45%, còn 18% muốn tự cưỡi.'),
          X('sp-h2', 'Được xem nhiều hơn Football', { r: a('watch', 0, 5) }, 'Cả hai đều 45%.'),
        ),
      ],
      g1: [
        Q('Cả nhóm nói thế nào?', 'với nhóm mục ít nổi bật, chỉ nêu khoảng số (từ … đến …), không kể từng mục.',
          R('sp-g1', 'Xem nhiều hơn chơi: xem 29–37,5%, chơi 20–25%', { r: [...a('*', 1), ...a('*', 2), ...a('*', 3)] }, 'Rugby, basketball and badminton were all more popular to watch (29–37.5%) than to play (20–25%).', 'Rugby, bóng rổ và cầu lông đều được thích xem (29–37,5%) hơn thích chơi (20–25%).'),
          X('sp-g2', 'Xem 20–25%, chơi 29–37,5%', { s: [...a('*', 1), ...a('*', 2), ...a('*', 3)] }, 'Ngược rồi: xem mới là 29–37,5%.'),
          X('sp-g3', 'Chơi nhiều hơn xem ở cả ba môn', { s: [...a('*', 1), ...a('*', 2), ...a('*', 3)] }, 'Cả ba môn đều xem nhiều hơn.'),
        ),
      ],
    },
    walkLabel: 'Đi từng môn',
    ways: [
      W('Tách ngoại lệ', ['0', '5', 'g1'], ['4'], 'là các môn xem nhiều hơn chơi', 'là Fishing, môn duy nhất ngược lại'),
      W('Theo lớn – nhỏ', ['0', '5'], ['g1', '4'], 'là hai môn được xem nhiều nhất (45%)', 'là các môn còn lại, kết bằng Fishing'),
    ],
  },

  't1-waste-disposal': {
    overview: [
      Q('Xu hướng chung', 'nhìn năm đầu và năm cuối của từng màu, rồi gom những màu đi cùng chiều.',
        R('wd-o1', 'Landfill và Dumping in sea giảm, Burning lên xuống', { r: [...a('*', 0), ...a('*', 3)] }, 'Overall, the amount of waste sent to landfill or dumped at sea fell, while burning fluctuated.', 'Nhìn chung, lượng rác chôn lấp và đổ ra biển giảm, còn lượng rác đốt lên xuống thất thường.'),
        X('wd-o2', 'Cả ba cách đều giảm', { r: a('burning', 0, 3) }, 'Burning năm 2008 quay lại 65, bằng năm 2005.'),
      ),
      Q('Thứ hạng', 'so cột cao nhất ở năm đầu và năm cuối: thứ hạng có đổi không?',
        R('wd-o3', 'nhiều nhất năm 2005, nhưng Burning nhiều nhất năm 2008', { w: ['landfill'], r: [...a('landfill', 0), ...a('burning', 3)] }, 'Landfill was the main method in 2005, but burning had become the most common by 2008.', 'Chôn lấp là cách chính năm 2005, nhưng đến năm 2008 đốt đã thành cách phổ biến nhất.'),
        X('wd-o4', 'nhiều nhất cả bốn năm', { w: ['landfill'], r: [...a('landfill', 3), ...a('burning', 3)] }, 'Năm 2008, Burning (65) nhiều hơn Landfill (40).'),
      ),
    ],
    walk: {
      landfill: [
        Q('Qua bốn năm', 'đường giảm đều: nói mỗi năm giảm bao nhiêu nếu đều.',
          R('wd-l1', 'Giảm đều 10 triệu tấn mỗi năm, từ 70 xuống 40', { r: a('landfill', '*') }, 'Landfill fell steadily by 10 million tonnes a year, from 70 to 40 million tonnes.', 'Lượng rác chôn lấp giảm đều 10 triệu tấn mỗi năm, từ 70 xuống 40 triệu tấn.'),
          X('wd-l2', 'Giảm từ 70 xuống 50', { r: a('landfill', 2, 3) }, 'Năm 2008 là 40; 50 là năm 2007.'),
        ),
      ],
      burning: [
        Q('Qua bốn năm', 'đường lên xuống: nói điểm thấp nhất và nói nó quay về đâu.',
          R('wd-b1', 'Giảm từ 65 xuống 40 năm 2007, rồi vọt lại 65', { r: a('burning', 0, 2, 3) }, 'Burning dropped from 65 to 40 million tonnes in 2007 before bouncing back to 65 million tonnes in 2008.', 'Lượng rác đốt giảm từ 65 xuống 40 triệu tấn năm 2007, rồi tăng vọt trở lại 65 triệu tấn năm 2008.'),
          X('wd-b2', 'Tăng đều tới 65', { r: a('burning', 2) }, 'Năm 2007 tụt xuống 40.'),
        ),
      ],
      sea: [
        Q('Qua bốn năm', 'đường giảm có lúc đứng yên: nói chặng đứng yên.',
          R('wd-s1', 'Từ 55 xuống 50, giữ 50 năm 2007, còn 40 năm 2008', { r: a('sea', '*') }, 'Dumping at sea declined from 55 to 50 million tonnes, held steady in 2007 and fell to 40 million tonnes in 2008.', 'Lượng rác đổ ra biển giảm từ 55 xuống 50 triệu tấn, đứng yên năm 2007 rồi giảm còn 40 triệu tấn năm 2008.'),
          X('wd-s2', 'Từ 55 xuống 50, rồi tăng lại', { r: a('sea', 2, 3) }, 'Năm 2008 còn 40.'),
        ),
        Q('So với Landfill', 'hai cột bằng nhau ở năm cuối thì nói ra.',
          R('wd-s3', 'Bằng Landfill năm 2008 (40)', { r: [...a('sea', 3), ...a('landfill', 3)] }, 'By 2008, it matched landfill at 40 million tonnes.', 'Đến năm 2008, nó bằng chôn lấp ở mức 40 triệu tấn.'),
          X('wd-s4', 'Cao hơn Landfill năm 2008', { r: [...a('sea', 3), ...a('landfill', 3)] }, 'Cả hai đều 40 năm 2008.'),
        ),
      ],
    },
    walkLabel: 'Đi từng cách',
    ways: [
      W('Theo chiều', ['landfill', 'sea'], ['burning'], 'là hai cách giảm (Landfill, Dumping in sea)', 'là Burning, lên xuống rồi quay lại'),
    ],
  },

  't1-living-alone': {
    overview: [
      Q('Xu hướng chung', 'trục là năm: so năm đầu với năm cuối, và tìm năm mọi thứ đổi.',
        R('la-o1', 'Gần như không đổi tới 1950, rồi tăng mạnh ở mọi nhóm năm 2000', { s: [...a('*', 2), ...a('*', 3)] }, 'Overall, living alone was rare and changed little until 1950, then rose sharply in every age group by 2000.', 'Nhìn chung, sống một mình khá hiếm và ít thay đổi cho tới năm 1950, rồi tăng mạnh ở mọi nhóm tuổi vào năm 2000.'),
        X('la-o2', 'Tăng đều từ 1850 tới 2000', { s: [...a('*', 0), ...a('*', 1), ...a('*', 2)] }, 'Từ 1850 tới 1950 các nhóm gần như đứng yên ở 2–3,5%.'),
      ),
      Q('Nhóm tuổi', 'nhìn năm cuối: nhóm nào cao nhất, và có quy luật theo tuổi không.',
        R('la-o3', 'Càng lớn tuổi càng hay sống một mình', { s: a('*', 3) }, 'Older people were generally more likely to live alone.', 'Người lớn tuổi hơn thường hay sống một mình hơn.'),
        X('la-o4', 'cao nhất năm 2000', { w: ['a17'], r: [...a('a17', 3), ...a('a55', 3)] }, '17-26 chỉ 5%, 55-64 là 17%.'),
      ),
      Q('Ô không có số', 'ô trống không phải số 0: nói nhóm đó chưa có số liệu.',
        R('la-o5', '47-54 và 55-64 không có số liệu ở những năm đầu', { s: [...a('a47', 1), ...a('a55', 2)] }, 'There are no figures for the 47-54 group in 1850 or for the 55-64 group before 1950.', 'Không có số liệu cho nhóm 47–54 năm 1850, và cho nhóm 55–64 trước năm 1950.'),
        X('la-o6', '55-64 là 0% năm 1850', { s: a('a55', 2) }, 'Ô trống là không có số liệu, không phải 0%.'),
      ),
    ],
    main: {
      correct: ['a55', 'a47'],
      why: {
        a55: [true, 'cao nhất ở mọi năm có số liệu, 17% năm 2000.'],
        a47: [true, 'tăng mạnh nhất, từ 3,2% lên 13%.'],
        a17: [false, 'đi giống 27-36 và 37-46: gộp lại.'], a27: [false, 'gộp với 17-26 và 37-46.'], a37: [false, 'gộp với 17-26 và 27-36.'],
      },
      groups: [{ key: 'g1', members: ['a17', 'a27', 'a37'], name: '17-26 · 27-36 · 37-46', preview: '17-26, 27-36, 37-46: 2–3% tới 1950, lên 5–8% năm 2000.' }],
    },
    walk: {
      a55: [
        Q('Qua các năm', 'nhóm chỉ có số từ giữa giai đoạn: nói năm đầu tiên có số.',
          R('la-a1', 'Có số từ 1950 (9%), lên 17% năm 2000', { r: a('a55', 2, 3) }, 'The 55-64 group, first recorded in 1950 at 9%, rose to 17% in 2000, the highest of all.', 'Nhóm 55–64, lần đầu có số liệu năm 1950 với 9%, tăng lên 17% năm 2000, cao nhất trong các nhóm.'),
          X('la-a2', 'Từ 0% năm 1850 lên 17%', { s: a('a55', 2, 3) }, 'Năm 1850 và 1900 không có số liệu.'),
        ),
      ],
      a47: [
        Q('Qua các năm', 'nhóm tăng vọt ở chặng cuối: so số trước và sau chặng đó.',
          R('la-b1', 'Quanh 3–3,5% tới 1950, rồi vọt lên 13%', { r: a('a47', 1, 2, 3) }, 'The 47-54 group hovered around 3–3.5% until 1950, then jumped to 13% in 2000, the biggest increase.', 'Nhóm 47–54 dao động quanh 3–3,5% tới năm 1950, rồi vọt lên 13% năm 2000, mức tăng lớn nhất.'),
          X('la-b2', 'Từ 3,5% lên 17%', { r: a('a55', 3) }, '17% là của 55-64.'),
        ),
      ],
      g1: [
        Q('Cả nhóm nói thế nào?', 'nhiều nhóm đi giống nhau: nói khoảng số trước và khoảng số sau.',
          R('la-g1', '2–3% tới 1950, lên 5–8% năm 2000', { r: [...a('a17', 3), ...a('a27', 3), ...a('a37', 3)] }, 'The three youngest groups stayed at 2–3% until 1950 and rose to between 5% and 8% in 2000.', 'Ba nhóm trẻ nhất giữ ở mức 2–3% tới năm 1950 và tăng lên 5–8% năm 2000.'),
          X('la-g2', 'Đều giảm năm 2000', { r: [...a('a17', 3), ...a('a27', 3), ...a('a37', 3)] }, 'Cả ba đều tăng năm 2000 (5%, 8%, 7%).'),
        ),
        Q('Một chi tiết trong nhóm', 'nếu nhóm trẻ nhất đi khác một chút, nói ngắn.',
          R('la-g3', '17-26 còn giảm nhẹ trước 1950 (2,5 xuống 2%)', { r: a('a17', 0, 2) }, 'The youngest group even dipped slightly before 1950, from 2.5% to 2%.', 'Nhóm trẻ nhất còn giảm nhẹ trước năm 1950, từ 2,5% xuống 2%.'),
        ),
      ],
    },
    walkLabel: 'Đi từng nhóm tuổi',
    ways: [
      W('Theo lớn – nhỏ', ['a55', 'a47'], ['g1'], 'là hai nhóm lớn tuổi, cao nhất và tăng mạnh nhất', 'là ba nhóm trẻ hơn'),
    ],
  },

  't1-urban-population': {
    overview: [
      Q('Xu hướng chung', 'cột có số dự kiến: câu về năm đó phải nói "is expected to", không nói như đã xảy ra.',
        R('up-o1', 'Mọi vùng đều tăng, và dự kiến còn tăng tới 2030', { s: a('*', '*') }, 'Overall, the urban population grew in every region and is expected to keep rising until 2030.', 'Nhìn chung, dân số thành thị tăng ở mọi khu vực và dự kiến tiếp tục tăng tới năm 2030.'),
        X('up-o2', 'dự kiến giảm năm 2030', { w: ['africa'], r: a('africa', 1, 2) }, 'Africa dự kiến 51%, cao hơn 39% năm 2000.'),
      ),
      Q('Thứ hạng', 'tìm màu cao nhất ở mọi năm.',
        R('up-o3', 'luôn cao nhất', { w: ['latam'] }, 'Latin America had the highest proportion of city dwellers throughout.', 'Mỹ Latinh luôn có tỷ lệ dân thành thị cao nhất.'),
        X('up-o4', 'luôn thấp nhất', { w: ['asia'], r: [...a('asia', 0), ...a('africa', 0)] }, 'Asia (14%) cao hơn Africa (12%) năm 1950.'),
      ),
    ],
    main: {
      correct: ['latam', 'world'],
      why: {
        latam: [true, 'cao nhất mọi năm.'],
        world: [true, 'mức chung của cả thế giới, dùng để so các vùng.'],
        africa: [false, 'đi gần giống Asia: gộp lại.'], asia: [false, 'đi gần giống Africa: gộp lại.'],
      },
      groups: [{ key: 'g1', members: ['africa', 'asia'], name: 'Africa · Asia', preview: 'Africa, Asia: từ 12–14% lên 39% năm 2000, dự kiến 51–56%.' }],
    },
    walk: {
      latam: [
        Q('Qua các năm', 'nói số đầu, số giữa, và số dự kiến bằng "is expected to".',
          R('up-l1', 'Từ 42% lên 70% năm 2000, dự kiến 80% năm 2030', { r: a('latam', '*') }, 'Latin America’s urban population rose from 42% in 1950 to 70% in 2000 and is expected to reach 80% by 2030.', 'Dân số thành thị của Mỹ Latinh tăng từ 42% năm 1950 lên 70% năm 2000 và dự kiến đạt 80% vào năm 2030.'),
          X('up-l2', 'Đã đạt 80% năm 2000', { r: a('latam', 1, 2) }, '80% là số dự kiến năm 2030; năm 2000 là 70%.'),
        ),
      ],
      world: [
        Q('Mức chung', 'mục "cả thế giới" là thước đo: nói số, rồi so các vùng cao hơn hay thấp hơn nó.',
          R('up-w1', 'Từ 30% lên 48%, dự kiến 60%', { r: a('world', '*') }, 'Worldwide, the figure rose from 30% to 48% and is predicted to hit 60% in 2030.', 'Trên toàn thế giới, tỷ lệ này tăng từ 30% lên 48% và được dự báo đạt 60% năm 2030.'),
          X('up-w2', 'Từ 30% lên 70%', { r: a('latam', 1) }, '70% là Latin America năm 2000.'),
        ),
        Q('So với các vùng', 'so từng vùng với mức chung: cao hơn hay thấp hơn.',
          R('up-w3', 'Chỉ Latin America cao hơn mức chung', { s: [...a('world'), ...a('latam')] }, 'Only Latin America was above the world average.', 'Chỉ Mỹ Latinh cao hơn mức trung bình của thế giới.'),
          X('up-w4', 'Asia cao hơn mức chung năm 2030', { r: [...a('asia', 2), ...a('world', 2)] }, 'Asia dự kiến 56%, thế giới 60%.'),
        ),
      ],
      g1: [
        Q('Cả nhóm nói thế nào?', 'hai mục đi gần giống nhau: gộp, nêu khoảng số ở mỗi mốc.',
          R('up-g1', 'Từ 12–14% lên 39% năm 2000, dự kiến 51–56%', { r: [...a('africa', '*'), ...a('asia', '*')] }, 'Africa and Asia followed a similar path, climbing from 12–14% to 39% in 2000, and are expected to reach 51% and 56% respectively.', 'Châu Phi và châu Á đi theo hướng giống nhau, tăng từ 12–14% lên 39% năm 2000, và dự kiến đạt lần lượt 51% và 56%.'),
          X('up-g2', 'Cả hai đã vượt 50% năm 2000', { r: [...a('africa', 1), ...a('asia', 1)] }, 'Năm 2000 cả hai 39%; 51–56% là dự kiến 2030.'),
        ),
        Q('Tốc độ', 'nhóm thấp mà tăng nhanh nhất: nói nó tăng gấp mấy lần.',
          R('up-g3', 'Tăng nhanh nhất: gấp khoảng bốn lần từ 1950 tới 2030', { r: [...a('africa', 0, 2), ...a('asia', 0, 2)] }, 'These two regions are growing fastest, with their urban share set to roughly quadruple between 1950 and 2030.', 'Hai khu vực này tăng nhanh nhất, tỷ lệ dân thành thị dự kiến tăng khoảng bốn lần từ 1950 tới 2030.'),
          X('up-g4', 'Tăng chậm hơn Latin America', { r: [...a('africa', 0, 2), ...a('latam', 0, 2)] }, 'Africa 12→51%, Latin America chỉ 42→80%.'),
        ),
      ],
    },
    walkLabel: 'Đi từng vùng',
    ways: [
      W('Theo lớn – nhỏ', ['latam', 'world'], ['g1'], 'là Latin America và mức chung của thế giới', 'là Africa và Asia, thấp hơn nhưng tăng nhanh hơn'),
    ],
  },
};
