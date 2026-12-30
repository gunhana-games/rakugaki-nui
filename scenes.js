// らくがきぬい：調整する数値（CFG）と、ことば
// ほかの言語の時（lang/lang.js）：値は日本語のまま持ち、見せる時に訳す。使う人が書いた名前とひとことは、訳さない（間に幅0の印をはさむと、辞書の言葉と同じにならない。見た目は変わらない）
const LG = window.ghLang ? ghLang.id : 'ja', tr = s => LG === 'ja' ? s : ghLang.T(s);
const asIs = s => LG === 'ja' || !/[\u3040-\u30ff\u3400-\u9fff\u3005]/.test(s) ? s : ['', ...String(s).replace(/\u200b/g, ''), ''].join('\u200b');
const autoOf = (it, k) => !!it && (it[k] === (it.idea || {})[k] || it[k] === WORDS.blank[k]);   // 書かずに、店の言葉のまま
const nameOf = it => it ? autoOf(it, 'name') ? tr(it.name) : asIs(it.name) : '', lineOf = it => autoOf(it, 'line') ? tr(it.line) : asIs(it.line);
const nameShort = it => { const auto = autoOf(it, 'name'), n = auto ? tr(it.name) : it.name, max = LG === 'en' ? 18 : 10, t = n.length > max ? n.slice(0, max) + '…' : n; return auto ? t : asIs(t); };
const CFG = {
  volume: 0.5,          // 効果音全体の大きさ
  danceVolume: 0.42,   // 踊りの曲の大きさ
  bgmVolume: 0.32,     // BGM の大きさ（作っている間だけ、うっすら）
  // ふくらみ
  soft: 8,              // 体のつなぎ目の、なだらかさ
  puffStart: 0.1,       // 綿を入れる前の厚み（1 で、円の絵がちょうど球になる）
  puffMin: 0.25, puffMax: 1.35,   // 全体の綿の、下と上
  puffSpeed: 0.5,       // 押している間、1秒に変わる全体の綿
  gMin: 0.3, gMax: 2.2, // 1か所の綿の、下と上
  gSpeed: 0.85,         // 押している間、1秒に変わる1か所の綿
  deep: 0.6,            // 綿を入れた時、前後へふくらむ強さ
  wide: 1.05,           // 綿を入れた時、横へ広がる強さ
  sizes: [8, 18, 38, 2.5],   // 綿を入れる広さ 小・中・大・極小（型紙のます。1ます＝絵の3ドット）。極小は、なぞると線になる
  bSpeed: 22,           // 小さなでっぱりが、1秒に出る高さ（ます）
  bMax: 40,             // 小さなでっぱりの、いちばん高い所（ます）
  slim: 1.0,            // 綿をぬいた時、横へちぢむ強さ
  // 描く所
  zoomMax: 8,           // 紙を大きくできる、いちばん上
  penSizes: [9, 18, 34, 4],   // 小・中・大・極小（絵のドット）
  closeGap: 4,          // 線のすきまを、これくらいまで（×3ドット）閉じていると見なす
  maxSave: 12           // 棚に残せる数
};

// 布の種類（len=毛の長さ、tile=布の目の細かさ、bump=でこぼこ、deep=くぼみの暗さ、fuzz=けばだち）。写真は cloth.js
const CLOTHS = [
  { id: 'nameraka', name: 'なめらか', len: 0.03, tile: 0.9, bump: 0.9, deep: 0.3, fuzz: 0.75 },
  { id: 'moko',     name: 'もこもこ', len: 0.06, tile: 0.8, bump: 1.5, deep: 0.9, fuzz: 0.15 },
  { id: 'towel',    name: 'タオル',   len: 0.04, tile: 0.5, bump: 2.1, deep: 1.1, fuzz: 0.1 },
  // ここから下は、月額メンバーのおまけ（m: 1 = 月550円から、2 = 月1,100円から）。sh はつや
  { id: 'boa',      name: 'ボア',     len: 0.05, tile: 0.7, bump: 1.9, deep: 1.0, fuzz: 0.2, m: 1 },
  { id: 'denim',    name: 'デニム',   len: 0.012, tile: 0.8, bump: 1.6, deep: 0.5, fuzz: 0.9, m: 1 },
  { id: 'felt',     name: 'フェルト', len: 0.018, tile: 0.9, bump: 1.0, deep: 0.35, fuzz: 0.85, m: 1 },
  { id: 'satin',    name: 'サテン',   len: 0.006, tile: 0.8, bump: 0.5, deep: 0.15, fuzz: 1, sh: 0.55, m: 2 },
  { id: 'corduroy', name: 'コーデュロイ', len: 0.02, tile: 0.7, bump: 2.0, deep: 0.8, fuzz: 0.7, m: 2 },
  { id: 'knit',     name: 'ニット',   len: 0.025, tile: 0.6, bump: 1.8, deep: 0.9, fuzz: 0.5, m: 2 },
  { id: 'velour',   name: 'ベロア',   len: 0.022, tile: 0.8, bump: 0.9, deep: 0.4, fuzz: 0.85, sh: 0.3, m: 2 },
  { id: 'quilt',    name: 'キルト',   len: 0.014, tile: 0.55, bump: 2.4, deep: 1.2, fuzz: 0.9, m: 2 }
];

// 服の柄。c = 服の色、c2 = 柄の色。1つの大きさは、型紙の 10 ます。m: 2 = 月1,100円から（ほかは無料）
const DYES = [
  { id: 'plain', name: '無地' }, { id: 'dot', name: '水玉' }, { id: 'nami', name: '青海波', n: 1 }, { id: 'ume', name: 'うめ', n: 1 },
  { id: 'stripe', name: 'たてじま', m: 2 }, { id: 'border', name: 'よこじま', m: 2 }, { id: 'check', name: 'チェック', m: 2 },
  { id: 'gingham', name: 'ギンガム', m: 2 }, { id: 'heart', name: 'ハート', m: 2 }, { id: 'star', name: 'ほし', m: 2 }
];

// ぬい撮りの背景。h は、絵の高さのうち、床の奥のふちがある所（上から）。m は月額メンバーのおまけ
const BGS = [
  { id: 'shop',   name: 'お店' },
  { id: 'hatsuhi', name: '初日の出', h: 0.47, n: 1 },
  { id: 'bed',    name: 'ベッド', h: 0.56 }, { id: 'window', name: '窓辺', h: 0.56 }, { id: 'park', name: '公園', h: 0.47 }, { id: 'cafe', name: 'カフェ', h: 0.59 },
  { id: 'star',   name: '星空', h: 0.5, m: 1 }, { id: 'sakura', name: '桜', h: 0.55, m: 1 }, { id: 'beach', name: '海辺', h: 0.45, m: 1 }, { id: 'snow', name: '雪の夜', h: 0.48, m: 1 }
];

// 踊り（曲に合わせて動く。動き方は index.html の danceOf）。m はメンバーのおまけ
const DANCES = [
  { id: 'yura', name: 'ゆらゆら' }, { id: 'aruku', name: 'てくてく' }, { id: 'te', name: '手をふる' },
  { id: 'pyon', name: 'ぴょんぴょん', m: 1 }, { id: 'twist', name: 'ツイスト', m: 1 },
  { id: 'kuru', name: 'くるくる', m: 2 }, { id: 'nori', name: 'ノリノリ', m: 2 }
];
// ぬいぐるみの部屋。f は、かべと床のさかい目の高さ（絵の高さを1として）
const ROOMS = [
  { id: 'pink', name: '子ども部屋', f: 0.668 }, { id: 'wasitu', name: '和室', f: 0.593 }, { id: 'umi', name: '海の部屋', f: 0.62 },
  { id: 'tree', name: '木の上の家', f: 0.655, m: 1 }, { id: 'okasi', name: 'おかしの家', f: 0.625, m: 1 },
  { id: 'siro', name: 'お城', f: 0.572, m: 2 }, { id: 'utyu', name: '宇宙船', f: 0.585, m: 2 }
];

// 糸の色
const COLORS = ['#3b3230', '#ffffff', '#f6e3c5', '#c98d55', '#7a4c30', '#9b9aa3', '#f28fb0', '#e2474b', '#f58a3c', '#ffd34d', '#8fcf6a', '#3f9b74', '#79c8ee', '#3f6fc4', '#a886dc', '#ffc9c2'];

const PARTS = [
  // 体と同じ布の、縫いつける部品。名前は形だけ。何に使うかは決めない（数値の意味は nui.js の SOFT の所）
  { key: 'kaku',  name: 'かいて足す' },
  { key: 'kiru',  name: '絵を部品に' },   // 絵にかいた耳などを、部品に変える
  { key: 'maru',  id: 'nuno', name: 'まる',   size: 110, pair: 1, r: 0,    l: 0,   k: 1,    f: 0.9 },
  { key: 'bou',   id: 'nuno', name: 'ぼう',   size: 76,  pair: 1, r: 0.5,  l: 1.5, k: 1,    f: 1, t: 0.3 },
  { key: 'togari', id: 'nuno', name: 'とんがり', size: 84, pair: 1, r: 2.75, l: 1.1, k: 0.12, f: 1, z: -0.5 },
  { key: 'hira',  id: 'nuno', name: 'ひらたい', size: 76, pair: 1, r: 2.6,  l: 0.9, k: 1.3,  f: 0.35, z: -0.5 },
  { id: 'eye',    name: 'くろ目',   size: 24, pair: 1 },
  { id: 'goro',   name: 'きょろ目', size: 34, pair: 1 },
  { id: 'button', name: 'ボタン',   size: 28, pair: 1 },
  { id: 'nose',   name: 'はな',     size: 30, pair: 0 },
  { id: 'kuchi',  name: 'くち',     size: 44, pair: 0 },
  { id: 'cheek',  name: 'ほっぺ',   size: 40, pair: 1 },
  { id: 'ribbon', name: 'リボン',   size: 62, pair: 0 },
  { id: 'heart',  name: 'ハート',   size: 34, pair: 0 },
  // お正月（無料。n: 1 = 「新」の印）
  { id: 'mikan',  name: 'みかん',   size: 64, pair: 0, n: 1 },
  { id: 'kagami', name: '鏡もち',   size: 120, pair: 0, acc: 1, n: 1 },
  { id: 'shime',  name: 'しめ飾り', size: 100, pair: 0, acc: 1, n: 1 },
  { id: 'ougi',   name: 'おうぎ',   size: 90, pair: 0, acc: 1, n: 1 },
  // 小物のうち2つは、無料でためせる
  { id: 'beret',  name: 'ベレー帽', size: 110, pair: 0, acc: 1 },
  { id: 'glasses', name: 'めがね',  size: 120, pair: 0, acc: 1 },
  // 月額メンバーのおまけ。m: 1 = 月550円から（限定の部品）、2 = 月1,100円から（小物。たおす角度も変えられる）
  { id: 'star',   name: 'ほし',     size: 40, pair: 0, m: 1 },
  { id: 'flower', name: 'おはな',   size: 44, pair: 0, m: 1 },
  { id: 'kira',   name: 'キラ目',   size: 30, pair: 1, m: 1 },
  { id: 'patch',  name: 'つぎあて', size: 46, pair: 0, m: 1 },
  { id: 'pom',    name: 'ぽんぽん', size: 40, pair: 0, m: 1 },
  { id: 'straw',  name: 'むぎわら', size: 140, pair: 0, m: 2, acc: 1 },
  { id: 'crown',  name: 'おうかん', size: 90, pair: 0, m: 2, acc: 1 },
  { id: 'bag',    name: 'リュック', size: 120, pair: 0, m: 2, acc: 1 },
  { id: 'tag',    name: '名札',     size: 80, pair: 0, m: 2, acc: 1 },
  { id: 'bowtie', name: 'ネクタイ', size: 70, pair: 0, m: 2, acc: 1 },
  { id: 'muffler', name: 'マフラー', size: 170, pair: 0, m: 2, acc: 1 },
  { id: 'tsubasa', name: 'つばさ',  size: 210, pair: 0, m: 2, acc: 1 },
  { id: 'ransel', name: 'ランドセル', size: 130, pair: 0, m: 2, acc: 1 },
  { id: 'mant',   name: 'マント',   size: 230, pair: 0, m: 2, acc: 1 }
];

// 紙の色（白い絵が見えるように。1つ目が最初の色）
const PAPERS = ['#c3dfea', '#fffdf7', '#f6c9d4', '#b9d6ab', '#4c4a58'];

// 値段は、遊ぶ人には決められない。絵から決まるので、同じ絵なら同じ値段（list がない所は、大きさや部品の数から計算した、ふつうの値段）
const PRICES = [
  { w: 50 },
  { w: 14, list: ['0円', '1円', '5円', '10円', '38円', '98円', '110円'] },
  { w: 14, list: ['29,800円', '49,800円', '128,000円', '398,000円', '980,000円', '2,980,000円'] },
  { w: 12, list: ['1億円', '3億9,800万円', '70億円', '8,000億円', '1兆円', '100兆円'] },
  { w: 10, list: ['時価', '非売品', 'お気持ちで', 'どんぐり3こ', '肩たたき券2枚', '給料3か月分', 'おやつ3日分', '笑顔1回', 'あげます'] }
];

// 名前とひとことは、遊ぶ人が書く。書かない時は、下の言葉をそのまま使う（うすい字で出しておく）
// when(t) の t … eyes 目の数 / tall たて横の比 / spiky とげとげ度 / holes 穴の数 / isles はなれた所の数 / area 大きさ / colors 色の数 / puff 綿 / dark 黒さ / white 白さ / parts 部品の数
const POP = {
  names: [
    { when: t => t.eyes === 0,     w: 2, list: ['目はこころの中', 'のっぺさん', 'みてないよ'] },
    { when: t => t.eyes === 1,     w: 2, list: ['ひとつめさん', 'ウインクのひと', 'かため'] },
    { when: t => t.eyes >= 3,      w: 3, list: ['目のおおいひと', 'ぜんぶ見てるよ', 'めだまさん'] },
    { when: t => t.tall > 1.7,     w: 2, list: ['のっぽさん', 'ながいひと', 'にょろ田'] },
    { when: t => t.tall < 0.6,     w: 2, list: ['よこながさん', 'ねそべり部長', 'ひらたさん'] },
    { when: t => t.spiky > 3.4,    w: 2, list: ['とげまるさん', 'ぎざぎざくん', 'さわると安心'] },
    { when: t => t.isles > 1,      w: 2, list: ['ばらばら一家', 'ちょっとういてる', 'おつれさま'] },
    { when: t => t.holes > 0 && t.hollow > 0.05, w: 2, list: ['あなあきさん', 'むこうがわ', 'かぜとおし'] },
    { when: t => t.area < 0.09,    w: 2, list: ['こつぶちゃん', 'ちび太郎', 'まめ'] },
    { when: t => t.puff > 1.15, w: 2, list: ['ぱんぱんさん', 'もうはいらない', 'ぎちぎちくん'] },
    { when: t => t.puff < 0.45,    w: 2, list: ['ぺたんこさん', 'おせんべい', 'くったりさん'] },
    { when: t => t.dark > 0.6,     w: 1, list: ['くろまめさん', 'かげのひと'] },
    { when: t => t.white > 0.75,   w: 1, list: ['しろもちさん', 'おもちさん'] },
    { when: () => true,            w: 1, list: ['もちまるさん', 'ふくふくさん', 'なでられ係', 'まるやまさん', 'たぶん、いいやつ', 'ぽてぽてさん'] }
  ],
  lines: [
    { when: t => t.eyes === 0,   w: 3, list: ['目はありませんが、視線は感じます。', '見られるのが苦手な方におすすめです。', '着替えを見られません。'] },
    { when: t => t.eyes === 1,   w: 3, list: ['ずっとウインクしています。', 'もう片方の目は、入荷待ちです。'] },
    { when: t => t.eyes >= 3,    w: 3, list: ['目が多いので、忘れ物に気づきます。', 'どこに置いても目が合います。', '全部の目で、あなたを見ています。'] },
    { when: t => t.tall > 1.7,   w: 2, list: ['長いので、ソファのすきまに入ります。', '寝ちがえた首によくそいます。'] },
    { when: t => t.tall < 0.6,   w: 2, list: ['横に長いので、枕だと言い張れます。', 'ずっと寝ています。見習いましょう。'] },
    { when: t => t.spiky > 3.4,  w: 2, list: ['とがっていますが、さわるとやわらかいです。', '性格は丸いと聞いています。'] },
    { when: t => t.isles > 1,    w: 3, list: ['一部、ういています。しかけは聞かないでください。', 'はなれていますが、なかよしです。'] },
    { when: t => t.holes > 0 && t.hollow > 0.05, w: 3, list: ['穴があいています。不良品ではありません。', '穴からのぞくと、むこうが見えます。'] },
    { when: t => t.area < 0.09,  w: 2, list: ['小さいので、ポケットで連れて帰れます。', 'なくしやすいです。名前を呼んであげてください。'] },
    { when: t => t.puff > 1.15, w: 3, list: ['綿を入れすぎました。押すと押し返してきます。', 'おなかいっぱいだそうです。'] },
    { when: t => t.puff < 0.45,  w: 3, list: ['綿が少なめです。今日のあなたと同じです。', 'くたくたです。月曜日向けです。'] },
    { when: t => t.dark > 0.6,   w: 2, list: ['夜になると見つかりません。', '白い服の方はご注意ください。'] },
    { when: t => t.white > 0.75, w: 2, list: ['白いので、カレーの日は遠ざけてください。', 'まっ白です。まだ何にも染まっていません。'] },
    { when: t => t.colors >= 6,  w: 2, list: ['色が多いので、どの部屋にもどこかが合います。', 'にぎやかです。ひとり暮らしの方に。'] },
    { when: t => t.parts >= 8,   w: 2, list: ['飾りが多めです。本人が選びました。'] },
    { when: () => true,          w: 1, list: ['何の動物か、店でも意見が分かれています。', '入荷したとき、箱の中でこちらを見ていました。', '抱くと、だいたいのことがどうでもよくなります。', '店長は毎朝なでています。', '返品されたことは、まだありません。', 'なにも言いませんが、聞いてくれます。'] }
  ]
};

const WORDS = {
  blank: { name: 'なまえなし', line: 'ひとこと、書いてね' },
  share: (name, price, cloth) => LG !== 'ja' ? tr('落書きが、ぬいぐるみになりました。') + '\n' + { en: '"', zh: '“', ko: "'" }[LG] + name.replace(/\u200b/g, '') + { en: '" ', zh: '”', ko: "' " }[LG] + tr(price) + '\n' + tr('#らくがきぬい') : `落書きが、ぬいぐるみになりました。\n「${name}」${price}\n#らくがきぬい`,
  empty: 'まず、なにか描いてね',
  tooSmall: 'もうすこし大きく描いてね',
  tips: ['線でぐるっとかこむと、中までぬいぐるみになるよ', 'パーツの目をつけると、ぐっとぬいぐるみっぽくなるよ']
};

// 「コツ」に出す説明。pics = [見本の名前（tools/build_tips.py の TIP）, 下の言葉, 印（ng / ok）]。paper: 描いた絵も一緒に見せる
const TIPS = [
  { name: 'かく', list: [
    { t: 'まず、体だけ描く', s: '耳や手足まで描かなくて大丈夫。あとから部品でつけると、立体らしくなります。', pics: [['jun1', '1 体だけ'], ['jun2', '2 耳と手足'], ['jun3', '3 顔']] },
    { t: '中は「ぬる」でうめる', s: '線だけだと、線の形のぬいぐるみになります。', paper: 1, pics: [['sen', '線だけ', 'ng'], ['nuri', '中もぬる', 'ok']] },
    { t: '頭と体は、しっかりつなげる', s: '首が細いと、ひもみたいになります。丸を2つ、少し重ねるのが簡単です。', paper: 1, pics: [['hosoi', '首が細い', 'ng'], ['futoi', '少し重ねる', 'ok']] },
    { t: '黒いふちは、そのまま残る', s: 'ふちがいらない時は、体と同じ色で描きます。', paper: 1, pics: [['fuchi', '黒い線でかこむ'], ['nofuchi', '体の色だけ']] },
    { t: '後ろにも描ける', s: '「うらにかく」を押すと、後ろがわの絵になります。こうらや、せなかのもように。', paper: 1, pics: [['ura', '後ろから見た所']] }
  ] },
  { name: 'つける', list: [
    { t: '手足や耳は、部品でつける', s: '絵に描くと、横にしか出ません。部品なら前にも出せます。描いてしまった後でも、「絵を部品に」で変えられます。', pics: [['zenbu', '絵に描いた手足'], ['wake', '部品の手足', 'ok']] },
    { t: '根もとは、体に重ねる', s: 'はなれていると、宙にういてしまいます。', pics: [['uku1', 'はなれている', 'ng'], ['uku2', '体に重ねる', 'ok']] },
    { t: '口もとは「まる」で前に出す', s: '体より明るい色の「まる」をつけて、その上に「はな」を。横から見た時の顔が変わります。', pics: [['hana1', '絵に描いた口もと'], ['hana2', '「まる」をつける', 'ok']] },
    { t: 'しっぽは、うらからつける', s: '「うらにかく」を押して、後ろがわにしてから、おしりの所につけます。', pics: [['sippo1', '表だと前に出る', 'ng'], ['sippo2', 'うらにつける', 'ok']] },
    { t: 'しっぽの作り方', s: '「たおす」で後ろにのばし、「まげる」で曲げます。どちらも「もっと細かく」の中にあります。', pics: [['sipM', 'まる'], ['sipB', 'ぼう'], ['sipN', 'ぼうを細長くして、まげる'], ['sipT', 'とんがり']] },
    { t: '耳の作り方', s: '「左右おなじ」を入れておくと、反対がわにも同じ耳がつきます。', pics: [['jun3', 'まる'], ['mimiA', 'とんがり'], ['mimiB', 'ぼうを上に'], ['mimiC', 'ひらたいを下に']] },
    { t: 'ない形は「かいて足す」', s: 'つばさ、つの、ぼうしなど。描いた形が、そのまま部品になります。', pics: [['tsubasa', '描いたつばさ']] }
  ] },
  { name: 'わた', list: [
    { t: 'ほっぺをふくらます', s: '「ふくらます」で、ほっぺを長押し。「左右おなじ」を入れると、両方いっぺんにふくらみます。', pics: [['wata0', 'そのまま'], ['hoppe', 'ほっぺに入れる', 'ok']] },
    { t: 'おなかは、横から見ながら', s: '正面からだと、ふくらみが分かりません。「横にまわす」で、形を見ながら入れます。', pics: [['onaka0', 'そのまま'], ['onaka', 'おなかに入れる', 'ok']] },
    { t: '鼻先は「とがらす」', s: '広さを小さくして長押しすると、とがった鼻や口ばしになります。', pics: [['toga0', 'そのまま'], ['toga1', 'とがらす', 'ok']] },
    { t: 'しっぱいしても大丈夫', s: '「もどす」で1つ前にもどれます。できあがった後も、お店の「なおす」で、絵から直せます。', pics: [] }
  ] }
];

// 「メンバーのおまけ」に並べる物。[見本の名前（tools/build_tips.py）, 名前]。押せない物を押した時も、ここの絵を出す
const MEMBER = [
  { m: 1, name: 'おやつプラン', yen: '月550円', more: ['棚に12体まで並べられる（無料は6体）', 'できあがりの画像に「★ サポーター」の印'], list: [['r_tree', '木の上の家'], ['r_okasi', 'おかしの家'], ['w_pyon', 'ぴょんぴょん'], ['w_twist', 'ツイスト'], ['c_boa', 'ボア'], ['c_denim', 'デニム'], ['c_felt', 'フェルト'], ['b_sakura', '桜'], ['b_star', '星空'], ['b_beach', '海辺'], ['b_snow', '雪の夜'], ['p_star', 'ほし'], ['p_flower', 'おはな'], ['p_kira', 'キラ目'], ['p_patch', 'つぎあて'], ['p_pom', 'ぽんぽん'], ['n_kujira', 'くじら'], ['n_risu', 'りす'], ['n_yuni', 'ユニコーン']] },
  { m: 2, name: 'ごはんプラン', yen: '月1,100円', more: ['おやつプランのおまけも、全部使える', '作った服をクローゼットにしまって、ほかの子にも着せられる', '棚の子も、あとから着せかえできる'], list: [['r_siro', 'お城'], ['r_utyu', '宇宙船'], ['w_kuru', 'くるくる'], ['w_nori', 'ノリノリ'], ['p_mant', 'マント'], ['p_crown', 'おうかん'], ['p_tsubasa', 'つばさ'], ['p_ransel', 'ランドセル'], ['p_muffler', 'マフラー'], ['p_straw', 'むぎわら'], ['p_bag', 'リュック'], ['p_bowtie', 'ネクタイ'], ['p_tag', '名札'], ['d_stripe', 'しまの服'], ['d_gingham', 'ギンガム'], ['d_heart', 'ハートの服'], ['c_satin', 'サテン'], ['c_corduroy', 'コーデュロイ'], ['c_knit', 'ニット'], ['c_velour', 'ベロア'], ['c_quilt', 'キルト']] },
  { m: 3, name: 'ごちそうプラン', yen: '月3,300円', more: ['ごはん・おやつプランのおまけも、全部使える', '月に1つ、ほしい物をリクエストできる'], list: [] }
];
