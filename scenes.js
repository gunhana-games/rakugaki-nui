// らくがきぬい：調整する数値（CFG）と、ことば
const CFG = {
  volume: 0.5,          // 効果音全体の大きさ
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

// 服の柄（月1,100円から）。c = 服の色、c2 = 柄の色。1つの大きさは、型紙の 10 ます
const DYES = [
  { id: 'plain', name: '無地' }, { id: 'stripe', name: 'たてじま' }, { id: 'border', name: 'よこじま' }, { id: 'dot', name: '水玉' },
  { id: 'check', name: 'チェック' }, { id: 'gingham', name: 'ギンガム' }, { id: 'heart', name: 'ハート' }, { id: 'star', name: 'ほし' }
];

// ぬい撮りの背景。h は、絵の高さのうち、床の奥のふちがある所（上から）。m は月額メンバーのおまけ
const BGS = [
  { id: 'shop',   name: 'お店' },
  { id: 'bed',    name: 'ベッド', h: 0.56 }, { id: 'window', name: '窓辺', h: 0.56 }, { id: 'park', name: '公園', h: 0.47 }, { id: 'cafe', name: 'カフェ', h: 0.59 },
  { id: 'star',   name: '星空', h: 0.5, m: 1 }, { id: 'sakura', name: '桜', h: 0.55, m: 1 }, { id: 'beach', name: '海辺', h: 0.45, m: 1 }, { id: 'snow', name: '雪の夜', h: 0.48, m: 1 }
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
  // 月額メンバーのおまけ。m: 1 = 月550円から（限定の部品）、2 = 月1,100円から（小物。たおす角度も変えられる）
  { id: 'star',   name: 'ほし',     size: 40, pair: 0, m: 1 },
  { id: 'flower', name: 'おはな',   size: 44, pair: 0, m: 1 },
  { id: 'kira',   name: 'キラ目',   size: 30, pair: 1, m: 1 },
  { id: 'patch',  name: 'つぎあて', size: 46, pair: 0, m: 1 },
  { id: 'pom',    name: 'ぽんぽん', size: 40, pair: 0, m: 1 },
  { id: 'beret',  name: 'ベレー帽', size: 110, pair: 0, m: 2, acc: 1 },
  { id: 'straw',  name: 'むぎわら', size: 140, pair: 0, m: 2, acc: 1 },
  { id: 'crown',  name: 'おうかん', size: 90, pair: 0, m: 2, acc: 1 },
  { id: 'glasses', name: 'めがね',  size: 120, pair: 0, m: 2, acc: 1 },
  { id: 'bag',    name: 'リュック', size: 120, pair: 0, m: 2, acc: 1 },
  { id: 'tag',    name: '名札',     size: 80, pair: 0, m: 2, acc: 1 },
  { id: 'bowtie', name: 'ネクタイ', size: 70, pair: 0, m: 2, acc: 1 }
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
  share: (name, price, cloth) => `落書きが、ぬいぐるみになりました。\n「${name}」${price}\n#らくがきぬい`,
  empty: 'まず、なにか描いてね',
  tooSmall: 'もうすこし大きく描いてね',
  tips: ['線でぐるっとかこむと、中までぬいぐるみになるよ', 'パーツの目をつけると、ぐっとぬいぐるみっぽくなるよ']
};
