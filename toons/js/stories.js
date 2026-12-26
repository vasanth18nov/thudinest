// Ready stories. Each line is [who, words, mood, action]. cover: who is on the matchbox.
const S = (id, title, brand, cover, bg, o, ...scenes) => ({ id, title, brand, cover, bg, ...o, scenes: scenes.map(([place, ...l]) => ({ place, lines: l.map(([who, text, mood = 'auto', act = '']) => ({ who, text, mood, act })) })) });
export const STORIES = [
  S('call', 'The Five Minute Call', 'Boss Brand', 'boss', '#ffc91f', { voiced: 1 },
    ['office', ['boss', 'Quick five minute call, team!', 'happy', 'up'], ['arun', 'That was three hours ago.', 'sleepy'], ['boss', 'Slide forty seven. My journey.', 'proud', 'hips']],
    ['brain', ['brain', 'I packed my suitcase. I am leaving through his ear.', 'sleepy']],
    ['office', ['boss', 'So Arun, what do you think?', 'normal', 'point'], ['arun', 'Me? Think?', 'shocked']],
    ['brain', ['brain', 'He said our name! Search every drawer!', 'scared', 'runin'], ['brain', 'I found one song from 2009 and half a sandwich.', 'confused']],
    ['office', ['arun', "Sir, let's take this offline.", 'proud', 'cross'], ['boss', 'Genius! Promote this man!', 'cry', 'clap'], ['arun', 'Quick five minute call, team?', 'naughty', 'up']]),
  S('crow', 'Five Star Crow', 'Kaakaa Brand', 'kaakaa', '#18b6c8', { voiced: 1 },
    ['nest', ['kaakaa', 'Good morning. I am here to check in.', 'proud', 'walkin'], ['meena', 'You are a crow.', 'confused'], ['kaakaa', 'I am a guest. With feathers.', 'angry'], ['meena', 'Fine. Breakfast is idli.', 'normal', 'cross'], ['kaakaa', 'Idli? I live here now.', 'love'], ['meena', 'For how many days?', 'shocked'], ['kaakaa', 'Until the idli ends.', 'happy'], ['amma', 'Who took all my idli?', 'angry', 'runin'], ['kaakaa', 'Five stars! Would steal again!', 'naughty', 'away']]),
  S('ai', 'Amma and the AI', 'Amma Brand', 'amma', '#ff5a94', { voiced: 1 },
    ['kitchen', ['robo', 'Hello. I am the smartest AI in the world.', 'proud', 'walkin'], ['amma', 'Good. Where is my steel dabba?', 'normal', 'hips'], ['robo', 'Searching ten million databases.', 'think'], ['amma', 'The one your uncle borrowed in 2014.', 'angry'], ['robo', 'Error. Nobody returns a dabba.', 'scared'], ['amma', 'Then you are not so smart. Eat.', 'proud'], ['robo', 'I am a robot. I do not eat.', 'confused', 'shrug'], ['amma', 'So thin! Eat!', 'shocked'], ['robo', 'This sambar just updated my heart.', 'love'], ['amma', 'Good boy. Now wash the plate.', 'happy']]),
  S('newyear', 'Happy New Year', 'Pattasu Brand', 'papa', '#7a3ff2', { voiced: 1, banner: 'Happy New Year' },
    ['party', ['meena', 'Happy New Year, everybody!', 'excited', 'jump'], ['appa', 'This year I will wake up at five.', 'proud', 'flex'], ['paati', 'He said that in 1998.', 'laugh'], ['kutty', 'This year I will finish all my homework!', 'excited', 'runin'], ['paati', 'Stop it! My teeth will fall!', 'laugh'], ['meena', 'Whatever comes, we will laugh together.', 'love'], ['all', 'Happy New Year from our family to yours!', 'excited']]),
  S('interview', 'The Tiger Interview', 'Puli Brand', 'puli', '#18a058', { voiced: 1 },
    ['office', ['zara', 'So, why do you want this job?', 'normal', 'cross'], ['puli', 'I ate the last manager.', 'proud', 'self'], ['zara', 'Strong leadership. I like it.', 'scared'], ['puli', 'I also work well in teams. Tasty teams.', 'naughty'], ['zara', 'Any weakness?', 'confused'], ['puli', 'Goats.', 'love'], ['zara', 'When can you start?', 'scared'], ['puli', 'I already started. With parking security.', 'naughty', 'whisper'], ['zara', 'You are hired! Please do not eat the coffee machine.', 'excited']]),
  S('homework', 'The Homework Defence', 'Kutty Brand', 'kutty', '#ff7a1a', { voiced: 1 },
    ['school', ['zara', 'Kutty, where is your homework?', 'angry', 'hips'], ['kutty', 'Miss, I donated it.', 'proud'], ['zara', 'Donated?', 'confused'], ['kutty', 'To my dog. He was hungry.', 'sad'], ['zara', 'Dogs do not eat homework!', 'angry'], ['naai', 'Objection, Miss. It was delicious.', 'proud', 'walkin'], ['zara', 'The dog can talk?', 'shocked'], ['naai', 'Yes. And the answer to question four is wrong.', 'normal', 'up'], ['kutty', 'Traitor!', 'cry', 'facepalm']]),
  S('key', 'The Silver Key', 'Moolai Brand', 'brain', '#3a5bd9', { voiced: 1 },
    ['bed', ['arun', 'Finally. Good night, world.', 'sleepy']],
    ['brain', ['brain', 'Quick question! Did we lock the door?', 'excited', 'runin']],
    ['bed', ['arun', 'Yes. Go to sleep.', 'angry']],
    ['brain', ['brain', 'Are you sure? Which key?', 'think']],
    ['bed', ['arun', 'The silver one.', 'confused']],
    ['brain', ['brain', 'We do not have a silver one!', 'shocked']],
    ['nest', ['arun', 'It is locked. It was always locked.', 'sleepy', 'runin']],
    ['bed', ['arun', 'Happy now?', 'angry', 'hips']],
    ['brain', ['brain', 'Very. Now, about that thing you said in 2011.', 'naughty']],
    ['bed', ['arun', 'Nooo!', 'cry', 'headhold']]),
  S('pongal', 'Pongalo Pongal', 'Karumbu Brand', 'thatha', '#ffc91f', { voiced: 1 },
    ['pongal', ['amma', 'Pongalo Pongal!', 'excited', 'jump'], ['kutty', 'Amma, why do we let the milk boil over?', 'confused'], ['thatha', 'Because happiness should overflow, kanna.', 'happy', 'up'], ['kutty', 'Then why did you shout when my soda overflowed?', 'naughty'], ['thatha', 'That was on my phone.', 'angry'], ['kutty', 'Your phone was very happy.', 'laugh'], ['all', 'Happy Pongal to you and your family!', 'excited']]),
  S('puli', 'டீ கடை புலி', 'தமிழ் Brand', 'appa', '#e3262e', {},
    ['tea', ['appa', 'அண்ணே, சூடா ஒரு டீ!', 'happy', 'walkin'], ['puli', 'எனக்கும் ஒரு டீ.', 'normal'], ['appa', 'புலி! புலி!', 'shocked', 'jump'], ['puli', 'எங்கே? எங்கே புலி?', 'scared'], ['appa', 'நீதான் புலி!', 'angry', 'point'], ['puli', 'ஓ! நான் பூனை என்று நினைத்தேன்.', 'sad'], ['appa', 'சரி சரி. சர்க்கரை போடலாமா?', 'confused'], ['puli', 'வேண்டாம். நான் டயட்டில் இருக்கிறேன்.', 'shy']]),
];
let n = 0; const uid = () => 'l' + (++n).toString(36) + Math.random().toString(36).slice(2, 6);
export const fresh = s => ({ v: 1, from: s.id, title: s.title, scenes: s.scenes.map(c => ({ place: c.place, lines: c.lines.map(l => ({ id: uid(), ...l })) })), cast: structuredClone(s.cast || {}), music: s.music || 'auto', look: s.look || 'bright', words: 'captions', format: '9:16', props: true, subscribe: false, ending: 'subam', banner: s.banner || '' });
export { uid };
