// The star. Face points were placed by hand on each of his six sitting poses (pixels, 1362 x 1636).
const P = (o, open = .62) => ({ ...Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.map(n => n / 1636)])), eyeSize: 34 / 1636, teeth: 1, open });
export const TIGER = { name: 'Tiger', aspect: 1362 / 1636, touch: true, files: [1, 2, 3, 4, 5, 6].map(n => `tiger/pose${n}.webp`), rigs: [
  P({ eyeL: [598, 388], eyeR: [788, 392], nose: [690, 568], mouthL: [624, 654], mouthM: [690, 643], mouthR: [757, 652], chin: [690, 730], neck: [690, 775], earL: [498, 238], earR: [898, 238] }),
  P({ eyeL: [588, 436], eyeR: [784, 437], nose: [680, 628], mouthL: [612, 703], mouthM: [678, 691], mouthR: [746, 701], chin: [678, 792], neck: [680, 838], earL: [472, 258], earR: [906, 262] }),
  P({ eyeL: [712, 406], eyeR: [892, 426], nose: [818, 578], mouthL: [742, 652], mouthM: [803, 639], mouthR: [864, 656], chin: [797, 700], neck: [780, 770], earL: [586, 238], earR: [978, 292] }, .52),
  P({ eyeL: [612, 420], eyeR: [800, 390], nose: [700, 570], mouthL: [652, 655], mouthM: [712, 627], mouthR: [780, 634], chin: [724, 716], neck: [722, 765], earL: [522, 278], earR: [922, 232] }),
  P({ eyeL: [592, 420], eyeR: [780, 421], nose: [686, 592], mouthL: [622, 672], mouthM: [688, 659], mouthR: [756, 670], chin: [687, 744], neck: [688, 790], earL: [486, 244], earR: [890, 244] }),
  P({ eyeL: [586, 418], eyeR: [778, 417], nose: [678, 592], mouthL: [612, 669], mouthM: [678, 656], mouthR: [746, 668], chin: [678, 744], neck: [678, 790], earL: [478, 244], earR: [896, 244] }),
] };
