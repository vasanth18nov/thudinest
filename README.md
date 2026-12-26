# Thudi Nest No. 2 — Thudiyalur, Coimbatore

A landing page for **Thudi Nest No. 2**, a cozy container home on MTP Road, Poombuhar Nagar, Thudiyalur, Coimbatore — with a built-in game hub for guests.

## Live Site

Deployed via Netlify → add your Netlify URL here.

## What's Inside

- **Landing page** — Property details, photo gallery, amenities, house rules
  - Hero: a drawn scene on a canvas, no photo. The container home, the garden and a peacock are painted in code. As you scroll he lifts his train and fans it open, the afternoon turns to a blue evening and the house lights come on; tap him and he shivers his train. The house and garden are painted once into day and night layers, the sky, lights and peacock every frame. `?debug` exposes `window.__ths` (state, `info()` with sizes and timings). Without JavaScript the old photo shows instead.
  - Languages: English, Tamil, Hindi, Malayalam, Telugu and Kannada. A chooser asks on the first visit, after the intro (remembered in localStorage as `th-lang`); the globe button in the nav changes it; `?lang=ta|hi|ml|te|kn|en` links straight to one. Landing page only; the game hub and sub-pages stay in English. Phrases are matched by their English text (rescanned on every switch, so copied parts such as the booking form follow), headings and linked sentences are swapped whole (`data-i18n`), and `data-cap`, `data-ph` and `data-cursor` are translated too. Noto fonts load only for the chosen script. Translations and the build script live outside the repo in `~/thudinest-assets/i18n` (`build.py` applies them to a page without them).
  - Scroll driven: the hero window opens to the full screen, the rooms slide past sideways, the four offers stack as cards, the road on the map draws itself. Dark theme, with the animated letter ring beside the intro. All plain CSS and one small scroll loop in `index.html` (classes prefixed `th-`); the only library is Lenis for smooth wheel scrolling. Motion is switched off for visitors who ask for reduced motion.
  - Fonts are self hosted in `fonts/` (Fraunces and Instrument Sans, both SIL Open Font License).
  - Booking: the hero card, the closing booking bar and the phone sheet are plain GET forms to the Airbnb listing (`airbnb.com/rooms/1441766933044504126`) with `check_in`, `check_out` and `adults` (1 or 2; the home sleeps 2). Empty dates are left out of the link. On phones a booking dock appears after the hero.
  - Premium layer: a short intro (counter, wordmark, curtain) on the first visit of a session, skipped with a `#hash` or `?nointro`; smooth wheel scrolling with [Lenis](https://github.com/darkroom-engineering/lenis) 1.3.27 (MIT, vendored in `vendor/lenis.min.js`, loaded only for a mouse or trackpad); a cursor that labels photos and games; magnetic buttons; film grain (`images/grain.png`, larger screens); photo previews on the guest list; the local time in Coimbatore; a view transition into the game hub where the browser supports it. Reduced motion turns all of it off.
  - Listing figures (4.92, 62 reviews, 94% five star, category scores and review topics) were taken from the Airbnb listing in November 2026; update them in the reviews section when they change.
- **Game Hub** — Indian Rummy, Chess (Hard AI), Ping Pong with power-ups, and
  14 more games including **Bazooka Man** (`/bazooka-man/`), a standalone
  physics-puzzle game, and **Floodlit Over** (`/cricket/`), a 3D cricket
  batting game, **Guest Rush** (`/guest-rush/`), a 3D homestay game, and
  **Rally Point** (`/bm/`), a 3D badminton game, **Final Whistle**
  (`/football/`), a 3D football game on a futsal court or in a stadium, and **Sunset Spike**
  (`/volleyball/`), a 3D beach volleyball game, and **One Breath** (`/sniper/`),
  a 3D sniper game — see below.

## Adding Property Photos

Upload your actual photos to the `images/` folder and name them:

| File | What it shows |
|------|--------------|
| `images/exterior.jpg` | Outside / front view of the container home |
| `images/bedroom.jpg` | Bedroom interior |
| `images/bathroom.jpg` | Bathroom interior |
| `images/living.jpg` | Living area / kitchenette |

The page uses beautiful gradient fallbacks until real photos are added.

## Deploy to Netlify

1. Push this repo to GitHub
2. Go to [netlify.com](https://netlify.com) → New site from Git
3. Connect your GitHub repo
4. Build command: *(leave blank)*  
5. Publish directory: `/` (or `Downloads/` if deploying a subfolder)
6. Click Deploy

## Bazooka Man (`/bazooka-man/`)

A standalone, original 2D physics-puzzle game — plain HTML/CSS/vanilla JS,
no build step, no dependencies. Aim a bazooka (click/tap-drag or keyboard)
and break through destructible brick walls, glass panels and explosive
barrels to take out the people holed up in 1- and 2-tier buildings across
10 levels, earning up to 3 stars per level. Progress and the mute setting
are saved in the browser via `localStorage`; there is no server or
database.

**Local development** — this game (and the rest of the site) is plain
static files, so any static file server works. From the repo root:

```bash
python3 -m http.server 8080
# then open http://localhost:8080/bazooka-man/
```

(Opening `bazooka-man/index.html` directly via `file://` also works, since
every asset reference inside `/bazooka-man/` is relative to that folder.)

**Deployment** — this whole repo *is* the GitHub Pages site for
thudinest.com (see the `CNAME` file at the repo root). There's no build
step: commit and push, and `/bazooka-man/` is live at
`https://thudinest.com/bazooka-man/` once Pages redeploys. A link to it was
added as a new game card in the Play hub's `.game-cards` list in the root
`index.html`.

**Adding more levels** — level data lives in `bazooka-man/js/levels.js` as
a single `LEVELS` array; push a new object with a unique `id` and a
`build()` function that returns the level's entities (see the comments at
the top of that file). Level count, the level-select grid, and saved
progress all size themselves off that array automatically.

## Floodlit Over (`/cricket/`)

A standalone 3D cricket game: your side against a **World XI**, as a T20 under floodlights (2, 5, 10 or 20 overs, coloured kits,
white ball) or a Test match in daylight (15, 30 or 90 overs, or until all
out; whites, red ball, white sightscreens, a slip cordon, bowlers in spells).
A coin toss decides who bats first: call it, and if you win, choose to bat
or bowl. When your side bats you play the shots; when it fields you bowl:
pick the line and length (arrow keys, or tap the pitch), the variation
(outswinger, inswinger, seam or slower ball; the spinners' stock ball, arm
ball and wrong'un) and the bowler, then stop the release meter in the gold.
The computer bats against you, reading the ball and the match situation.
Auto play (the Auto button, or A) hands your job to the computer, batting
or bowling, until you tap it again to take over.
When your side bats first, the World XI chase can instead be batted by a
friend on the same device or played out by the computer. The game gives
the result (won by runs or wickets, tie, or a draw in a timed Test). The
side is chosen on the start card: **Thudinest Coimbatore** (blue and gold;
a 13-player squad of Kavin, Harsha, Sabari, Thananjay, Vikrant Sahoo,
Vasanth, Pooja, Jay, Venkatesh, Govind, Sundarraj, Durai and Kumma),
**Team AMH** (green and orange; Pandi, Narayanan, Babu, Veera, Anantha,
Renault Prem, Senra, Karthik, Rams, Ganesh and Azeez) or **Ragging Bulls**
(black and red; a 17-player squad of Vedu, Narayanan K, Sriram, Appandraj, Bharath,
Praveen, Deepak, Sathya, Ravi, Bruce, Ananth, Saran, Akshay, Sairam, Siddhu,
Ishaq and Parthiban), each with its own commentary
lines and crowd chant; each side has at least four left-handers (marked LH),
who stand, swing and get bowled at as left-handers, with the field mirrored.
The arrow keys always point at the side of the field on that side of the
screen, so they swap for a left-hander and for the view from behind the
bowler. The start screen picks which 11 bat (the first 11 by
default, remembered per browser). Read the length from the marker on the pitch, pick a shot with the arrow
keys (or the on-screen pad on phones), S to sweep, and time the swing with Space.

- Five bowlers (three pace, two spin) with their own deliveries, a
  natural run-up, gather, delivery stride and follow-through
- Live two-voice commentary: a lead caller who calls each ball as it
  happens (run-up, the stroke, the result) and an analyst who follows up
  (players' names, six distances, streaks, milestones, wides and free hits).
  The voices are expressive British-English recordings rendered offline with
  the open [Chatterbox](https://github.com/resemble-ai/chatterbox) model
  (MIT), the excitement dialled up for the big moments, in two voices based on
  [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache-2.0); they
  ship as three small MP3 banks in `cricket/voice/` and the crowd ducks under
  them. Toggle with V. If the banks cannot load, the browser's speech engine
  reads the written commentary instead
- The home crowd's anthem: an original terrace song (the crowd sings the tune,
  chants "Thu-di-nest!" with three claps, a bass drum and a brass band),
  first after the second over and again every few overs, with a Mexican wave
  round the stands. A wicket hushes it; switch it off on the start card
- Test cricket that feels like a Test: in a full day (90 overs, or until
  all out) there are lunch, tea and stumps every 30 overs with the light
  turning golden through the evening session; the ball swings when new, goes
  soft and then reverses, and a new ball is taken every 80 overs; spinners
  get more turn as the pitch wears, bowlers lose pace late in a long spell,
  and the captain crowds a new batter with catchers (slips, gully, short leg)
  and spreads the field for a set one. Test fields keep the catchers behind
  the bat and leave the drives open, with at most one fielder in front. You can declare (tap Declare twice)
- Wides and front-foot no-balls with the umpire's signals, a free hit after a
  T20 no-ball (you can't be bowled or caught), byes when the keeper fumbles,
  and extras and bowling figures on the scorecard
- A small field map (fielders, batters and the ball from above) under the
  speed gun; tap it to shrink it to a dot
- Athletic players: broad shoulders, a V-shaped torso and muscular arms and legs
- A pause button (or P); pausing also stops the crowd and the commentary
- Every 25 runs the team makes (25, 50, 75, 100...) the cheerleaders dance
  for eight seconds, longer at 100; the next ball waits for them
- Milestones (25, 50, 100, 150 and 200): the batter turns to the dressing
  room and raises his bat, the crowd stands, a DJ beat starts and
  cheerleaders dance on stages branded with the home side's name, with
  the cameras cutting to him and then to the stage
- Replays of sixes and wickets: the whole delivery is recorded and shown again
  in slow motion from a side-on camera (a stump camera for bowled); tap to skip
- Crowd cheers for boundaries and wickets, mixed below the commentary
- Strokes with real footwork: the batter strides to the pitch of the ball
  (or goes back and across) while it is in the air, the bat comes down
  straight with the hands leading, and each shot has its own held finish.
  Sweep mode puts the batter down on one knee for the sweep, slog sweep,
  paddle, scoop, reverse sweep and reverse ramp; flicks off the pads, hooks
  and late cuts are named by the line and height of the ball.
  Tap an arrow twice for the finer angle: the flick and square drive off the
  front foot, the glance and late cut off the back foot (with lofted
  versions: lofted flick, inside-out over cover, hook behind square, upper
  cut over the slips). Leave the ball and the batter shoulders arms
- Defend mode (D or the DEFEND button) makes Swing play a defensive shot; a
  well-timed defence is never out, only a mistimed one can edge or miss
- Batter confidence: well-timed shots and boundaries build it (and good
  leaves in Tests), misses and edges dent it. A confident batter gets
  slightly wider timing windows and more power, so lofted shots clear the
  rope more often; the meter sits in the shot panel
- A T20 field (four in the ring, four on the rope, slip or short leg), fair
  catching (a clean, well-timed stroke along the ground can't be caught) and
  return throws that go into the keeper's gloves
- Fast loading on phones, with a real loading percentage: the engine
  download is measured in bytes, then every build step, texture and shader;
  shaders are built one at a time so the page never freezes on a number, and
  materials share shaders (9 on phones), which is what a first visit spends
  most of its time on. A stalled download retries from a CDN, and a stage
  that stops reporting offers a reload. Tapping Start early shows a progress
  card and starts the innings at 100%
- "Thudinest Sixer / Four / Wicket" pop-ups, Thudinest boundary boards
  and outfield logos, and a full scorecard with a wagon wheel at the end

It's one page, `cricket/index.html`, plus the voice banks in `cricket/voice/`
and [three.js r149](https://threejs.org) (`cricket/three.min.js`, MIT, served
from this site): plain HTML/CSS/JS. Best scores are saved in the
browser via `localStorage`; there is no server or database.

**Local development** — from the repo root run
`python3 -m http.server 8080` and open `http://localhost:8080/cricket/`.

**Deployment** — commit and push; `/cricket/` is live at
`https://thudinest.com/cricket/` once Pages redeploys. It's linked from a
game card in the Play hub's `.game-cards` list in the root `index.html`.

**Realistic players** — every player, on every side, is one of eleven
realistic Mixamo characters (no fantasy or cartoon ones), used exactly as
downloaded (no kit, pads, helmet or gloves): Ch01, Pete, Josh, Adam, Steve,
Ch42, James, Remy, the footballer, the SWAT officer and the racing driver.
Each side shuffles them once per page load and deals one to each player of
its XI, so no two players in a team look alike (the same character can turn
out for both sides). Both umpires are The Boss. Claire, with pom-poms, is the
cheerleader on all four stages, dancing Mixamo's Salsa Dancing (she never
plays; `DANCERS` in `buildBodies`). The models
are `cricket/players/*.glb` (about 20 MB in all; `gltf.js` is three.js r149's
GLTFLoader as a plain script). The drawn rigs still do all the posing; each
frame a model copies its rig's joints, with IK putting the hands on the bat
or ball and the feet on the ground, and on the bat the thumbs wrap the
handle. The keeper is always someone bareheaded (Ch01, Josh, Adam, Ch42, Remy
or the footballer), so no hat or hood hides where the ball pitches. The models play
Mixamo clips where one fits (`cricket/players/moves.json`, built from the
downloads by `~/thudinest-assets/tools/build-clips.mjs`): the keeper's takes
(Goalkeeper Catch, Football Catch for a bouncer, Goalkeeper Diving Save, a
Goalkeeper Sidestep first for one a little wide); the fielders' stops, dives
and catches (Goalkeeper Catch, Football Catch, Receiver Catch for a skier),
the Goalkeeper Overhand Throw back, Running, Breathing Idle and a Victory
Idle after a catch; and for the batter, Golf Chip turning his body through a
lofted drive (his arms stay on the bat, the impact on the contact), Golf Putt
Failure's frustrated straighten-up after a swing and a miss, and Silly
Dancing, bat in hand, for a milestone (from 50 the cheerleaders dance too; a
25 is his dance alone). Takes and catches are timed so the catch comes as the ball
arrives and steered so the hands meet it.

**Grounds** — the start card picks the stadium (stands, floodlights,
cheerleaders) or the gully ground: a dusty neighbourhood maidan with a mud
pitch, a whitewashed compound wall with painted ads and kids sitting on it,
houses with water tanks, coconut palms, electric poles and a temple tower,
in afternoon light, played with a red tape ball that shows against the dust.
The field is the same size, so the game plays the same.
The choice is remembered (`floodlit.venue`).

On a phone-sized screen the cameras close in (a tighter lens, the batsman
camera nearer, aimed so the bowler's end clears the scorecard; `PHONE_CAM`,
separate for portrait and landscape) and the ball is drawn a quarter bigger,
so the players read at that size. Gameplay is unchanged.

Add `?classic` to the address to play with the drawn players only;
the game also falls back to them if the models fail to load. The Mixamo
downloads and the build scripts live outside the repo, in
`~/thudinest-assets/`.

**Changing a squad or adding a side** — edit `SQUADS` near the top of the
script in `cricket/index.html` (name, shirt number, skin tone, look) and the
side's entry in `HOME_TEAMS` (name, shirt text, kit colours, anthem file);
the start card builds its squad buttons from them. A new side also needs a
`data-team` button in the start card, and its players' commentary clips.

## Guest Rush (`/guest-rush/`)

A single-file 3D game (`guest-rush/index.html`, no build step). You are the
host of a tropical homestay at sunset. Guests arrive at the gate one at a
time with a request: carry their bags from the car up to their room, find a
lost phone charger in the house, water the droopy plants with the hose,
fetch a cold drink from the kitchen fridge, or guide a lost friend back to
the gate. Each job scores points (more for speed and streaks) and a host
tip; timers shrink as the evening goes on, and three missed guests end it.

Controls: WASD / arrows to move (Shift walks), Space to pick up or drop,
E to interact, C for follow / top-down camera, M to mute, P or Esc to pause.
On phones: a joystick on the left half, and Interact / Camera buttons.

Three.js r170 and its add-ons load from jsDelivr. The characters are the
Ready Player Me and Michelle glTF models from the three.js examples,
re-dressed at load time (batik shirts, pelekat sarongs, songkok, tudung).
Their idle, walk, run, carry, pick-up and wave clips are baked for the rig by
a small pose solver, so any Mixamo-style humanoid works: change `MODEL_URL`
(and optionally `MODEL_URL_ALT`) at the top of the script. If a model fails
to load, a simple placeholder is used and a warning is logged. Textures are
painted procedurally except the hardwood, water normals and the sunset HDR
environment, which come from the three.js examples on jsDelivr. Sound is all
Web Audio synthesis. `?debug` exposes `window.__gr` for test bots.

## Rally Point (`/bm/`)

3D singles badminton at the "Thudinest Open": you against the computer at
three levels (Club, National, World Tour), a quick game to 11, one game to
21 or best of three, with rally scoring, service courts, intervals, game and
match point, and the chair umpire's calls. Watch it in the **broadcast** view
(high behind your baseline, as on television) or the **side** view
(courtside at the net), and switch at any time.

Controls: three shots, each meaning what fits the shuttle's height. **Clear**
(J) goes high and deep, or lifts from low down. **Drop** (K) plays short, or
a net shot near the net. **Smash** (L) hits down from overhead, or drives,
pushes or kills lower down. Press just before the shuttle arrives; the ring
under your feet (and the buttons on a phone) light up for a Perfect. With
auto-run on, your player runs to the shuttle and the stick or WASD aims;
with it off, the stick moves you. C switches the camera, P pauses. Touch
screens get a floating stick and three buttons. A gamepad works too.

How it works:

- `bm/js/sim.js` is the game with no graphics: the shuttle flies with real
  quadratic drag (terminal speed 6.8 m/s, so clears hang and smashes die), a
  solver aims every shot to land where it was meant to, players plan where
  to meet the shuttle, the computer picks shots and makes mistakes by level,
  and BWF rules keep the score. It runs in Node for test matches.
- `bm/js/game.js` draws and films it with three.js r170 (bundled into
  `bm/vendor/three.js`, served from the site, no CDN). The players are the
  sporty Mixamo characters from the cricket game (`bm/players/*.glb`, copies,
  so the two games don't depend on each other) and Josh umpires in his
  blazer. Footwork comes from the cricket game's motion-capture clips
  (`bm/players/moves.json`: idle, run, sidestep, cheer, miss, dive); the
  strokes are drawn on top with two-bone IK so the racket's strings meet the
  shuttle at the contact. Smash winners and long rallies get slow-motion
  replays, and close line calls get a shuttle review. Sound is synthesised
  with Web Audio; the umpire speaks through the device's speech voices.
- `bm/players/faces/*.jpg` are the menu portraits (`?faces` renders them
  again from the models). `?debug` exposes `window.__bm` for test bots.

Build tools and the headless tests (Playwright on the Mac's GPU, and Node
match simulations) are in `~/thudinest-assets/bm/`.

## Set Point (`/tennis/`)

A 3D tennis game: singles on centre court at the Thudinest Open, a floodlit stadium at twilight. You play the near
end against the computer at three levels (Club, Challenger, Grand Slam), in the broadcast view or courtside. Three
formats: Quick (first to four games, a tiebreak at 3 all), a set to six, or best of three sets, with real scoring
(15, 30, 40, deuce, advantage, tiebreaks to seven, the serve changing every game and every two points in a tiebreak).

- **The tennis** (`js/sim.js`, no graphics, so it runs headless in Node for test matches): the ball flies with drag and
  the Magnus lift of its spin (topspin dips and kicks, slice floats and skids), bounces off the hard court with
  friction that grips or skids it, and clips the tape now and then. A solver finds the launch that lands each shot where
  it was aimed and clears the net by the shot's margin; then a mishit spreads it by timing and skill. Shots: topspin,
  flat (a perfectly timed topspin from inside the baseline), slice, drop shot, lob, volley, drop volley, smash; serves
  flat, kick and slice, with faults, double faults and lets. Each player plans where to take the ball (a groundstroke
  as it falls through a metre after the bounce, on the rise when it would push him far back, a volley before the bounce
  at the net, an overhead on a lob) and runs there; a short ball attacked takes him to the net.
- **The computer** reads the ball late or early by its level, lets go a ball it judges out, mixes topspin, slice,
  lobs against a net player, drop shots against a deep one, approach shots and passing shots, and aims away from you,
  nearer the lines the better it is. Headless test matches between the levels give about 60% of first serves in, rallies
  of four to seven shots, and winners and errors in roughly equal numbers; the stronger level wins every match.
- **Controls**: three shots (J topspin, K slice or with the stick pulled back a drop shot, L lob; at the net a volley, a
  drop volley or a lob; over your head a smash) and the same three for the serve (flat, kick, slice). Press just before
  the ball arrives: the ring under your feet lights up while a press would be Perfect. Auto-run takes you to the ball
  and the stick aims; with it off the stick moves you.
- **The look**: Rally Point's players, clips and IK, with tennis strokes keyed for a right-hander (a low-to-high
  forehand, a two-handed backhand, slices, volleys, the serve with its toss, trophy position and racket drop, the smash)
  and 68.5 cm rackets. A blue acrylic court inside green, the net with its centre strap and singles sticks, LED boards,
  four stands of seats whose front rows are Final Whistle's real spectators (they clap, hold their heads, stand up for a
  big point) and the rows above an instanced crowd, floodlight masts, the umpire in his chair, a score screen, a
  twilight sky with stars and the moon.
- **The broadcast**: score bug with sets, games and points, the umpire's calls spoken ("Fifteen love", "Deuce",
  "Advantage", "Game, set and match"), serve speeds, Perfect timing, break, set and match points, line reviews on
  close calls (the ball's mark, in or out by so many millimetres), replays of the best points, and full match stats
  (aces, double faults, first serves in, fastest serve, winners, errors, break points and net points won).

Files: `tennis/index.html`, `tennis/js/sim.js`, `tennis/js/game.js`, `tennis/og.jpg`; it loads three.js, the players,
the clips and the crowd sounds from `bm/` and the spectators from `football/models`.

## Sunset Spike (`/volleyball/`)

A 3D beach volleyball game: two against two on the sand at the Thudinest Beach Cup, the sun going down over the sea
behind the far end. You play the near side with a computer partner against a computer pair at three levels (Weekend,
Pro Tour, World Champs), in the broadcast view or from the sand beside the court. Three formats: Quick (one set to 15),
one set to 21, or best of three (21, 21, 15), with real rules: three touches a side, rally scoring, sets won by two,
the serve staying with a team while it wins and passing between partners when it comes back, the lines in and the
antennae out.

- **The volleyball** (`js/sim.js`, no graphics, so it runs headless in Node for test matches): the ball flies with drag
  and the Magnus lift of its spin (a jump serve and a spike dip with topspin, a float serve wanders), clips the tape and
  plays on, dies in the mesh, and counts as out off the antennae or under the net. Solvers find the launch that puts
  each touch where it was aimed (a pass high to the setter's spot, a set to where the hitter meets it at the top of a
  jump, a spike or a shot clearing the block). Each player plans where to take the ball and runs there; a ball out of
  reach is dived for. A block is a jump at the net: a stuff straight down, a touch off the hands, or a soft block up.
- **The computer** passes, sets and attacks with its level's skills, aims at the open court around the block and away
  from the defender (a cut shot over an in close blocker, a roll when the contact is too low), serves at the seams and
  the weaker receiver, blocks line or angle while the defender takes the other, reads the hitter some of the time,
  and lets go a ball it judges out. Headless test matches give side outs near 65%, rallies with digs and transition
  attacks, and the stronger level winning; a scripted human at average timing beats Pro Tour and loses to World Champs.
- **Controls**: one stick and two buttons. A (J or Space) is the main touch: the jump serve, the pass, the set, the
  spike and the block; B (K) the soft one: the float serve, a shot over the block, or attacking on two. Press just
  before the ball arrives; for a spike or a block the press is the jump. The ring under your feet and the buttons
  light up while a press would be Perfect. The serve is two presses (the toss, then the hit). Run to the ball for me
  (on by default) moves you and the stick aims the serve and the attack; off, the stick moves you too.
- **The look**: Rally Point's players, clips and IK, with volleyball arm poses (the platform, the set, the bow and
  arrow of the spike, the block, the dive) and jumps; a shader sky with the low sun and clouds, the sea with the sun's
  path on it and foam at the shore, raked sand that keeps the ball's marks a while, blue tape lines, the net with its antennae
  that bellies when the ball goes in, a grandstand of Final Whistle's spectators under a sail, flags, palms, umbrellas,
  festoon lights, and the referee on his stand who signals each point.
- **The broadcast**: score bug with sets, points, the server and set or match point, your side's touches, serve and
  spike speeds, the calls (Ace, Kill, Stuff block, Out, Off the antenna, Four touches…), Perfect timing, the score
  read out after each point, and match stats (kills, aces, stuff blocks, errors, side out, your fastest spike and
  serve, your timing, the longest rally).

Files: `volleyball/index.html`, `volleyball/js/sim.js`, `volleyball/js/game.js`, `volleyball/og.jpg`; it loads three.js,
the players, the clips and the crowd sounds from `bm/` and the spectators from `football/models`.

## Final Whistle (`/football/`)

A standalone 3D football game with two grounds: the **futsal court** (the default; a 40 x 20 m artificial-turf court
in a floodlit cage at night, five a side, 3 x 2 m goals, the ball playing off the rebound boards and netting so there
are no throw-ins, corners or goal kicks; a covered stand along the far side and a terrace behind each goal full of
supporters, the clubhouse, coconut palms and the city lights around it, `js/futsal.js`) and the **stadium** (a full-size 105 x 68 m pitch, eleven or seven a side,
`js/stadium.js`). The ground is chosen in Player vs AI setup and remembered; Quick match always goes to the futsal
court. Every player's own squad number is painted on the back of his shirt (the footballer's printed 7 is removed,
`numberedMaterial` in `js/kit.js`). The menu offers five modes:

- **Quick match**: your saved side against a random opponent on the futsal court, medium difficulty, 2½-minute halves
- **World Cup 2026**: pick one of the 48 nations of the 2026 World Cup and take it through its real group (three
  matchdays; the other results are played out from the sides' ratings), then the 48-team format's round of 32 (the
  twelve winners, twelve runners-up and eight best third-placed sides), last 16, quarter-finals, semi-finals and the
  final. A knockout draw goes to a penalty shootout you take. The hub shows your fixture, your group table, your road,
  the bracket and all twelve groups; the run is saved in the browser as you go (`js/worldcup.js`). At the end it
  tells you how it really finished: Spain beat Argentina 1–0 after extra time on 19 July 2026.
- **Player vs AI**: pick the ground and both sides (Thudinest Coimbatore, Team AMH, Ragging Bulls, World XI, the sides and names
  from Floodlit Over, or any of the 48 nations), the difficulty (easy, medium, hard), the half length (2, 3, 5 or 7½ minutes, shown as two
  45-minute halves) and the team size (11 a side, or 7 a side, the default on phones)
- **Penalty shootout**: five each at the same goal, then sudden death; you take your side's kicks and keep goal
  for theirs (push a side as he runs up to choose your dive)
- **Practice**: you and a striker partner against two defenders and a keeper; the ball resets after a goal or when
  it goes out (R for a new ball)

Controls. Keyboard: WASD or arrows move (as the camera sees it), Shift sprints, Space held and released shoots (the
longer, the harder; push a side to pick a corner, a weak shot is placed and curled), J passes to the teammate you push
toward (without the ball it switches player), K plays a through ball into space, L tackles (sprinting or from further
away, a slide; on the ball, a cross), E switches to the player nearest the ball, C changes the camera, Esc or P
pauses. Touch: a floating stick on the left half of the screen and Shoot (hold), Pass / Switch, Thru, Sprint (hold)
and Tackle / Cross buttons, their labels following the play. A restart (kick-off, throw-in, corner, goal kick, free
kick, penalty) waits for your button; the hint at the top says which.

The match. Every player is the footballer from the cricket game (`cricket/players/footballer.glb`, the rigged Mixamo
Ch38 character, converted from its FBX), wearing his team's kit: his white kit is recoloured texel by texel by
garment, the shirt, shorts and socks found from the mesh's own skin weights (`js/kit.js`), so skin, face, hair and
boots stay as they are. He plays the Mixamo clips in `cricket/players/moves.json` (Running, Breathing Idle, the
sidestep for moving across or backward, Goalkeeper Diving Save, catches and the overhand throw, a victory cheer for a
goal, Silly Dancing for the winners at full time and a frustrated straighten-up for the losers), blended by speed
with the run's rate matched to his pace; kicks, passes, slide and standing tackles, headers and the keeper's ready
crouch are laid over the clips on the same skeleton (`js/rig.js`, after Rally Point's retargeting). The ball
(`js/ball.js`) has drag, spin and the Magnus force (struck shots curl and dip), bounces that lose pace on the grass,
rolling resistance, posts and a crossbar it rebounds from, and nets that catch it and bulge. Passes and shots are
solved against that physics (`js/kicks.js`), so a pass arrives at the feet it was meant for. The laws: kick-offs,
goals, throw-ins, corners, goal kicks, fouls from a mistimed tackle (a free kick, or a penalty in the box), two halves
with the ends changed, and stats (possession, shots, on target, passes, tackles, corners, fouls).

The AI (`js/ai.js`): each side holds a 4-3-3 (or a 2-3-1 at seven a side) that shifts with the ball; the player
who gets to a loose ball first chases it; the nearest defender presses goal-side of the man on the ball and tackles
when it is there to win, the next covers; in possession two teammates offer angles and the forwards run in behind.
On the ball a player weighs a shot, every pass (progress, how open the receiver is, the lane), a through ball for a
runner who gets there first, a cross from wide, a clearance under pressure, or a dribble into space. The keeper
narrows the angle, reads where a shot will cross the line, steps or dives (the save's chance falls with the pace of
the shot), comes off his line one on one, claims loose balls in his box and gives the ball back out, thrown short or
kicked long. Difficulty changes reaction times, tackling, accuracy, the keepers and the pace.

Cameras: the broadcast view from the near touchline (default; closer in on a phone), a view from behind the play
(C), one behind the penalty taker, and a slow orbit round the scorer after a goal. The ground: mown stripes and FIFA
markings, goals with nets, corner flags, scrolling LED boards, four stands with an instanced crowd that jumps for a
goal, floodlight towers and a dusk sky (`js/stadium.js`).

The futsal supporters (`js/fans.js`) are real people: five of the Mixamo characters in `cricket/players` (Adam,
Josh, Pete and two others), baked by `football/tools/fans` into `football/models/fans.*`, each cut to about 1,000
triangles with their textures in one atlas and six poses stored per vertex: seated, two clapping frames, hands on head,
and two frames of jumping up with arms raised. The vertex shader blends the poses, so some 330 people (190 on a
phone) are five draw calls; each has his own timing, and about half wear a shirt recoloured from the team colours and
everyday ones. They clap a kick-off and a save, hold their heads at a save, a near miss or the woodwork, and are on
their feet for a goal. To change the people or poses: serve the repo root on port 8767, edit
`football/tools/fans/poses.py` and run it, then `python3 football/tools/fans/bake.py adam,ch01,ch42,josh,pete 1000`.

Sound (`js/audio.js`): Rally Point's crowd recordings (`bm/sfx`, CC0) for the murmur of the ground, the oohs,
applause and cheers, under a synthesised crowd: a swell of voices that rises as an attack nears goal, a drum and
handclap chant that starts up in quiet spells and after a goal, fans whistling at fouls. The kicks, the referee's
whistle, the woodwork and the net are synthesised too. On iPhones the page asks for the playback audio session, so
the game is heard with the silent switch on.

Files: `football/index.html` (HUD, menus, styles), `football/js/main.js` (boot, menus, loop, drawing),
`sim.js` (the match), `ai.js`, `rig.js`, `kit.js`, `ball.js`, `kicks.js`, `stadium.js`, `futsal.js`, `fans.js`,
`nations.js`, `worldcup.js`, `replay.js`,
`camera.js`, `input.js`, `audio.js`. It uses the three.js r170 bundle from Rally Point (`bm/vendor/three.js`) and the
cricket game's player models and clips; its only assets of its own are the baked supporters in `football/models`. Add `?lite` for the lighter renderer (no bloom, a smaller crowd and
shadow map; automatic on phones), `?play=quick`, `?play=shootout` or `?play=practice` to skip the menu, and `?debug`
for `window.__fw` (add `&ground=stadium` to the `?play=` links for the big pitch; the match, `shot(n, camera)` to step and draw a moment, `perf()` for the cost of a frame).

**The nations** (`js/nations.js`): each of the 48 has its real group, home and change colours, a strength rating
(0 to 100) and a starting XI from its final 2026 squad with the numbers they wore (from the squad lists on Wikipedia,
football365, the Croatian federation, SI and Seneweb; stars are marked `*`), plus the five it sends out on the futsal
court. The rating makes a side's passing, shooting, tackling, keeping and reactions surer or shakier (not its pace or
how often it goes into tackles, which the matches showed backfires). Flags are Twemoji (CC BY 4.0, `football/flags`).

**Goal replays** (`js/replay.js`): the last eight seconds are recorded every frame (each player's place and the 20
bones of his pose, the ball); after a goal the build-up plays back from a low camera beside the goal, slowing as the
ball goes in. A tap or key skips it.

**Changing a squad** — edit `TEAMS` at the top of `football/js/main.js` (name, short name, colours, kit and
keeper's kit, and the XI in order: keeper, four defenders, three midfielders, three forwards).

## Karaoke (`/karaoke/`)

A single-file karaoke app (`karaoke/index.html`, vanilla JS, no build step). Live
mic monitoring goes straight from the mic to `AudioContext.destination` with
`latencyHint: 0` and browser voice processing off, so no extra buffering is
added. Output-device choice uses `AudioContext.setSinkId` (Chrome/Edge).
Echo/reverb presets sit on top of the undelayed dry voice. Synced lyrics are
fetched from LRCLIB.net (CORS-enabled, no key). Also: a centre-channel vocal
remover for local files, YouTube links via the IFrame API (lyrics stay in
sync), a live note detector, and recording of the mix to WebM/M4A. The mic
needs https or localhost, which thudinest.com already provides.

## Thudinest Josiyam (`/josiyam/`)

A South Indian Vedic astrology (Jathagam) app in English and Tamil. Plain
HTML/CSS/JS, no build step and no server: everything is calculated in the
browser.

- `astro-engine.js`: sidereal positions with the Lahiri (Chitrapaksha)
  ayanamsa (Thirukanitham). Planets come from Astronomy Engine (MIT, vendored
  in `josiyam/vendor/`); the ascendant, mean/true nodes, nakshatra, pada,
  navamsa, Vimshottari dasha, panchangam and Tamil calendar are computed here.
  Checked against the Swiss Ephemeris: planets within 16", ayanamsa within
  0.1", true node within 42".
- `predictions-data.js`: the bilingual knowledge base (27 nakshatras, 12 rasis,
  12 lagnas, 9 grahas in 12 houses, yogas, doshas, dashas, transits, remedies).
- `sastra-engine.js`: the rule engine (functional benefics/malefics per lagna,
  Chevvai dosham with exceptions, Kala Sarpa, Pancha Mahapurusha, Gajakesari,
  Budhaditya, Neecha Bhanga and others) and the report it writes.
- `future-engine.js`: the 12-year forecast. Every month is scored from the
  running dasha, bhukti and antaram lords (their role and strength for the
  Lagna, the houses they rule and occupy) and from gochara (Jupiter, Saturn,
  Rahu and the fast planets from the Moon and Lagna). It produces year and
  life-area scores with the reasons, key dates and a reading for each bhukti.
- `motion.js`: the animations (casting sequence, planets flying into their
  houses, orbiting grahas, constellations, scroll reveals, card spotlight,
  count-ups, sliding tab indicators, progress bar). Reduced motion turns them off.
- `app.js`: form, place search, the South Indian chart, report tabs, the future
  section (fortune graph, year cards, bhukti list), dasha timeline, share link
  (`#d=…&t=…&lat=…&lon=…&tz=…`), WhatsApp share and print sheet.
- `og.jpg`: the 1200×630 link preview, laid out so WhatsApp's square crop still
  shows the whole zodiac ring and name. Rendered by
  `~/thudinest-assets/josiyam/og/render.mjs`; bump `?v=` in the meta tags when it changes.
- Places: `data/cities.json` is built from GeoNames (CC BY 4.0) by a script
  outside the repo (`~/thudinest-assets/josiyam/build_cities.py`). Typing
  searches only this file; "Search worldwide" sends one query to OpenStreetMap
  Nominatim (their policy forbids type-ahead). Time zones come from the city
  list or `vendor/tz-lookup.js`, and historical offsets (1942–45 war time,
  Madras time) come from the browser's time-zone data.
- `?lang=ta` opens in Tamil; the choice is remembered as `josiyam-lang`.
- Dakshinai popup: once a reader reaches the end of the chart (and it has been
  open at least 45 s) a UPI donation card appears. Closing it snoozes it for
  7 days, "I have offered" for 120 days (`josiyam-dakshinai` in localStorage).
  The footer link opens it any time. QR codes per amount live in
  `josiyam/dakshinai/` (made with Python `segno`); phones also get a UPI app
  button and a "save QR" PNG.
- `porutham.js`: Thirumana Porutham, the ten South Indian marriage checks
  (Dinam, Ganam, Mahendram, Stree Deergham, Yoni, Rasi, Rasi Athipathi,
  Vasiyam, Rajju, Vedhai), counted from the bride's star to the groom's, plus a
  Chevvai dosham comparison when both birth charts are known. Uthamam = 1,
  Madhyamam = ½; Rajju or Vedhai failing marks the match "not advised". Pure
  functions; `~/thudinest-assets/josiyam/tests/porutham_check.cjs` checks every
  star/pada pair. Rasi, Vasiyam and Stree Deergham tables vary between
  families, which the page says.
- `match.js`: "My family" (charts saved in this browser only, as
  `josiyam-family` in localStorage; tap to reopen, two taps to remove) and the
  Porutham section (partner by birth details, by star and pada alone, or from
  My family). It plugs into `app.js` through `window.JosiyamHooks`.
- `divine.js` / `divine.css`: the temple-light layer (sunburst, halo and lotus
  behind the hero wheel, deepam beside section titles, kolam dividers, temple
  skyline above the footer, gold dust following the pointer, a shower of
  marigold, jasmine and rose petals when a chart or a good match is revealed),
  plus the My family and Porutham styles. Reduced motion turns it off.

## Fraction Workshop (`/fractions/`)

Interactive fraction lessons: `index.html`, `fractions.css`, `fractions.js`
(plain JS, no libraries; fonts from Google Fonts).

- Hero: a tappable fraction wall (1 to 12ths) that lights up every equivalent row.
- Eight lessons: meaning (pizza / bar / number line), equivalent fractions and
  simplifying, comparing, adding and subtracting (step-by-step walkthrough),
  multiplying (area model), dividing ("how many fit" picture plus Keep, Change,
  Flip), mixed numbers.
- Calculator: any two fractions or mixed numbers, every step explained. One
  solver (`solve()` in `fractions.js`) drives the calculator, the walkthroughs
  and the practice answers.
- Practice: Easy / Medium / Hard / Mix question generator, two tries, then the
  worked solution. Best streak is kept in localStorage (`fractions-best`).
- Tests and the og.jpg renderer live outside the repo in
  `~/thudinest-assets/fractions` (`tests/ui.mjs` fuzzes the solver against exact
  arithmetic, answers 480 practice questions, checks phone overflow).

## One Breath (`/sniper/`)

3D sniper game (desert outpost seen from a ridge). Plain ES modules, three.js
r186 bundled in `vendor/three.js`, about 31 MB on first load.

- Six contracts with three stars each, plus **Last Stand** (endless waves, pick
  one of three perks after each wave). Cash buys rifle upgrades in the Armory.
- Bullets have travel time, drop and wind drift; the scope is zeroed at 100 m.
  Enemies fire back (duck on the red marker); long or last kills get a
  slow-motion bullet camera.
- Desktop: mouse to aim, right-click scope, wheel zoom, click fire, Shift hold
  breath, C duck, R reload, T thermal, M sound, Esc pause. Phones get on-screen
  buttons.
- `js/sim.js` is the rules and ballistics with no graphics (runs in Node);
  `js/game.js` ties it to `world.js`, `actors.js`, `fx.js`, `post.js`, `audio.js`.
- Progress is kept in localStorage (`onebreath.v1`). `?debug` exposes
  `window.__ob` for tests.
- Models, textures and skies are CC0 from Poly Haven; sounds are CC0 from
  Freesound (`CREDITS.txt`); characters are Mixamo.
- Bump `?v=N` on every script URL and import when releasing (Cloudflare caches
  JS for 4 hours).
- Asset pipeline and tests live outside the repo in `~/thudinest-assets/sniper`.

## Files

```
index.html      ← main site (landing page + game hub, all in one)
bazooka-man/    ← Bazooka Man game (standalone static page, own JS/CSS)
cricket/        ← Floodlit Over 3D cricket game (one page + voice/ commentary banks + players/ model)
guest-rush/     ← Guest Rush 3D homestay game (one self-contained page)
bm/             ← Rally Point 3D badminton (page, js/sim.js + js/game.js, vendor/three.js, players/)
volleyball/     ← Sunset Spike 3D beach volleyball (page, js/sim.js + js/game.js, og.jpg)
sniper/         ← One Breath 3D sniper (page, js/, vendor/three.js, assets/, sfx/, cover.jpg)
fractions/      ← Fraction Workshop: interactive fraction lessons, calculator and practice
toons/          ← Toon Kadai: type a story and a cartoon cast acts it out (page, js/, voices/, fonts/, og.jpg)
josiyam/        ← Thudinest Josiyam: South Indian Jathagam in English/Tamil (engine, knowledge base, data/cities.json)
images/         ← add your property photos here
README.md       ← this file
```

## Talkies (`/talkies/`)

A studio that makes a talking tiger video from a voiceover, entirely in the browser.

- `js/engine.js`: one WebGL 2 shader warps a still picture (jaw, eyelids, gaze, brows, smile, ears, breathing) and draws the teeth and tongue.
- `js/tiger.js` and `tiger/`: 21 sitting poses lined up with one shared `chair.webp`. Each pose is a still `_body`, a `_head` that moves on its own and, where a hand touches the face, that hand as `_front`. Only the head ever moves. Pictures load once; the graphics chip holds seven poses at a time.
- Two tigers, chosen at the top (`mode` in `js/app.js`, remembered as `talkies-tiger`). **Filmed tiger** is the main one: `js/film.js` plays 328 real video frames (`tiger/film/pNN.bin`, 24 WebP pictures each, sizes and face points in `film.json`) along a smooth path, forwards and backwards, so gestures (hand on chin, fingers together, finger to temple, head tilt) start with the sentence. `takes()` joins scenes into shots without a cut. The mouth is moved by the same shader, with `over` letting the beard slide over the collar. Room and chair are one still picture. Saved at 24 frames a second. **Picture tiger** is the 21 pose version with any background.
- Recording: `MediaRecorder` in `js/app.js`, with the pasted script shown as a teleprompter; silence at both ends is trimmed.
- `js/voice.js`: mouth movement from the sound, sharpened by the words. `js/director.js`: reads the prompt and plans scenes, poses, reactions and camera.
- `js/brain.worker.js`: Whisper (words) and CLIP (what a picture shows) through transformers.js from jsDelivr, downloaded once and run on the device.
- `js/export.js`: MP4 through WebCodecs and `vendor/mp4-muxer.mjs` (MIT). Sound is always AAC, made by `vendor/aac-encoder.worker.js` (from @mediabunny/aac-encoder 1.66.8, MPL 2.0, with FFmpeg's encoder, LGPL 2.1), never Opus, and is decoded and checked before saving. Fonts: Anek Latin and Tamil (SIL Open Font License).
- Uploaded pictures are kept in the visitor's own browser (IndexedDB). Nothing is sent to a server.
- After editing a script or the stylesheet, raise its `?v=` number.
- Memory: phones (`SMALL` in `js/app.js`) never load a listening model by themselves, keep fewer pictures on the graphics chip and use Whisper tiny on request. The current voiceover, script and prompt are kept in IndexedDB and restored after a refresh or crash; if a visit dies while a model is loading, automatic listening is switched off on that device.

## Toon Kadai (`/toons/`)

A cartoon studio in the browser: type a few lines, choose who says them, and the cast acts them out with voices, music, sound effects and an ending card. Plain ES modules, no build step, no server.

- A story is plain data: `{ title, scenes: [{ place, lines: [{ who, text, mood, act }] }], cast, music, look, words, format }`. `js/stories.js` holds the nine ready stories; `js/script.js` reads a pasted script and writes the request for Claude.
- `js/film.js`: `direct(story, clips)` turns a story and its voices into a timeline (entrances, poses, reactions, shots, pop up pictures, sounds, captions), and `draw(g, W, H, film, t)` paints any moment of it. Drawing depends only on the time, so the page, the saved video and the tests all show the same frame.
- `js/actor.js` draws every character from numbers (joints, faces, hair, clothes; person, brain, robot, tiger, elephant, crow, cat, dog, monkey, ghost). `js/cast.js` has the 18 regulars, `js/acting.js` the moods, poses, walking and blinking, `js/sets.js` and `js/sets2.js` the 17 places, `js/props.js` the pictures that pop up when their word is spoken.
- Voices, in order of choice: the visitor's own take for a line (with a voice changer), one uploaded voiceover matched to all the lines (`splitLines` in `js/studio.js`), ready recordings for the ready stories (`voices/<story>.mp3`, times in `voices/stories.json`), natural voices made on the device (`js/natural.js`, Kokoro 82M through kokoro-js from jsDelivr, a 92 MB download that starts only when asked for), and the cartoon voice (`js/voicebox.js`).
- The cartoon voice joins 264 recorded syllables for each of two speakers (`voices/bankF.mp3`, `bankM.mp3`, positions and pitch marks in `banks.json`) with its own spelling rules for English, Malay and Tamil or Hindi typed in English letters, and Indian scripts.
- All recordings in `voices/` were made with Kokoro (Apache 2.0). Music and sound effects are made in code (`js/sound.js`). Changing the words of a ready story means its recording no longer matches, so record that line again or let another voice speak it.
- `js/export.js`: Full HD MP4 through WebCodecs, using the muxer and the AAC encoder in `/talkies/vendor/`.
- Links: `#p=<story>` opens a ready story and `#s=<data>` carries a whole story inside the address (compressed, checked by `grow` in `js/studio.js`). Recordings and pictures cannot travel in a link.
- The current story and up to 14 films are kept in localStorage (`toons-now`, `toons-shelf`); takes, pictures and a voiceover in IndexedDB (`toons`). Nothing is sent to a server.
- After any change, raise `?v=` everywhere together, because the modules must all load the same copy of each other: for example from 2 to 3 with `sed -i 's/?v=2/?v=3/g' toons/js/*.js toons/index.html`.
- `?debug` exposes `window.__t`; `window.__ready` turns true when the page is open. Fonts: Coiny and Baloo Thambi 2 (SIL Open Font License).
