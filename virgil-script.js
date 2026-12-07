/* ============================================================
   virgil-script.js  -  the "score" for the Virgil experiment
   ------------------------------------------------------------
   One entry per canto. Everything a character SAYS is a line
   range [first, last] into your cantos.js text, so quotes can
   never drift from the poem.

   !! The line numbers below follow the standard Italian
   numbering (which an English tercet translation keeps).
   Check each range against the numbers in your reader, or run
   Virgil.check('c3') in the browser console. !!

   Who writes what
     - narration, intro, silence, note, label, lockedNote: YOUR words
       (shown in italics / grey, so readers can tell they are not Dante's)
     - everything inside { who, lines }: Dante's text, verbatim

   Room fields
     title, span      heading and the lines the room covers
     narration        one or two sentences of scene-setting
     onEnter          blocks shown automatically on arrival
     asks[]           things Dante can ask here
        id, dante|label   chip text: 'dante' = the poet's own line(s)
        match             keywords (see virgil.js: "mean*" = prefix)
        answer            blocks Virgil (or someone) speaks
        note              optional grey note shown before the answer
     moves[]          actions that carry Dante forward
        id, label, match, to (next room) or end:true
        needs            asks that must have been asked first
        lockedNote       what to say if the reader tries too early
        reply            blocks shown before moving
   ============================================================ */

const FORWARD = ["onward", "forward", "continue", "next", "proceed", "move", "walk*", "follow*", "go on", "go ahead", "lead on"];

const VIRGIL_SCRIPTS = {
  c3: {
    roman: "III",
    title: "Through Me the Way",
    start: "gate",

    intro: "You are Dante, and Virgil is beside you. Ask him what you see, or act, and he will answer only in the words of the canto. Where the canto gives him no words, he is silent.",
    silence: "The canto gives Virgil no words for this. Try asking about what is in front of you.",
    ending: "Here the canto ends.",
    // Optional: a real line Virgil could say when he has no answer. Uncomment if your
    // translation has "let us not speak of them, but look and pass" (about line 51).
    // deflect: { who: "Virgil", lines: [51, 51] },

    rooms: {
      /* ---------- 1. The gate ---------- */
      gate: {
        title: "The Gate",
        span: [1, 21],
        narration: "Virgil has brought you to the threshold of Hell. Above a dark gate, letters are written.",
        onEnter: [
          { who: "The Gate", lines: [1, 9] },
          { who: "Dante, narrating", lines: [10, 11] }
        ],
        asks: [
          {
            id: "meaning",
            dante: [12, 12],
            match: ["mean*", "sense", "words", "letters", "inscription", "written", "writing", "hard", "understand*", "riddle", "read*", "say*", "what does this", "what is written"],
            answer: [{ who: "Virgil", lines: [13, 18] }]
          }
        ],
        moves: [
          {
            id: "enter",
            label: "Follow Virgil through the gate",
            match: [...FORWARD, "enter*", "go in", "walk in", "through the gate", "take his hand", "hand"],
            needs: ["meaning"],
            lockedNote: "The letters are still a riddle to you. Ask Virgil what they mean.",
            reply: [{ who: "Dante, narrating", lines: [19, 21] }],
            to: "wail"
          }
        ]
      },

      /* ---------- 2. The sound of lamentation ---------- */
      wail: {
        title: "The Sound of Lamentation",
        span: [22, 51],
        narration: "Past the gate there is no star in the sky. The air is full of sound.",
        onEnter: [{ who: "Dante, narrating", lines: [22, 30] }],
        asks: [
          {
            id: "who-souls",
            dante: [31, 33],
            match: ["who", "folk", "people", "souls", "sound*", "noise", "hear*", "wail*", "cry", "cries", "sigh*", "this", "vanquished", "defeated"],
            answer: [{ who: "Virgil", lines: [34, 42] }]
          },
          {
            id: "why-lament",
            dante: [43, 44],
            match: ["why", "weigh*", "grievous", "pain", "suffer*", "sorrow*", "lament*", "loud*", "hope", "death", "envy", "envious", "what is so", "so heavy"],
            answer: [{ who: "Virgil", lines: [45, 51] }]
          }
        ],
        moves: [
          {
            id: "look-and-pass",
            label: "Look, and pass on",
            match: [...FORWARD, "pass", "look", "leave", "go"],
            needs: ["who-souls"],
            lockedNote: "You do not yet know who these souls are. Ask Virgil.",
            to: "banner"
          }
        ]
      },

      /* ---------- 3. The banner and the great refusal ---------- */
      banner: {
        title: "The Banner",
        span: [52, 69],
        narration: "Something comes whirling through the dark, and a long line of people follows it.",
        onEnter: [{ who: "Dante, narrating", lines: [52, 57] }],
        asks: [
          {
            id: "recognise",
            label: "Whom do I know among them?",
            note: "Virgil says nothing here. The poem answers in Dante's own voice.",
            match: ["who", "recogni*", "know", "face*", "shade*", "shadow*", "see", "refusal", "famous", "someone", "name"],
            answer: [{ who: "Dante, narrating", lines: [58, 63] }]
          },
          {
            id: "stings",
            label: "What are those stings, and what crawls at their feet?",
            note: "Virgil says nothing here. The poem answers in Dante's own voice.",
            match: ["wasp*", "hornet*", "sting*", "stung", "blood", "tears", "worm*", "naked", "pain", "punish*", "suffer*", "crawl*", "feet"],
            answer: [{ who: "Dante, narrating", lines: [64, 69] }]
          }
        ],
        moves: [
          {
            id: "look-beyond",
            label: "Look beyond them",
            match: [...FORWARD, "beyond", "river", "water", "shore", "bank", "further", "farther", "look", "go"],
            needs: ["recognise"],
            lockedNote: "You have not yet looked closely at the crowd. Whom do you recognise?",
            to: "acheron"
          }
        ]
      },

      /* ---------- 4. The river Acheron ---------- */
      acheron: {
        title: "The River Acheron",
        span: [70, 81],
        narration: "Ahead is a wide river, and a crowd waits along its bank in the dim light.",
        onEnter: [{ who: "Dante, narrating", lines: [70, 71] }],
        asks: [
          {
            id: "crowd",
            dante: [72, 75],
            match: ["who", "people", "souls", "river", "cross*", "eager", "ready", "custom", "law", "why", "hurry", "hurr*", "light", "dim", "wait*"],
            answer: [
              { who: "Virgil", lines: [76, 78] },
              { who: "Dante, narrating", lines: [79, 81] }
            ]
          }
        ],
        moves: [
          {
            id: "to-shore",
            label: "Go down to the shore in silence",
            match: [...FORWARD, "shore", "bank", "silence", "silent", "quiet", "go", "down"],
            needs: ["crowd"],
            lockedNote: "Virgil has not yet answered you. Ask who these people are.",
            to: "charon"
          }
        ]
      },

      /* ---------- 5. Charon ---------- */
      charon: {
        title: "Charon",
        span: [82, 108],
        narration: "A boat is crossing the water toward you.",
        onEnter: [{ who: "Dante, narrating", lines: [82, 87] }],
        asks: [
          {
            id: "charon",
            label: "Master, who is this old man, and what does he want with me?",
            note: "Charon speaks to you directly, and it is Virgil who answers him.",
            match: ["who", "old", "man", "boatman", "ferryman", "charon", "want*", "shout*", "say*", "speak*", "yell*", "living", "alive", "alone", "me", "back"],
            answer: [
              { who: "Charon", lines: [88, 93] },
              { who: "Virgil", lines: [94, 96] },
              { who: "Dante, narrating", lines: [97, 99] }
            ]
          }
        ],
        moves: [
          {
            id: "watch-the-boat",
            label: "Stay beside Virgil and watch the boat fill",
            match: [...FORWARD, "watch*", "stay*", "wait*", "boat", "board*", "cross*", "go"],
            needs: ["charon"],
            lockedNote: "Charon is still shouting at you. Ask Virgil what is happening.",
            reply: [{ who: "Dante, narrating", lines: [100, 108] }],
            to: "crossing"
          }
        ]
      },

      /* ---------- 6. The crossing ---------- */
      crossing: {
        title: "The Boat Fills",
        span: [109, 136],
        narration: "The souls are driven aboard. You are still on the shore.",
        onEnter: [{ who: "Dante, narrating", lines: [109, 120] }],
        asks: [
          {
            id: "promise",
            dante: [72, 75],
            note: "Virgil promised this answer when you reached the shore.",
            match: ["who", "why", "ready", "eager", "cross*", "law", "justice", "promise*", "tell", "explain*", "now", "shore", "river", "souls", "people", "hurry", "hurr*"],
            answer: [{ who: "Virgil", lines: [121, 129] }]
          }
        ],
        moves: [
          {
            id: "stay-on-shore",
            label: "Stay on the shore",
            match: [...FORWARD, "stay*", "wait*", "listen*", "ground", "earth", "tremble*", "dark", "go"],
            needs: ["promise"],
            lockedNote: "You still do not know why the souls are so eager. Ask Virgil.",
            reply: [{ who: "Dante, narrating", lines: [130, 136] }],
            end: true
          }
        ]
      }
    }
  }
};
