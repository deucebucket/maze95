// What is really going on. Spoilers, all of it.
//
// You fell asleep at your desk in Room 14. The screen saver came on at 2:14 AM.
// Ray, who works across the hall, is trying to wake you, and you keep getting away from him.
// Everything in the maze is that room, felt through sleep: the thing that follows you is Ray,
// the hands are his, shaking your shoulder, and blacking out is nearly waking up.
// The shapes are not a way out. Each one takes you further down.
// None of it is needed to finish. Reading all ten lets him reach you.
export const FILES = [
  { name: 'Sticky note', prop: 'note', text: `Q3 report. Due 9 AM.

You can finish it tonight.
You always do.

            - M.` },
  { name: 'Memo', prop: 'memo', text: `TO:  All staff
RE:  Screen savers

A screen saver starts when nobody has
touched the machine for a while.

It does not mean the machine is busy.
It means nobody is there.` },
  { name: 'Time card', prop: 'timecard', text: `ROOM 14

        IN         OUT
MON     8:02 AM    11:40 PM
TUE     7:55 AM     1:20 AM
WED     7:50 AM     2:05 AM
THU     7:41 AM    __:__` },
  { name: 'Phone slip', prop: 'slip', text: `WHILE YOU WERE OUT

11:52  Ray, across the hall. Coffee?
12:40  Ray. You all right in there?
 1:31  Ray. Go home.
 2:20  Ray. Let it ring
       a very long time.` },
  { name: 'Answering machine', prop: 'tape', text: `"It's Ray, across the hall. Your light
is on and you're not picking up.
I'm coming over.

[ footsteps ]

I can see your screen from the door.
It's just bricks. It's just bricks,
going round and round.

...Hey.

Hey."` },
  { name: 'Event log', prop: 'disk', text: `ROOM14  C:\\>TYPE EVENTS.LOG

02:00:07  last key pressed
02:14:07  nobody here
02:14:08  starting MAZE95.SCR
02:14:09  somebody here
02:14:10  somebody here
02:14:11  somebody here` },
  { name: 'Photograph', prop: 'photo', text: `A desk, seen from behind.

Somebody is asleep on the keyboard.
On the monitor there are brick walls.

You know that jacket.
You are wearing it.

A man is standing behind the chair.
He is reaching for your shoulder.` },
  { name: 'Torn page', prop: 'memo', text: `I am not chasing you.

I have been shaking your shoulder for
ten minutes. You keep pulling away.

Every time I nearly have you,
you go somewhere further down.` },
  { name: 'Incident form', prop: 'timecard', text: `02:24  Found co-worker asleep at desk.
02:26  Will not wake up. Nose bleeding,
       hit the keyboard going down.
       It is all over the desk.
02:31  Shook shoulder. Shouted.
02:35  Eyes moving very fast.
02:39  Smiled at something.
       I did not like that.
                             - Ray` },
  { name: 'The last page', prop: 'note', text: `They are not the way out.
They never were.

Every shape you touch takes you
further down. You have touched nine.

The sound you follow is the machine.
The sound you run from is me.

Stop running.

                             - Ray` },
]

// Things you can use. does: calm = steadies you, ring = the shape answers,
// dark = the lights go, light = they come up.
export const THINGS = [
  [],
  [{ prop: 'phone', verb: 'Answer', text: 'A dial tone.', does: 'calm' }],
  [{ prop: 'clock', verb: 'Check the time', text: '2:14.', does: 'calm' }],
  [{ prop: 'phone', verb: 'Answer', text: '"It\'s Ray. You still up?"', does: 'ring' }, { prop: 'clock', verb: 'Check the time', text: 'Still 2:14.', does: 'calm' }],
  [{ prop: 'monitor', verb: 'Read the screen', text: 'It is typing by itself:  still there?  still there?', does: 'ring' }, { prop: 'mug', verb: 'Drink', text: 'Cold. You made it hours ago.', does: 'calm' }],
  [{ prop: 'phone', verb: 'Answer', text: 'Breathing, in time with yours. Then only yours.', does: 'dark' }, { prop: 'lavalamp', verb: 'Turn it on', text: 'Better.', does: 'light' }],
  [{ prop: 'tv', verb: 'Turn it up', text: 'It shows you, from behind, watching a TV.', does: 'dark' }, { prop: 'lavalamp', verb: 'Turn it on', text: 'Do not look at what is outside the light.', does: 'light' }],
  [{ prop: 'phone', verb: 'Answer', text: '"Still asleep. I\'m trying." He is talking about you.', does: 'ring' }, { prop: 'mug', verb: 'Drink', text: 'It tastes of pennies.', does: 'calm' }],
  [{ prop: 'phone', verb: 'Answer', text: 'Somebody says your name. Not on the phone.', does: 'ring' }, { prop: 'lavalamp', verb: 'Turn it on', text: 'You wish you had not.', does: 'light' }],
  [{ prop: 'phone', verb: 'Answer', text: 'It is your voice. "Wake up."', does: 'ring' }, { prop: 'clock', verb: 'Check the time', text: '2:14. The second hand is trying.', does: 'calm' }],
]

// Blacking out is nearly waking up. This is what gets through, one further along each time.
export const VOICES = ['"...hey. Hey! Wake up."', '"Come on. Come ON."', '"You were nearly back. I saw your eyes."', '"Quit fighting me."', '"I\'m not going anywhere. Again."']

export const ENDING = ['"Hey."', '"That\'s it. Hold still."', '"There you are."', '"You were a long way down. Open your eyes."']
