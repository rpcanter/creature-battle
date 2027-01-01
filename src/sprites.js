// ===== PIXEL-ART SPRITES =====
// Each creature is 16 rows of 16 letters. Every letter is a colour from its "pal"
// (palette), and a dot "." is see-through. Creatures face right; Red's are flipped.
// To draw a new one: copy a sprite, change the letters, and give it the creature's name.
// You can also draw it in Piskel (piskelapp.com) at 16 x 16 and ask an AI helper to
// turn the picture into letters. The test checks every creature has a sprite.

const DRAGON_SHAPE = ['...........kw...','..........krrk..','.kk......krrerk.','kRRk....krrrrrkk','kRRRk..krrrrwwk.','.kRRRkkrrrkkkf.f','..kRRRrrrrk..ff.','..krRrrrrrrk..f.','.krrrryyyyrrk...','krrrryyyyyyrrk..','krrrryyyyyyrrk..','.krrrryyyyrrk...','..krrrrrrrrk....','...krrk..krrk...','..kwrrk.kwrrk...','..kkkk..kkkk....'];
const B = '................'; // a blank row

export const SPRITES = {
  Santa: {
    pal: {k:'#241724', r:'#da2439', R:'#93233a', w:'#fff8eb', s:'#c1d9e7', t:'#efa072', e:'#1c1925', y:'#ffcb45'},
    px: [
      '.....kkkkk......','....krrrrrk.....','...krrRrrrrk....','..kwkkwwwwwwk...',
      '..kskkttttttk...','....kwtetettk...','....kwwttwwwk...','...krkwwwwskrk..',
      '..krrrkwwskrrrk.','..kwwrrkkrrrwwk.','..ksskkkkyskswk.','...kRrrryrrrRk..',
      '....kwwwwwwwk...','....kRrk.kRrk...','....kkkk.kkkkk..','................',
    ],
  },
  Elf: {
    pal: {k:'#16251d', g:'#29bc63', G:'#14763e', r:'#ed2940', w:'#fffbeb', t:'#ffbf82', e:'#291f23', y:'#ffd453'},
    px: [
      '....kyk.........','....kgkk........','...kggggk.......','..kggggggk..krk.',
      '..krrrrrrk.kwwwk','.ktkytttyktkrkrk','..kttetetkkkwk..','...ktttttk.krk..',
      '..kGkrrrkGkwk...','.kgggyggggkrk...','.ktkgggggktyyk..','..kkkkykkk.k....',
      '...kGGkGGk......','...krwkkrwk.....','..kGGGkkGGGk....','..kkkk..kkkk....',
    ],
  },
  Peanut: {
    pal: {k: '#211c26', d: '#483530', b: '#785037', t: '#c48b51', l: '#edbc80', w: '#fff3de',
      g: '#605b59', s: '#998981', e: '#100e16', n: '#383441', y: '#ffcb35', u: '#2858bc', r: '#ee4647'},
    px: [
      '......kkkk......', '....kkbbbbkk....', '...kbttbggltk...', '....kbbdgstek...',
      '.....kddsttttnnk', '.....kgstlltsgkk', '.....kggtlwdggk.', '.....kuyutkkkk..',
      '.k..ksgkyruk....', 'kgkkggsstlwk....', 'kgggsggstwwk....', '.kggggstlwlk....',
      '..kgbbdkltk.....', '..kbgk.kltk.....', '..kttlkklwwk....', '..kkkk.kkkkk....',
    ],
  },
  Bowie: {
    pal: {k: '#171827', w: '#ffffff', s: '#cddcea', p: '#ff91aa', b: '#1597ff', r: '#924718', n: '#ca546d'},
    px: [
      '.....kk......kk.', '.....kwk....kwk.', '.....kpwkkkkwpk.', '.kk..kpwwwwwspk.',
      'kwwkkwwwwwwwwwsk', 'kwskkwrrwwwbbwsk', 'ksk.kwrkwwwkbwsk', 'kwk.kswwwwnwwwsk',
      'kskk.kswwwkwwsk.', '.kwwkksssssskk..', '..kwwwwwwwwsk...', '..kwwwwwwwwsk...',
      '..kswwssswssk...', '..kswsk.kwwsk...', '..kwwwk.kwwwk...', '..kkkkk.kkkkk...',
    ],
  },
  Mollie: {
    pal: {k: '#090912', g: '#343441', a: '#1c1c26', t: '#d49b63', w: '#fffefa', s: '#d6e0e8', p: '#ff8294', h: '#b57336'},
    px: [
      '................', '........kkkkk...', '......kkgggggk..', '.....kgaaaaaaak.',
      '.....kgaagattak.', '.....kgaagakwak.', '.kk..kgaagakhakk', 'kgk..kaagkaawwkk',
      'kakkkkkkkaawwpkk', '.kgaaaaaaawwkk..', '..kaaaaaaswwk...', '..kaaswwwwwak...',
      '..kaaksskkaak...', '..kttk...kttk...', '..kwwwk..kwwwk..', '..kkkkk..kkkkk..',
    ],
  },
  Tiger: {
    pal: {k: '#271921', b: '#603822', t: '#bc8050', l: '#e4ae72', s: '#905734', w: '#ffe2ae', r: '#793b14', p: '#f28f86'},
    px: [
      '.......k.....k..', '......ktk...ktk.', '......kpkkkktpk.', '.....kltbtbtblk.',
      '..kk.kbtltltltk.', '.ktkkltwwltwwtbk', '.kbkklwrrllrrwlk', '.ktkkbwkrwwrkwbk',
      '.kbk.klwwwpwwlk.', '..ktkkstwwkwwk..', '..kbtbtbttwsk...', '..ktbtbtlttbk...',
      '..kstllwwkbtk...', '..kbtk..kktbk...', '..klllk..klllk..', '..kkkkk..kkkkk..',
    ],
  },
  Eagle: {
    pal: {"k":"#211522","w":"#fff4dc","t":"#a26638","b":"#5e352a","y":"#ffce42","p":"#ffb420","r":"#e54c48","e":"#201830"},
    px: ['.k..............', '.kbk............', '.kbtk...........', '.kbbtk....kkk...', '..kbbtk..kwwwk..', '..ktbbtkkwwywk..', '...ktbbtkwwwpppk', '...kttbbtkwkkpk.', '..ktttbbbttk....', '.kttbbbbbttk....', 'kbbkktttttk.....', 'kkk..kbbbk......', '.....kpkpk......', '....kppkppk.....', '................', '................'],
  },
  Hawk: {
    pal: {"k":"#211522","w":"#fff4dc","t":"#c97742","b":"#714033","y":"#ffce42","p":"#ffb420","r":"#e54c48","e":"#201830"},
    px: ['................', '................', '.kk.............', '.ktk....kkk.....', '..ktk..ktttk....', '..kbtkktkyttk...', '...kbtttwwpppk..', '....kbbtwwkkk...', '...ktttbtwwk....', '..kbbttbwtk.....', '.kttbbttwk......', 'kbbkktttk.......', 'kk...kpkpk......', '....kppkppk.....', '................', '................'],
  },
  Soldier: {
    pal: {k: '#141414', g: '#5a7d3a', G: '#3f5a28', s: '#f1c27d', e: '#141414', u: '#6b8e3f', b: '#4a3020', m: '#8a8f96', w: '#7a5230'},
    px: [B, '.....kkkkkk.....', '....kggggggk....', '...kgGggggggk...', '...kkkkkkkkkkk..', '....ksssssssk...', '....ksssssesk...', '....ksssssssk...', '.....kkkkkkk....', '....kuuuuuuuk...', '...kuuuuuuuukmmm', '...ksuubbbuuswwk', '....kuuuuuuuk...', '....kuuk.kuuk...', '....kbbk.kbbk...', '....kkkk.kkkk...'],
  },
  Ant: {
    pal: {k: '#141414', r: '#c0302a', e: '#ffe14a'},
    px: [B, B, B, B, B, B, '..........k..k..', '...........kk...', '..kkk..kkk.kkk..', '.krrrk.krrkrerk.', '.krrrrkkrrkrrrk.', '.krrrk.kkk.kkk..', '..kkk.k.k.k.....', '.....k..k..k....', B, B],
  },
  Slime: {
    pal: {k: '#0f2a14', l: '#8ff07a', g: '#3fb34f', d: '#2a8a3a', w: '#ffffff', e: '#0f2a14'},
    px: [B, B, B, B, B, B, '......kkkk......', '....kkllllkk....', '...kllwwlllgk...', '..kllwlllllggk..', '..klllllelelgk..', '.kgllllllllgggk.', '.kgglllllllgddk.', '.kdggggggggdddk.', '..kkkkkkkkkkkk..', B],
  },
  Rat: {
    pal: {k: '#1e1e24', g: '#9a9aa6', p: '#f2a0b0', e: '#141414', n: '#f2a0b0'},
    px: [B, B, B, B, B, B, B, '...........kk...', '..........kpgk..', '......kkkkkgggk.', '.....kgggggggegk', 'p..kgggggggggggn', '.p.kggggggggggk.', '..pkkgggggggkk..', '....kgk...kgk...', '....kkk...kkk...'],
  },
  Snake: {
    pal: {k: '#0e2a12', g: '#3fae4a', y: '#d8e86a', e: '#141414', r: '#e8322a'},
    px: [B, B, B, B, B, B, '..........kkkk..', '.........kggegk.', '.........kgggggr', '..........kggk..', '....kkkkkkgggk..', '...kgyyyyyggk...', '..kgggggggggk...', '..kgyyyyyyyggk..', '...kkgggggggk...', '.....kkkkkkk....'],
  },
  Necromancer: {
    pal: {k: '#0a0610', N: '#2a2238', g: '#7aff6a', p: '#6a3a9a', w: '#e8e4d8', s: '#6a5a4a', h: '#c8c0b0'},
    px: ['.....kkkkk......', '....kNNNNNk.....', '...kNNNNNNNk..w.', '...kNkkkkkNk.www', '...kNkgkgkNk.wkw', '...kNkkkkkNk.www', '...kNNNNNNNk..s.', '..kNNNNNNNNNk.s.', '..kNNpNNNpNNkhs.', '..kNNNpNpNNNk.s.', '..kNNNNpNNNNk.s.', '.kNNNNNNNNNNNks.', '.kNNNNNNNNNNNks.', 'kNNNNNNNNNNNNNk.', 'kNNNNNNNNNNNNNk.', 'kkkkkkkkkkkkkkk.'],
  },
  Boar: {
    pal: {k: '#1a0f08', b: '#8a5a35', B: '#6e4528', e: '#141414', s: '#e89a8a', w: '#fffbe8', d: '#3a2618'},
    px: [B, B, B, B, B, '...kkkkkkkk.....', '..kbbBbBbbbkk...', '.kbbbbbbbbbbbk..', '.kbbbbbbbbbbebk.', 'kbbbbbbbbbbbbbsk', 'kbbbbbbbbbbbbwsk', '.kbbbbbbbbbbbwk.', '.kbbBbbbbbBbbk..', '..kbbk...kbbk...', '..kddk...kddk...', '..kkkk...kkkk...'],
  },
  Archer: {
    pal: {k: '#141414', g: '#3f7d3a', G: '#2c5a28', s: '#f1c27d', e: '#141414', b: '#8a5a2a', w: '#e8e8e8'},
    px: [B, '....kkkkkk...b..', '...kggggggk...b.', '..kgggggggGk..wb', '..kggsssssgk..wb', '..kgssesesgk..wb', '..kgsssssgk...wb', '...kkkkkkk....wb', '...kgggggk...swb', '..kgggggggkssswb', '..kgggbgggk...wb', '..kgggbgggk...b.', '...kgggggk...b..', '...kggkggk......', '...kbbkbbk......', '...kkkkkkk......'],
  },
  Calvary: {
    pal: {k: '#1a1208', m: '#c8ccd2', e: '#141414', b: '#3d6fd6', l: '#d8b070', H: '#a0703a'},
    px: ['......kkk.......', '.....kmmmk......', '.....kmeek......', '.....kmmmk....l.', '....kbbbbbk..l..', '....kbbbbbkll...', '....kbbbbbk.....', '..kkkkkkkkkk.kk.', '.kHHHHHHHHHHkHHk', 'kHHHHHHHHHHHHHek', 'kHHHHHHHHHHHHHHk', 'kkHHHHHHHHHHkkk.', '.kHHk.....kHHk..', '.kHk.......kHk..', '.kHk.......kHk..', '.kkk.......kkk..'],
  },
  Lion: {
    pal: {k: '#2a1606', y: '#e8b23a', M: '#9a5a1a', e: '#141414', n: '#5a2a10'},
    px: [B, B, B, '.........kkkk...', '........kMMMMk..', '.......kMMyyyMk.', '.......kMyeyeyMk', '.......kMyyyynMk', '.kkkkkkkMMyyyMk.', 'kyyyyyyyyMMMMk..', 'kyyyyyyyyyyyk...', 'kyyyyyyyyyyyk...', '.kyyyyyyyyyk....', '.kyyk...kyyk....', '.kyyk...kyyk....', '.kkkk...kkkk....'],
  },
  Flamethrower: {
    pal: {k: '#141414', o: '#e8742a', O: '#b8541a', v: '#6fd3ff', g: '#8a8f96', G: '#55595f', r: '#d93a2a', f: '#ffd23f', F: '#ff7a1a'},
    px: [B, '....kkkkkk......', '...kooooook.....', '...koovvvvk.....', '...koovvvvk.....', '...kookkkkk.....', '..rkoooooook....', '.rrkoooooookgggf', '.rrkoOoooookGGFf', '.rrkoooooook.FfF', '..rkoooooook..F.', '...kOOOOOOOk....', '...kook..kook...', '...kook..kook...', '...kGGk..kGGk...', '...kkkk..kkkk...'],
  },
  Cheetah: {
    pal: {k: '#2a1a08', y: '#f0c050', o: '#3a2410', e: '#141414', n: '#3a2410'},
    px: [B, B, B, B, B, '...........kkk..', '..........kyyyk.', '..........kyeyyk', 'k.........kyyynk', '.k.kkkkkkkkyyk..', '..kyyoyyoyyyyk..', '..kyoyyoyyoyyk..', '...kyyyyyyyyk...', '...kyk....kyk...', '...kyk....kyk...', '...kkk....kkk...'],
  },
  Porcupine: {
    pal: {k: '#1a1008', q: '#f0ead8', Q: '#3a2a1a', b: '#8a6038', e: '#141414', n: '#2a1a10'},
    px: [B, B, B, B, B, '...q.q.q.q......', '..qQqQqQqQq.....', '.qQqQqQqQqQqk...', 'qQqQqQqQqQqkbbk.', 'qQqQqQqQqQkbbebk', 'kbbbbbbbbbbbbbbn', '.kbbbbbbbbbbbbk.', '..kbbk....kbbk..', '..kkkk....kkkk..', B, B],
  },
  Giant: {
    pal: {k: '#1a1008', s: '#d8a070', e: '#141414', m: '#6a3a2a', b: '#7a5a3a', B: '#4a3020', c: '#6a4a2a'},
    px: ['....kkkkkkk.....', '...kssssssskk...', '...kssesssesk...', '...ksssssssk....', '...kssmmmmsk....', '..kkkkkkkkkkk...', '.kbbbbbbbbbbbk..', 'kssbbbbbbbbbssk.', 'kssbbbbbbbbbssck', 'kskbbbbbbbbbkscc', '.k.kbbBBBbbk.ccc', '...kbbbbbbbk.cc.', '...kbbk.kbbk....', '...kssk.kssk....', '..kssk...kssk...', '..kkkk...kkkk...'],
  },
  Ape: {
    pal: {k: '#0e0c0e', A: '#3a3438', f: '#8a7a70', e: '#141414', n: '#1a1a1a'},
    px: [B, B, '.....kkkkk......', '....kAAAAAk.....', '...kAAffffAk....', '...kAfefefAk....', '...kAffnffAk....', '..kkAAAAAAAkk...', '.kAAAAAAAAAAAk..', 'kAAAAffffAAAAAk.', 'kAAkAffffAAkAAk.', 'kffkAAAAAAAkffk.', '.kk.kAAAAAk.kk..', '....kAAkAAk.....', '...kAAk.kAAk....', '...kkkk.kkkk....'],
  },
  Alligator: {
    pal: {k: '#0e1a0a', g: '#4a8a3a', G: '#2a5a24', e: '#ffd23f', w: '#ffffff', y: '#c8d070'},
    px: [B, B, B, B, B, B, B, '...........kk...', '..........kgekkk', 'kkkkkkkkkggggggk', 'gGgGgGgGgGgwgwgk', 'kggggggggggggggk', 'kyyyyyyyyyyyyyk.', '.kgk.kgk..kgk...', '.kkk.kkk..kkk...', B],
  },
  Ninja: {
    pal: {k: '#000000', N: '#24242e', r: '#d93a2a', s: '#f1c27d', e: '#141414', m: '#c8ccd2'},
    px: [B, '.....kkkkkk.....', '....kNNNNNNk....', '...kNNNNNNNNk...', '...krrrrrrrrkrr.', '...kNNsssssNk..r', '...kNNseseNNk...', '...kNNNNNNNNk...', '....kkkkkkkk....', '...kNNNNNNNNk...', '..kNNNNNNNNNNkmm', '..ksNNrrrrNNskm.', '...kNNNNNNNNk...', '...kNNk..kNNk...', '...kNNk..kNNk...', '...kkkk..kkkk...'],
  },
  Sniper: {
    pal: {k: '#141414', c: '#5a6a3a', C: '#3a4a24', s: '#d8a878', e: '#7ad0ff', g: '#2a2a2e', G: '#5a5a60', b: '#3a2a1a'},
    px: [B, '....kkkkkk......', '...kccCcccck....', '...kcccccccck...', '...kcssssssk....', '...ksssseeek....', '...kssssssk.....', '....kkkkkk......', '...kcCcccCk.....', '..kcccccccck....', '..ksccccccsgggGG', '..kcccgggggggk..', '...kcCcccck.....', '...kcck.kcck....', '...kbbk.kbbk....', '...kkkk.kkkk....'],
  },
  Knight: {
    pal: {k: '#141414', s: '#d8dee6', S: '#9aa6b2', p: '#e53b3b', y: '#ffd23f', b: '#3d6fd6', e: '#141414'},
    px: ['......ppp.......', '.....pppkk......', '.....kssssk.....', '....kssssssk....', '....ksseeeek..s.', '....kssssssk..s.', '....kSssssSk..s.', '.kbbbkssssssk.s.', '.kbybkssssssk.s.', '.kyyykssssssyyy.', '.kbybkSSSSSSk.y.', '..kbk.kssssk....', '......kskksk....', '......kskksk....', '.....kSSkkSSk...', '.....kkkkkkkk...'],
  },
  Yeti: {
    pal: {k: '#1b2433', w: '#f4f8ff', W: '#c3d2e6', b: '#7fa8d6', e: '#141414', m: '#2b3a55', t: '#ffffff'},
    px: [B, '.....kkkkkk.....', '....kwwwwwwk....', '...kwwwwwwwwk...', '...kwwbbbbbwk...', '...kwbbebbebk...', '...kwbbbbbbbk...', '...kwbmtmtmbk...', '..kwwwwwwwwwwk..', '.kwwWwwwwwwWwwk.', '.kwWkwwwwwwkWwk.', '.kkk.kwwwwk.kkk.', '....kwwwwwwk....', '....kwwk.kwwk...', '....kWWk.kWWk...', '....kkkk.kkkk...'],
  },
  Mage: {
    pal: {k: '#160a24', p: '#7a3ac8', y: '#ffd23f', s: '#f1c27d', e: '#141414', o: '#6fe8ff', O: '#ffffff', w: '#8a5a2a'},
    px: ['.......k........', '......kpk.....o.', '.....kpppk...oOo', '....kppyppk...o.', '...kpppppppk..w.', '..kkkkkkkkkkk.w.', '....kssssk....w.', '....kseesk....w.', '....kssssk...sw.', '...kpppppppkssw.', '..kppppyppppk.w.', '..kpppppppppk.w.', '.kppppypppppk...', '.kpppppppppppk..', 'kppppppppppppppk', 'kkkkkkkkkkkkkkkk'],
  },
  Zombie: {
    pal: {k: '#141a10', z: '#7ab85a', r: '#e83a2a', t: '#4a6aa8', T: '#2a3a6a', b: '#5a4a3a'},
    px: [B, '.....kkkkkk.....', '....kzzzzzzk....', '....kzzzzzzk....', '....kzrzzrzk....', '....kzzzzzzk....', '....kzkkkkzk....', '.....kkkkkk.....', '....kttttttkkkk.', '....kttTtttzzzzk', '....kttttttkkkk.', '....ktTttttk....', '....kbbbbbbk....', '....kbbk.kbk....', '....kzzk.kzzk...', '....kkkk.kkkk...'],
  },
  Dragon: {
    pal: {k: '#1a0a08', r: '#d9302a', R: '#8f1c18', y: '#ffd23f', w: '#f4f4f4', e: '#ffe14a', f: '#ff7a1a'},
    px: DRAGON_SHAPE,
  },
  'Ice Dragon': {
    pal: {k: '#0a1a2a', r: '#7ad0f0', R: '#3a8ab8', y: '#e8f8ff', w: '#ffffff', e: '#2a5aff', f: '#bff0ff'},
    px: DRAGON_SHAPE,
  },
  'Fire Dragon': {
    pal: {k: '#1a0400', r: '#ff6a1a', R: '#c8300a', y: '#ffe14a', w: '#fff4c0', e: '#ffffff', f: '#ffd23f'},
    px: DRAGON_SHAPE,
  },
  Phoenix: {
    pal: {k: '#5a0a04', f: '#ff4a1a', F: '#ff9a1a', y: '#ffe14a', r: '#e8302a', e: '#141414', b: '#ffd23f'},
    px: ['..f.........f...', '.fF........fF...', '.fFf......fFf...', '.fFFf....fFFf...', '..fFFf..fFFf.kk.', '..fFyFffFyFfkrek', '...fFyyrryyFkrrb', '....fyrrrrrrkrk.', '.....krrrrrrrk..', '.....kryyyyrrk..', '......kryyyrk...', '.......krrrk....', '......fFkykFf...', '.....fFyf.fyFf..', '......fFf.fFf...', '.......f...f....'],
  },
};

// A small flame drawn over burning creatures
export const FLAME = {
  pal: {f: '#ff4a1a', F: '#ff9a1a', y: '#ffe14a'},
  px: ['...f....', '..fFf...', '..fFf.f.', '.fFyFfF.', '.fFyyFf.', 'fFyyyyFf', 'fFyyyyFf', '.fFFFFf.'],
};

// A grey question mark for a creature that has no sprite yet
const UNKNOWN = {
  pal: {k: '#141414', g: '#9aa0a8'},
  px: [B, B, '.....kkkkkk.....', '....kggggggk....', '...kggkkkkggk...', '...kgk....kgk...', '.........kggk...', '........kggk....', '.......kggk.....', '.......kgk......', '.......kgk......', '........k.......', '.......kgk......', '.......kgk......', '........k.......', B],
};

// Turns a sprite into a picture (a data: URL), once per creature
const cache = new Map();
export function spriteUrl(name, sprite = SPRITES[name] ?? UNKNOWN) {
  if (cache.has(name)) return cache.get(name);
  const size = sprite.px.length, canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  sprite.px.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch !== '.' && sprite.pal[ch]) { ctx.fillStyle = sprite.pal[ch]; ctx.fillRect(x, y, 1, 1); }
  }));
  const url = canvas.toDataURL();
  cache.set(name, url);
  return url;
}
// Most sprites use e for eyes. These use other colours or share pixels with the outline.
const eyePixels = {
  Bowie: [[6,5],[7,5],[11,5],[12,5],[6,6],[12,6]],
  Tiger: [[7,6],[8,6],[11,6],[12,6],[8,7],[11,7]],
  Mollie: [[11,5],[11,6]], Eagle: [[11,5]], Hawk: [[9,5]],
  Necromancer: [[6,4],[8,4]], Flamethrower: [[6,3],[8,3]], Zombie: [[6,4],[9,4]],
};

export function infectedSprite(name) {
  const sprite = SPRITES[name] ?? UNKNOWN;
  const pal = {e: '#ff112b'};
  // Preserve the shading and a dark outline while turning the body green.
  for (const [key, colour] of Object.entries(sprite.pal)) {
    if (key === 'e') continue;
    const rgb = colour.slice(1).match(/../g).map(pair => parseInt(pair, 16));
    const light = (rgb[0] + 2 * rgb[1] + rgb[2]) / 4;
    pal[key] = key === 'k' ? '#061b10' : 'hsl(116, 77%, ' + (22 + light / 5) + '%)';
  }
  const px = sprite.px.slice();
  for (const [x, y] of eyePixels[name] ?? []) {
    px[y] = px[y].slice(0, x) + 'e' + px[y].slice(x + 1);
  }
  return {px, pal};
}

export function duelLook(m) {
  if (!m?.possessed) return '';
  return m.duelCause === 'infection' ? 'infected' : 'possessed';
}

// Red faces left. Swap Bowie's eyes before the stage mirrors the sprite.
export function teamSpriteUrl(name, team, look) {
  if (look === 'infected') {
    const key = name + ':infected';
    return cache.get(key) ?? spriteUrl(key, infectedSprite(name));
  }
  if (name !== 'Bowie' || team !== 'red') return spriteUrl(name);
  const {px, pal} = SPRITES.Bowie;
  return spriteUrl('Bowie:red', {px, pal: {...pal, b: pal.r, r: pal.b}});
}

export const flameUrl = () => spriteUrl('__flame', FLAME);
