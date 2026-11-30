import { cells, Q, R, W, X, type T1Choose } from './types';

const a = cells('a'), b = cells('b');

export const PIES: Record<string, T1Choose> = {
  't1-music-sales': {
    overview: [
      Q('Phần lớn nhất', 'với nhiều biểu đồ tròn theo năm, tìm phần lớn nhất ở mọi năm trước.',
        R('ms-o1', 'lớn nhất cả ba năm, bỏ xa các thể loại khác', { w: ['rock'] }, 'Overall, rock was by far the best-selling genre in all three years.', 'Nhìn chung, rock luôn là thể loại bán chạy nhất trong cả ba năm, bỏ xa các thể loại khác.'),
        X('ms-o2', 'lớn thứ hai cả ba năm', { w: ['alt'], r: [...a('alt', 1), ...a('rnb', 1)] }, 'Năm 2009, R&B (22%) lớn hơn Alternative (20%).'),
      ),
      Q('Thay đổi', 'so năm đầu với năm cuối của từng phần; tìm phần tăng và phần đứng yên.',
        R('ms-o3', 'là thể loại duy nhất tăng rõ', { w: ['country'] }, 'Country was the only genre to grow noticeably, while the others changed little or fell slightly.', 'Country là thể loại duy nhất tăng rõ, các thể loại khác ít thay đổi hoặc giảm nhẹ.'),
        X('ms-o4', 'tăng gấp đôi', { w: ['jazz'], r: a('jazz', '*') }, 'Jazz giữ 3% cả ba năm.'),
      ),
    ],
    main: {
      correct: ['rock', 'country', 'jazz'],
      why: {
        rock: [true, 'lớn nhất, 39–40% mọi năm.'], country: [true, 'tăng duy nhất, 13 lên 18%.'], jazz: [true, 'nhỏ nhất và không đổi, 3%.'],
        rnb: [false, 'giảm nhẹ giống Alternative: gộp lại.'], alt: [false, 'giảm nhẹ giống R&B: gộp lại.'],
      },
      groups: [{ key: 'g1', members: ['rnb', 'alt'], name: 'R&B · Alternative', preview: 'R&B, Alternative: giảm nhẹ, 19–23%.' }],
    },
    walk: {
      rock: [
        Q('Qua ba năm', 'phần gần như không đổi: nói khoảng số và nói nó ổn định.',
          R('ms-r1', 'Gần như không đổi: 39%, 39%, rồi 40%', { r: a('rock', '*') }, 'Rock accounted for 39% of sales in 2008 and 2009 and 40% in 2010.', 'Rock chiếm 39% doanh số năm 2008 và 2009, và 40% năm 2010.'),
          X('ms-r2', 'Giảm từ 40% xuống 39%', { r: a('rock', 0, 2) }, 'Ngược lại: 39% năm 2008, 40% năm 2010.'),
        ),
      ],
      country: [
        Q('Qua ba năm', 'phần tăng đều qua các năm: nói đủ các mốc.',
          R('ms-c1', 'Tăng đều 13%, 16%, 18%', { r: a('country', '*') }, 'Country music rose steadily from 13% to 16% and then 18%.', 'Nhạc country tăng đều từ 13% lên 16% rồi 18%.'),
          X('ms-c2', 'Từ 13% lên 19%', { r: a('rnb', 2) }, '19% là của R&B năm 2010.'),
        ),
        Q('Thứ hạng thay đổi?', 'khi một phần tăng, xem nó có gần đuổi kịp phần khác không.',
          R('ms-c3', 'Năm 2010 gần bằng R&B (18% so với 19%)', { r: [...a('country', 2), ...a('rnb', 2)] }, 'By 2010, it had almost caught up with R&B (18% against 19%).', 'Đến năm 2010, nó gần đuổi kịp R&B (18% so với 19%).'),
          X('ms-c4', 'Vượt Alternative năm 2010', { r: [...a('country', 2), ...a('alt', 2)] }, 'Country 18%, Alternative 20%.'),
        ),
      ],
      jazz: [
        Q('Qua ba năm', 'phần nhỏ nhất và không đổi: một câu ngắn là đủ.',
          R('ms-j1', 'Giữ ở 3%, nhỏ nhất', { r: a('jazz', '*') }, 'Jazz remained the smallest genre at just 3% throughout.', 'Jazz vẫn là thể loại nhỏ nhất, chỉ 3% suốt ba năm.'),
          X('ms-j2', 'Giảm từ 13% xuống 3%', { r: a('country', 0) }, '13% là Country năm 2008; Jazz luôn 3%.'),
        ),
      ],
      g1: [
        Q('Cả nhóm nói thế nào?', 'hai phần cùng giảm nhẹ: gộp, nói mỗi phần giảm bao nhiêu.',
          R('ms-g1', 'Đều giảm 3 điểm: R&B 22 xuống 19%, Alternative 23 xuống 20%', { r: [...a('rnb', 0, 2), ...a('alt', 0, 2)] }, 'R&B and alternative both lost three points, falling to 19% and 20% respectively.', 'R&B và alternative đều giảm 3 điểm, lần lượt còn 19% và 20%.'),
          X('ms-g2', 'Đều tăng nhẹ', { r: [...a('rnb', 0, 2), ...a('alt', 0, 2)] }, 'R&B 22→19%, Alternative 23→20%.'),
        ),
      ],
    },
    walkLabel: 'Đi từng thể loại',
    ways: [
      W('Theo chiều', ['rock', 'country'], ['g1', 'jazz'], 'là hai thể loại tăng (Rock, Country)', 'là các thể loại giảm hoặc đứng yên'),
      W('Theo lớn – nhỏ', ['rock', 'g1'], ['country', 'jazz'], 'là ba thể loại lớn (Rock, R&B, Alternative)', 'là hai thể loại nhỏ hơn (Country, Jazz)'),
    ],
  },

  't1-car-sales': {
    nums: [42900, 71000, 85000],
    overview: [
      Q('Phần lớn nhất', 'với biểu đồ tròn theo năm, tìm phần lớn nhất ở mọi năm, rồi xem nó lớn lên hay nhỏ đi.',
        R('cs-o1', 'lớn nhất mọi năm, dù giảm dần', { w: ['sedan'] }, 'Overall, sedans made up the largest share of new car sales in every year, although their share shrank steadily.', 'Nhìn chung, sedan luôn chiếm phần lớn nhất trong doanh số xe mới, dù phần này giảm dần.'),
        X('cs-o2', 'chiếm ít hơn một nửa năm 2013', { w: ['sedan'], r: a('sedan', 2) }, 'Năm 2013 Sedans vẫn 51%, hơn một nửa.'),
      ),
      Q('Thay đổi', 'phần trăm luôn cộng lại 100%: một phần nhỏ đi thì phần khác phải lớn lên.',
        R('cs-o3', 'SUVs và Others tăng, lấy bớt phần của Sedans', { s: [...a('suv'), ...a('other')] }, 'SUVs and other vehicles gained ground at the expense of sedans.', 'SUV và các loại xe khác tăng, chiếm bớt phần của sedan.'),
        X('cs-o4', 'Cả ba loại đều giảm', { s: a('*', '*') }, 'Ba phần luôn cộng lại 100%: một phần giảm thì phần khác phải tăng.'),
      ),
      Q('Tổng số xe', 'đọc cả tiêu đề: tổng số ghi ở đó cũng là một điều đáng nói.',
        R('cs-o5', 'Tổng số xe bán ra gần gấp đôi (42.900 lên 85.000)', {}, 'The total number of new cars sold almost doubled, from 42,900 to 85,000.', 'Tổng số xe mới bán ra tăng gần gấp đôi, từ 42.900 lên 85.000 chiếc.'),
        X('cs-o6', 'Tổng số xe bán ra giảm', {}, 'Tiêu đề ghi 42.900 (1994), 71.000 (2004), 85.000 (2013).'),
      ),
    ],
    walk: {
      sedan: [
        Q('Qua ba năm', 'phần giảm đều: nói đủ ba mốc.',
          R('cs-s1', 'Giảm từ 74% xuống 62%, rồi 51%', { r: a('sedan', '*') }, 'The share of sedans dropped from 74% in 1994 to 62% in 2004 and 51% in 2013.', 'Phần của sedan giảm từ 74% năm 1994 xuống 62% năm 2004 và 51% năm 2013.'),
          X('cs-s2', 'Giảm từ 74% xuống 21%', { r: a('other', 1) }, '21% là của Others năm 2004.'),
        ),
      ],
      suv: [
        Q('Qua ba năm', 'phần tăng rồi đứng yên: nói năm nó dừng tăng.',
          R('cs-v1', 'Tăng từ 7% lên 17% năm 2004, rồi giữ nguyên', { r: a('suv', '*') }, 'SUVs rose from 7% to 17% between 1994 and 2004, then stayed the same.', 'SUV tăng từ 7% lên 17% trong giai đoạn 1994–2004, rồi giữ nguyên.'),
          X('cs-v2', 'Tăng đều tới 2013', { r: a('suv', 1, 2) }, '2004 và 2013 đều là 17%.'),
        ),
      ],
      other: [
        Q('Qua ba năm', 'phần tăng nhanh ở chặng sau: nói chặng nào tăng mạnh.',
          R('cs-t1', 'Tăng nhẹ lên 21%, rồi vọt lên 32% năm 2013', { r: a('other', '*') }, 'Other vehicles grew slowly from 19% to 21%, then jumped to 32% in 2013.', 'Các loại xe khác tăng chậm từ 19% lên 21%, rồi vọt lên 32% năm 2013.'),
          X('cs-t2', 'Lớn hơn Sedans năm 2013', { r: [...a('other', 2), ...a('sedan', 2)] }, 'Others 32%, Sedans 51%.'),
        ),
      ],
    },
    walkLabel: 'Đi từng loại xe',
    ways: [
      W('Theo chiều', ['sedan'], ['suv', 'other'], 'là loại giảm (Sedans)', 'là hai loại tăng (SUVs, Others)'),
    ],
  },

  't1-europe-spending': {
    overview: [
      Q('Thay đổi lớn nhất', 'hai biểu đồ tròn hai năm: xem phần lớn nhất có đổi chỗ không.',
        R('es-o1', 'Food lớn nhất năm 1958, Housing lớn nhất năm 2008', { r: [...a('food', 0), ...a('housing', 1)] }, 'Overall, food was the biggest expense in 1958, but housing had taken its place by 2008.', 'Nhìn chung, thực phẩm là khoản chi lớn nhất năm 1958, nhưng đến năm 2008 nhà ở đã thay chỗ.'),
        X('es-o2', 'Housing lớn nhất cả hai năm', { r: [...a('food', 0), ...a('housing', 0)] }, 'Năm 1958, Food 32%, Housing 22%.'),
      ),
      Q('Chiều thay đổi', 'đếm: bao nhiêu phần lớn lên, bao nhiêu phần nhỏ đi.',
        R('es-o3', 'Ba khoản tăng, ba khoản giảm', { s: a('*', '*') }, 'Spending on housing, travel and luxury goods rose, whereas the shares of food, clothing and entertainment fell.', 'Chi cho nhà ở, đi lại và hàng xa xỉ tăng, còn phần chi cho thực phẩm, quần áo và giải trí giảm.'),
        X('es-o4', 'Hầu hết các khoản giảm', { s: [...a('housing'), ...a('travel'), ...a('luxury')] }, 'Housing, Travel/transport, Luxury goods đều tăng.'),
      ),
    ],
    main: {
      correct: ['housing', 'food'],
      why: {
        housing: [true, 'lớn nhất năm 2008, tăng từ 22% lên 32%.'],
        food: [true, 'lớn nhất năm 1958, giảm mạnh nhất: 32% xuống 12%.'],
        travel: [false, 'tăng giống Luxury goods: gộp lại.'], luxury: [false, 'tăng giống Travel/transport: gộp lại.'],
        clothing: [false, 'giảm giống Entertainment: gộp lại.'], fun: [false, 'giảm giống Clothing: gộp lại.'],
      },
      groups: [
        { key: 'g1', members: ['travel', 'luxury'], name: 'Travel/transport · Luxury goods', preview: 'Travel/transport, Luxury goods: đều lên 17% (từ 7–8%).' },
        { key: 'g2', members: ['clothing', 'fun'], name: 'Clothing · Entertainment', preview: 'Clothing, Entertainment: giảm, còn 6–16%.' },
      ],
    },
    walk: {
      housing: [
        Q('Hai năm so nhau', 'với hai năm, nói số trước, số sau, và phần đó đứng thứ mấy.',
          R('es-h1', 'Tăng từ 22% lên 32%, thành khoản lớn nhất', { r: a('housing', '*') }, 'The proportion spent on housing rose from 22% to 32%, making it the largest category in 2008.', 'Phần chi cho nhà ở tăng từ 22% lên 32%, trở thành khoản lớn nhất năm 2008.'),
          X('es-h2', 'Tăng gấp đôi', { r: a('housing', '*') }, '22% lên 32%: chưa tới gấp đôi.'),
        ),
      ],
      food: [
        Q('Hai năm so nhau', 'phần giảm mạnh: đổi thành một mức ("chưa bằng một nửa") cho dễ hình dung.',
          R('es-f1', 'Giảm từ 32% xuống 12%, chưa bằng một nửa', { r: a('food', '*') }, 'Food, by contrast, fell from 32% to just 12%, less than half its 1958 share.', 'Ngược lại, thực phẩm giảm từ 32% xuống chỉ còn 12%, chưa bằng một nửa so với năm 1958.'),
          X('es-f2', 'Giảm từ 32% xuống 22%', { r: a('housing', 0) }, '22% là Housing năm 1958.'),
        ),
      ],
      g1: [
        Q('Cả nhóm nói thế nào?', 'hai phần cùng tăng tới cùng một mức: gộp và nói mức chung đó.',
          R('es-g1', 'Cùng lên 17%, từ 7–8%', { r: [...a('travel', '*'), ...a('luxury', '*')] }, 'Travel and luxury goods both more than doubled, reaching 17% each.', 'Đi lại và hàng xa xỉ đều tăng hơn gấp đôi, mỗi khoản đạt 17%.'),
          X('es-g2', 'Cùng lên 32%', { r: a('housing', 1) }, '32% là Housing năm 2008.'),
        ),
      ],
      g2: [
        Q('Cả nhóm nói thế nào?', 'hai phần cùng giảm nhưng mức khác nhau: nói mức giảm của từng phần.',
          R('es-g3', 'Clothing giảm nhẹ (18 xuống 16%), Entertainment giảm hơn một nửa (13 xuống 6%)', { r: [...a('clothing', '*'), ...a('fun', '*')] }, 'Clothing fell slightly from 18% to 16%, while entertainment more than halved, from 13% to 6%.', 'Quần áo giảm nhẹ từ 18% xuống 16%, còn giải trí giảm hơn một nửa, từ 13% xuống 6%.'),
          X('es-g4', 'Cả hai giảm hơn một nửa', { r: a('clothing', '*') }, 'Clothing chỉ giảm 2 điểm.'),
        ),
      ],
    },
    walkLabel: 'Đi từng khoản',
    ways: [
      W('Theo chiều', ['housing', 'g1'], ['food', 'g2'], 'là các khoản tăng', 'là các khoản giảm'),
      W('Theo lớn – nhỏ', ['housing', 'food'], ['g1', 'g2'], 'là hai khoản lớn nhất, đổi chỗ cho nhau', 'là các khoản nhỏ hơn'),
    ],
  },

  't1-charity-money': {
    nums: [53561580, 53224896, 53],
    units: [
      { key: 'food', name: 'Donated food', cells: a('food'), sec: 'a' },
      { key: 'community', name: 'Community contributions', cells: a('community'), sec: 'a' },
      { key: 'program', name: 'Program revenue', cells: a('program'), sec: 'a' },
      { key: 'other', name: 'Other income', cells: a('other'), sec: 'a' },
      { key: 'grants', name: 'Government grants', cells: a('grants'), sec: 'a' },
      { key: 'invest', name: 'Investment income', cells: a('invest'), sec: 'a' },
      { key: 'services', name: 'Program services', cells: b('services'), sec: 'b' },
      { key: 'fundraising', name: 'Fundraising', cells: b('fundraising'), sec: 'b' },
      { key: 'management', name: 'Management and general', cells: b('management'), sec: 'b' },
    ],
    overview: [
      Q('Thu và chi', 'đề có hai biểu đồ tròn thì so tổng của hai bên trước, rồi mới nhìn từng phần.',
        R('ch-o1', 'Tiền thu vào và chi ra gần bằng nhau, khoảng 53 triệu đô mỗi bên', { s: [...a('*', 0), ...b('*', 0)] }, 'Overall, the charity’s income and spending were almost equal, at around $53 million each.', 'Nhìn chung, tiền thu và chi của tổ chức gần bằng nhau, khoảng 53 triệu đô mỗi bên.'),
        X('ch-o2', 'Chi nhiều hơn thu hẳn', {}, 'Thu $53.561.580, chi $53.224.896: thu còn nhỉnh hơn một chút.'),
      ),
      Q('Phần lớn nhất', 'với biểu đồ tròn, hỏi trước: có phần nào chiếm gần hết không?',
        R('ch-o3', 'chiếm gần hết tiền thu (86,6%)', { w: ['food'], r: a('food', 0) }, 'Most of the money came from donated food.', 'Phần lớn tiền đến từ thực phẩm được quyên góp.'),
        R('ch-o4', 'chiếm gần hết tiền chi (95,8%)', { w: ['services'], r: b('services', 0) }, 'Almost all of it was spent on program services.', 'Gần như toàn bộ tiền được chi cho các chương trình.'),
        X('ch-o5', 'là nguồn thu lớn nhất', { w: ['community'], r: [...a('community', 0), ...a('food', 0)] }, 'Community contributions 10,4%; Donated food 86,6%.'),
      ),
    ],
    main: {
      correct: ['food', 'services'],
      why: {
        food: [true, 'chiếm 86,6% tiền thu.'], services: [true, 'chiếm 95,8% tiền chi.'],
        community: [false, 'nguồn thu thứ hai, nhưng chỉ 10,4%: nói cùng các nguồn nhỏ.'],
        program: [false, 'chỉ 2,2%: gộp lại.'], other: [false, 'chỉ 0,4%: gộp lại.'], grants: [false, 'chỉ 0,2%: gộp lại.'], invest: [false, 'chỉ 0,2%: gộp lại.'],
        fundraising: [false, 'chỉ 2,6%: gộp với Management.'], management: [false, 'chỉ 1,6%: gộp với Fundraising.'],
      },
      groups: [
        { key: 'g1', members: ['community', 'program', 'other', 'grants', 'invest'], name: 'Các nguồn thu còn lại', preview: 'Các nguồn thu còn lại: Community 10,4%, bốn nguồn kia đều dưới 3%.' },
        { key: 'g2', members: ['fundraising', 'management'], name: 'Các khoản chi còn lại', preview: 'Các khoản chi còn lại: Fundraising và Management cộng lại 4,2%.' },
      ],
    },
    walk: {
      food: [
        Q('Chiếm bao nhiêu, so với phần đứng sau?', 'nói phần lớn nhất bằng cả con số và một cụm như "the vast majority", rồi so với phần đứng sau.',
          R('ch-f1', 'Chiếm 86,6%, gấp hơn 8 lần nguồn đứng sau', { r: [...a('food', 0), ...a('community', 0)] }, 'Donated food made up the vast majority of revenue, at 86.6%, more than eight times the next largest source.', 'Thực phẩm quyên góp chiếm phần lớn nguồn thu, 86,6%, gấp hơn tám lần nguồn đứng sau.'),
          X('ch-f2', 'Chiếm khoảng một nửa', { r: a('food', 0) }, '86,6% là gần chín phần mười, không phải một nửa.'),
        ),
      ],
      services: [
        Q('Chiếm bao nhiêu?', 'phần gần 100% thì nói "almost all", rồi cho con số.',
          R('ch-s1', 'Chiếm 95,8%, gần như toàn bộ tiền chi', { r: b('services', 0) }, 'Almost all of the spending, 95.8%, went on program services.', 'Gần như toàn bộ tiền chi, 95,8%, dành cho các chương trình.'),
          X('ch-s2', 'Chiếm 86,6%', { r: [...a('food', 0), ...b('services', 0)] }, '86,6% là Donated food bên tiền thu; Program services 95,8%.'),
        ),
      ],
      g1: [
        Q('Cả nhóm nói thế nào?', 'nhiều phần nhỏ thì gom lại: "each less than 3%" hoặc "together under 5%".',
          R('ch-g1', '10,4%; bốn nguồn còn lại đều dưới 3%', { w: ['community'], r: [...a('community', 0), ...a('program', 0)] }, 'Community contributions made up 10.4%, while the other four sources each provided less than 3%.', 'Đóng góp cộng đồng chiếm 10,4%, còn bốn nguồn kia mỗi nguồn dưới 3%.'),
          X('ch-g2', 'Năm nguồn này mỗi nguồn khoảng 10%', { s: [...a('community'), ...a('program'), ...a('other'), ...a('grants'), ...a('invest')] }, 'Chỉ Community 10,4%; bốn nguồn kia 0,2–2,2%.'),
        ),
      ],
      g2: [
        Q('Cả nhóm nói thế nào?', 'phần nhỏ thì cộng lại thành một con số.',
          R('ch-g3', 'cộng lại chỉ 4,2%', { w: ['fundraising', 'management'], r: [...b('fundraising', 0), ...b('management', 0)] }, 'Fundraising and management together accounted for only 4.2%.', 'Gây quỹ và quản lý cộng lại chỉ chiếm 4,2%.'),
          X('ch-g4', 'nhiều hơn Management gấp đôi', { w: ['fundraising'], r: [...b('fundraising', 0), ...b('management', 0)] }, '2,6% so với 1,6%: chưa tới gấp đôi.'),
        ),
      ],
    },
    walkLabel: 'Đi từng phần',
    ways: [
      W('Theo từng biểu đồ', ['food', 'g1'], ['services', 'g2'], 'là tiền thu', 'là tiền chi'),
      W('Theo lớn – nhỏ', ['food', 'services'], ['g1', 'g2'], 'là hai phần chiếm gần hết', 'là các phần nhỏ của cả hai bên'),
    ],
  },
};
