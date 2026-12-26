// Ready people. Every one can be changed in the editor. v is the voice: pitch in Hz, size of the mouth, speed.
const S = ['#6d4228', '#8a5636', '#a56b45', '#bf8558', '#d69e70', '#e9bd94', '#f4d6b8'];
export const SKINS = S;
export const CAST = {
  brain: { name: 'Brain', kind: 'brain', skin: '#ff8fb1', glove: '#ffffff', shoes: 'shoe', shoeC: '#3a2a68', hat: 'hardhat', v: { hz: 330, k: 1.34, sp: 1.18 } },
  arun: { name: 'Arun', skin: S[2], hair: 'curly', hairC: '#1d1424', top: 'hoodie', topC: '#ff6b35', bottom: 'pants', botC: '#2d4a86', shoes: 'sneaker', shoeC: '#e8364f', face: 'egg', v: { hz: 128, k: 1, sp: 1 } },
  meena: { name: 'Meena', skin: S[3], hair: 'braid', hairC: '#20152b', top: 'kurta', topC: '#12a594', trim: '#ffd23f', bottom: 'pants', botC: '#f7e8c6', shoes: 'sandal', shoeC: '#8a3b1f', build: 'slim', extras: ['earrings', 'pottu', 'lashes', 'jasmine', 'bangles'], browW: 9, v: { hz: 214, k: 1.15, sp: 1.03 } },
  amma: { name: 'Amma', skin: S[3], hair: 'bun', hairC: '#20152b', top: 'saree', topC: '#d81e5b', trim: '#ffcb2e', blouse: '#1f7a4d', bottom: 'saree', botC: '#d81e5b', shoes: 'sandal', shoeC: '#6d2b17', extras: ['earrings', 'pottu', 'jasmine', 'bangles', 'chain'], browW: 9, v: { hz: 198, k: 1.12, sp: 1.08 } },
  appa: { name: 'Appa', skin: S[2], hair: 'short', hairC: '#231a2c', top: 'shirt', topC: '#ffffff', bottom: 'lungi', botC: '#2f7fd1', shoes: 'sandal', shoeC: '#5a2d18', stache: 'thick', build: 'round', face: 'square', extras: ['towel'], v: { hz: 104, k: .94, sp: .97 } },
  paati: { name: 'Paati', skin: S[3], hair: 'bun', hairC: '#e9e6f2', browC: '#c9c4d6', top: 'saree', topC: '#7b3fa0', trim: '#ffcb2e', blouse: '#e8574b', bottom: 'saree', botC: '#7b3fa0', shoes: 'bare', size: 'elder', extras: ['specs', 'pottu', 'earrings', 'bangles'], browW: 9, v: { hz: 182, k: 1.06, sp: .88, shake: 1 } },
  thatha: { name: 'Thatha', skin: S[2], hair: 'sides', hairC: '#f1eef8', browC: '#e2deee', stache: 'big', stacheC: '#f1eef8', top: 'kurta', topC: '#f7ead0', trim: '#c9952c', bottom: 'lungi', botC: '#ffffff', shoes: 'sandal', shoeC: '#5a2d18', size: 'elder', extras: ['specs'], v: { hz: 98, k: .96, sp: .84, shake: 1 } },
  kutty: { name: 'Kutty', skin: S[3], hair: 'spiky', hairC: '#1d1424', top: 'tshirt', topC: '#ffd23f', pattern: 'stripes', patC: '#e8364f', bottom: 'shorts', botC: '#2563c9', shoes: 'sneaker', shoeC: '#18a058', size: 'kid', extras: ['blush'], v: { hz: 298, k: 1.3, sp: 1.12 } },
  papa: { name: 'Pappu', skin: S[4], hair: 'pigtails', hairC: '#2a1a2e', trim: '#ff4f8b', top: 'frock', topC: '#ff7fb0', pattern: 'dots', patC: '#fff', bottom: 'frock', botC: '#ff7fb0', shoes: 'shoe', shoeC: '#c2185b', size: 'kid', extras: ['blush', 'lashes'], browW: 9, v: { hz: 318, k: 1.34, sp: 1.08 } },
  boss: { name: 'Boss', skin: S[4], hair: 'slick', hairC: '#2a2030', top: 'suit', topC: '#2b3563', trim: '#e8364f', bottom: 'pants', botC: '#2b3563', shoes: 'shoe', shoeC: '#1d1424', stache: 'thin', build: 'round', face: 'square', v: { hz: 96, k: .9, sp: .98 } },
  zara: { name: 'Zara', skin: S[5], hair: 'bob', hairC: '#3b1f4a', top: 'suit', topC: '#7a3ff2', trim: '#7a3ff2', bottom: 'pants', botC: '#31215f', shoes: 'shoe', shoeC: '#1d1424', build: 'slim', extras: ['specs', 'lashes'], specC: '#e8364f', browW: 9, v: { hz: 206, k: 1.13, sp: 1.08 } },
  robo: { name: 'Robo', kind: 'robot', skin: '#b9c4d6', topC: '#4cc3d9', shoes: 'shoe', shoeC: '#5a6785', v: { hz: 150, k: 1.05, sp: 1, robot: 1 } },
  puli: { name: 'Puli', kind: 'tiger', skin: '#f79a2b', top: 'suit', topC: '#1f5a52', trim: '#ffcb2e', bottom: 'pants', botC: '#1f5a52', shoes: 'shoe', shoeC: '#2a1a14', v: { hz: 88, k: .86, sp: .92 } },
  yaanai: { name: 'Yaanai', kind: 'elephant', skin: '#9aa7bd', top: 'shirt', topC: '#ffb52e', pattern: 'floral', patC: '#e8364f', bottom: 'shorts', botC: '#2563c9', shoes: 'bare', build: 'round', v: { hz: 82, k: .82, sp: .86 } },
  kaakaa: { name: 'Kaakaa', kind: 'crow', skin: '#2b2a45', top: 'tshirt', topC: '#ffffff', bottom: 'shorts', botC: '#e8364f', shoes: 'sneaker', shoeC: '#ffb52e', size: 'kid', extras: ['tie'], v: { hz: 236, k: 1.2, sp: 1.14, rough: 1 } },
  poonai: { name: 'Poonai', kind: 'cat', skin: '#6f7690', top: 'hoodie', topC: '#ff4f8b', bottom: 'pants', botC: '#2c2550', shoes: 'sneaker', shoeC: '#ffffff', size: 'kid', v: { hz: 262, k: 1.22, sp: 1.02 } },
  naai: { name: 'Naai', kind: 'dog', skin: '#d8a066', top: 'polo', topC: '#2f7fd1', bottom: 'shorts', botC: '#1d3557', shoes: 'sneaker', shoeC: '#e8364f', size: 'kid', v: { hz: 176, k: 1.1, sp: 1.1 } },
  pei: { name: 'Pei', kind: 'ghost', skin: '#f7f5ff', v: { hz: 226, k: 1.0, sp: .84, shake: 1 } },
};
export const ORDER = Object.keys(CAST);
