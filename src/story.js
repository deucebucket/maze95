// What is really going on. Spoilers, all of it.
//
// You passed out at your desk in Room 14. The screen saver came on at 2:14 AM.
// The person you live with came looking for you. Everything in the maze is that night,
// seen from inside: the thing that follows you is them, the hands are theirs, the pulse
// in the walls is your own, the chime is a heart monitor, and the shape is a penlight.
// None of it is needed to get out. Reading all ten changes how it ends.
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

11:52  Home. When are you coming?
12:40  Home. No message.
 1:31  Home. No message.
 2:20  Home. Let it ring
       a very long time.` },
  { name: 'Answering machine', prop: 'tape', text: `"It's me. Your car is still here and
your light is on. I'm coming up.

[ stairs ]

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
The lamp is still on. On the monitor
there are brick walls.

You know that jacket.

You are wearing it.` },
  { name: 'Torn page', prop: 'memo', text: `I am not chasing you.

I know it hurts when I grab you.
It is supposed to hurt. The voice on
the phone said push hard, push fast,
and do not stop.

So I am not going to stop.` },
  { name: 'Call sheet', prop: 'timecard', text: `02:26  Caller found partner at desk.
       Not breathing. Bleeding from
       the head, struck the desk.
02:27  Caller starts compressions.
       Told to count out loud.
02:35  Caller asked to rest.
       Caller says no.
02:39  Crew at Room 14.` },
  { name: 'The last page', prop: 'note', text: `It was never a shape.
It is a light.
They are shining it in your eyes.

That is not a chime, either.
Listen to how steady it is now.

Somebody is holding your hand.

Squeeze.` },
]

// Things you can use. does: calm = steadies you, ring = the shape answers,
// dark = the lights go, light = they come up.
export const THINGS = [
  [],
  [{ prop: 'phone', verb: 'Answer', text: 'A dial tone.', does: 'calm' }],
  [{ prop: 'clock', verb: 'Check the time', text: '2:14.', does: 'calm' }],
  [{ prop: 'phone', verb: 'Answer', text: '"When are you coming home?"', does: 'ring' }, { prop: 'clock', verb: 'Check the time', text: 'Still 2:14.', does: 'calm' }],
  [{ prop: 'monitor', verb: 'Read the screen', text: 'It is typing by itself:  still there?  still there?', does: 'ring' }, { prop: 'mug', verb: 'Drink', text: 'Cold. You made it hours ago.', does: 'calm' }],
  [{ prop: 'phone', verb: 'Answer', text: 'Breathing, in time with yours. Then only yours.', does: 'dark' }, { prop: 'lavalamp', verb: 'Turn it on', text: 'Better.', does: 'light' }],
  [{ prop: 'tv', verb: 'Turn it up', text: 'It shows you, from behind, watching a TV.', does: 'dark' }, { prop: 'lavalamp', verb: 'Turn it on', text: 'Do not look at what is outside the light.', does: 'light' }],
  [{ prop: 'phone', verb: 'Answer', text: '"...eleven, twelve, thirteen, fourteen..."', does: 'ring' }, { prop: 'mug', verb: 'Drink', text: 'It tastes of pennies.', does: 'calm' }],
  [{ prop: 'phone', verb: 'Answer', text: '"Stay on the line. Are they breathing?"', does: 'ring' }, { prop: 'lavalamp', verb: 'Turn it on', text: 'You wish you had not.', does: 'light' }],
  [{ prop: 'phone', verb: 'Answer', text: 'It is your voice. "Wake up."', does: 'ring' }, { prop: 'clock', verb: 'Check the time', text: '2:14. The second hand is trying.', does: 'calm' }],
]

// Heard as you black out, one further along each time.
export const VOICES = ['"...hey. Hey! Look at me."', '"Come on. Come ON."', '"...twenty-eight, twenty-nine, thirty..."', '"Don\'t you dare."', '"I felt something. Again. Go again."']

export const ENDING = ['"Clear."', '"...again."', '"I\'ve got a pulse."', '"Open your eyes. That\'s it. Follow the light."']
