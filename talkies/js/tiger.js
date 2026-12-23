// The star. Face points were placed by hand on each of his sitting poses (pixels, 1362 x 1636).
// Every pose is lined up with one shared chair, drawn behind him as its own still picture.
const P = (o, open = .62) => ({ ...Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.map(n => n / 1636)])), eyeSize: 34 / 1636, teeth: 1, open });
export const TIGER = { name: 'Tiger', aspect: 1362 / 1636, touch: true, chair: 'tiger/chair.webp?v=2', files: [1, 2, 3, 4, 5, 6].map(n => `tiger/pose${n}.webp?v=2`), rigs: [
  P({ eyeL: [598, 388], eyeR: [788, 392], nose: [690, 568], mouthL: [624, 654], mouthM: [690, 643], mouthR: [757, 652], chin: [690, 730], neck: [690, 775], earL: [498, 238], earR: [898, 238] }),
  P({ eyeL: [584, 435], eyeR: [779, 436], nose: [676, 628], mouthL: [608, 703], mouthM: [674, 691], mouthR: [741, 701], chin: [674, 792], neck: [676, 838], earL: [468, 257], earR: [901, 260] }),
  P({ eyeL: [711, 412], eyeR: [891, 432], nose: [818, 584], mouthL: [742, 658], mouthM: [803, 645], mouthR: [864, 662], chin: [797, 706], neck: [781, 776], earL: [584, 244], earR: [977, 298] }, .52),
  P({ eyeL: [574, 428], eyeR: [756, 398], nose: [661, 579], mouthL: [616, 664], mouthM: [674, 636], mouthR: [740, 643], chin: [687, 725], neck: [685, 775], earL: [485, 285], earR: [872, 240] }),
  P({ eyeL: [592, 421], eyeR: [781, 422], nose: [687, 596], mouthL: [622, 677], mouthM: [688, 664], mouthR: [757, 675], chin: [687, 750], neck: [688, 797], earL: [486, 241], earR: [892, 243] }),
  P({ eyeL: [584, 419], eyeR: [776, 418], nose: [676, 596], mouthL: [609, 674], mouthM: [676, 661], mouthR: [744, 673], chin: [676, 750], neck: [675, 797], earL: [476, 241], earR: [894, 243] }),
] };
