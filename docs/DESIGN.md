# Design notes (spoilers)

## Borrowed from the best

| From | What it does well | Here |
|---|---|---|
| [P.T.](https://killscreen.com/pt-turns-corner-horror) | You learn a dull hallway by heart, so any change is frightening. It never explains itself. | Levels 1 to 3 are nearly the real screen saver |
| [Amnesia, SOMA](https://www.gamesradar.com/creators-amnesia-want-fix-what-resident-evil-and-silent-hill-broke) | Reliving the same scene kills tension, and [predictable danger turns to frustration](https://dreadcentral.com/editorials/486106/dont-fear-the-reaper-how-horror-games-can-get-smarter-about-player-death) | Blacking out costs one level, never the same maze twice, and each one tells you more |
| [The Exit 8](https://automaton-media.com/en/news/20231201-23610/) | One idea anyone can explain, in a short game | Find the shape |
| [Anatomy](https://bloody-disgusting.com/video-games/3936847/anatomy-game-still-has-teeth/) | Plain words that turn frightening. The place itself is the monster. | Messages that arrive by themselves |
| [POOLS](https://www.techradar.com/gaming/pools-is-a-backrooms-style-walking-simulator-with-no-jump-scares-and-no-threats-but-i-was-still-terrified-playing-it) | Your imagination does the work | Look-alikes, footsteps, failing lights |

## The curve

| Level | Feeling | New |
|---|---|---|
| 1 to 3 | Nostalgia | Almost nothing |
| 4 | Something is off | The lights dip. Someone at the end of the hall. |
| 5, 6 | Unease | You can black out. Hands. A hole in the floor. |
| 7 | Fear | The lights go and something is there when they return. One look-alike is not. |
| 8 | Paranoia | It moves when you are not looking |
| 9 | Panic | Ankle deep, and hunted |
| 10 | Collapse | All of them |

## Urgency without anger

- One meter, Depth, from level 5. It is the only number, and it is the truth: depth sets how hard the picture swirls, and at 100% you black out. Time sinks you slowly; fakes, hands, look-alikes, staring at what follows you and holes sink you at once; drinks, lamps and climbing out bring you up. So avoiding things is what keeps the maze readable.
- Your pulse, narrowing sight and draining colour say the same thing without the number.
- The closer you are to blacking out, the louder the real shape calls.
- Each blackout puts the next exit nearer and gives you longer.
- Everything that hurts can be seen first and avoided. Hands only grab someone hugging the wall. Holes are never on the shortest route.
- Messages never stop you or ask for a key press.
- Nothing is a spring trap. Hands, lights, drips, messages and whatever follows you run on their own dice, rolled per play, and do not wait for you to step on a spot. A hand that goes back in comes out of a different wall. Turning round never repeats a scare.
- Level 1 is the screen saver and nothing else: no marks, no messages. Level 2 adds ordinary objects. The first thing wrong is on level 3.

## The mystery

You fell asleep at work. A co-worker is trying to wake you, and you keep running from him, deeper into sleep. The shape you are told to find takes you further down; the thing you are taught to fear is the way out. He messages you as you go. Every line has to frighten in the moment and be harmless in context ("he is coming": the boss). To end it properly, do what he asks on the last level: stop, and hold still. Nothing here is needed to finish. See the top of `src/story.js`.

## Rules for objects

Everything belongs to a 1995 PC or the office around it. A bold outline first, then one drawn detail that says what it is.
