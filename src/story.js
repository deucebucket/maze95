// What is really going on. Spoilers, all of it.
//
// You fell asleep at your desk in Room 14. The screen saver came on at 2:14 AM.
// Ray, who works across the hall, is trying to wake you, and you keep getting away from him.
// Everything in the maze is that room, felt through sleep: the thing that follows you is Ray,
// the hands are his, shaking your shoulder, and blacking out is nearly waking up.
// The shapes are not a way out. Each one takes you further down.
// Ray messages you from across the hall, then comes over and says it out loud; asleep,
// you go on seeing it as messages. Every line has to frighten now and be harmless later:
// `was` is what it really meant, shown only once he has woken you.
export const SENDER = 'ROOM15'
export const MESSAGES = [
  [], // level 1 is only the screen saver
  [{ at: '2:14', text: 'you there?', was: 'Ray wanted to know if you were getting coffee.' }],
  [{ at: '2:15', text: 'still there?', was: 'The coffee was getting cold.' },
    { at: '2:16', text: 'i can see your light', was: 'He could. It was the only other one on.' },
    { at: '2:18', text: 'you stopped typing', was: 'He can hear your keyboard through the wall.' },
    { at: '2:19', text: 'i can hear you', was: 'You snore.' }],
  [{ at: '2:22', text: 'he is in the building', was: 'The boss forgot his umbrella.' },
    { at: '2:22', text: 'be quiet', was: 'You were still snoring.' },
    { at: '2:23', text: 'why are you not answering', was: 'You were asleep.' }],
  [{ at: '2:25', text: 'he asked me where you are', was: 'He wanted the Q3 report.' },
    { at: '2:26', text: 'i did not tell him', was: 'Ray said you had gone home.' },
    { at: '2:27', text: 'he can hear it too', was: 'The snoring. Really.' }],
  [{ at: '2:29', text: 'he is checking every room', was: 'Still looking for the umbrella.' },
    { at: '2:30', text: 'they are going to catch you', was: 'Sleeping. On the clock.' },
    { at: '2:31', text: 'last time they did not come back', was: 'Pete from accounts, asleep at his desk. They let him go.' }],
  [{ at: '2:33', text: 'he is coming', was: 'The boss. Down your hall.', then: 'dark' },
    { at: '2:33', text: 'do not turn around', was: 'Ray, to himself, about the boss.' },
    { at: '2:34', text: 'i am coming to get you', was: 'To wake you up before he got there.', then: 'dark' }],
  [{ at: '2:36', text: 'i am right behind you', was: 'Behind your chair. Said out loud, from here on.' },
    { at: '2:37', text: 'why do you keep moving away', was: 'He shook your shoulder. You pulled the jacket over your head.', then: 'dark' },
    { at: '2:38', text: 'your eyes are open', was: 'Only a little. It was horrible, he says.' }],
  [{ at: '2:41', text: 'there is so much blood', was: 'A nosebleed. You hit the space bar with your face.' },
    { at: '2:42', text: 'he is at the door', was: 'Asking if anybody had seen an umbrella.' },
    { at: '2:43', text: 'i am sorry about this. it will be cold', was: 'A cup of water. It did not work either.' }],
  [{ at: '2:49', text: 'stop running', was: 'Your feet were going, under the desk.' },
    { at: '2:50', text: 'hold still. let me', was: 'And you did.' },
    { at: '2:51', text: 'it does not end if you keep going', was: 'He was right about that.' }],
]

// Things you can use. does: calm = steadies you, ring = the shape answers,
// dark = the lights go, light = they come up.
export const THINGS = [
  [],
  [{ prop: 'phone', verb: 'Answer', text: 'A dial tone.', does: 'calm' }],
  [{ prop: 'clock', verb: 'Check the time', text: '2:14.', does: 'calm' }],
  [{ prop: 'phone', verb: 'Answer', text: '"You still up?" It is not a voice you know.', does: 'ring' }, { prop: 'clock', verb: 'Check the time', text: 'Still 2:14.', does: 'calm' }],
  [{ prop: 'monitor', verb: 'Read the screen', text: 'It is typing by itself:  still there?  still there?', does: 'ring' }, { prop: 'mug', verb: 'Drink', text: 'Cold. You made it hours ago.', does: 'calm' }],
  [{ prop: 'phone', verb: 'Answer', text: 'Breathing, in time with yours. Then only yours.', does: 'dark' }, { prop: 'lavalamp', verb: 'Turn it on', text: 'Better.', does: 'light' }],
  [{ prop: 'tv', verb: 'Turn it up', text: 'It shows you, from behind, watching a TV.', does: 'dark' }, { prop: 'lavalamp', verb: 'Turn it on', text: 'Do not look at what is outside the light.', does: 'light' }],
  [{ prop: 'phone', verb: 'Answer', text: '"Still nothing. I\'m trying." He is talking about you.', does: 'ring' }, { prop: 'mug', verb: 'Drink', text: 'It tastes of pennies.', does: 'calm' }],
  [{ prop: 'phone', verb: 'Answer', text: 'Somebody says your name. Not on the phone.', does: 'ring' }, { prop: 'lavalamp', verb: 'Turn it on', text: 'You wish you had not.', does: 'light' }],
  [{ prop: 'phone', verb: 'Answer', text: 'It is your voice. "Wake up."', does: 'ring' }, { prop: 'clock', verb: 'Check the time', text: '2:14. The second hand is trying.', does: 'calm' }],
]

// At the bottom you go under, and he drags you part of the way back up. This is what gets
// through, one further along each time.
export const VOICES = ['"...hey. Hey!"', '"Come on. Come ON."', '"No, no. Not that far down. Come back."', '"Quit fighting me."', '"I\'m not going anywhere. Again."']

export const ENDING = ['"Hey."', '"That\'s it. Hold still."', '"There you are."', '"You were a long way down. Open your eyes."']
