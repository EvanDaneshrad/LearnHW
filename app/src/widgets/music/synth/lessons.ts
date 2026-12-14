export interface Lesson {
  title: string
  short: string
  listen: string
  experiment: string
  paragraphs: string[]
  mistake: string
  recipe: string
}
export const LESSONS: Record<string, Lesson> = {
  sub: {
    title: 'Sub oscillator: add a low foundation',
    short: 'A sub oscillator adds one clean, fixed-shape layer per played note, usually an octave lower.',
    listen: 'Compare a sine sub with a bright main oscillator. The sub adds low-end weight underneath it.',
    experiment: 'In advanced mode, enable the Sub at −1 octave and 30% level. Try Direct Out with a high-pass filter on the main oscillators.',
    paragraphs: [
      'The Sub follows each played key, with an octave offset from −4 to +2. It uses a single voice per note, with no unison or detune section. Chords still produce one sub voice for each held note.',
      'Choose from six fixed shapes: sine, rounded sine, triangle, saw, square, and a 25% pulse. Rounded sine adds a small third harmonic, while pulse has an asymmetric shape. These shapes are not editable wavetables.',
      'Send the Sub into Filter 1 or Filter 2, or enable Direct Out to skip both filters. Direct Out keeps the volume envelope, master volume, and output protection. The Sub is off in starting sounds and older presets until you enable it.',
    ],
    mistake: 'Direct Out does not mean a note keeps playing after release. The Sub shares the volume envelope.',
    recipe: 'A grounded lead: saw on oscillator 1, sine Sub at −1 octave and 30%, with Direct Out enabled.',
  },
  oscillators: {
    title: 'Oscillators: where sound begins',
    short:
      'An oscillator repeats a wave very quickly. That repeating motion is the source of a synth’s sound. Combining oscillators adds layers to the same played note.',
    listen: 'A second layer can make the sound richer, especially when it uses a different shape or pitch.',
    experiment:
      'Enable oscillator 2, choose triangle, and set its pitch to +12 semitones. Play a note, then turn oscillator 2 off to compare.',
    paragraphs: [
      'Think of each oscillator as a tiny sound-making machine. Use the OSC tabs to switch between their controls; advanced mode also includes a Sub tab. Pressing a key tells all enabled oscillators which note to follow, including layers in other tabs. Their shapes, levels, and tuning determine what you hear together.',
      'Level controls the loudness of one layer. Start with one oscillator, choose a shape, then add a quieter second layer. All three oscillators can play at once, but using all of them is not necessary for an interesting sound.',
      'In advanced mode, each oscillator can enter Filter 1, enter Filter 2, or bypass the filters. Routing changes the path the sound follows; it does not create another oscillator.',
    ],
    mistake:
      'Three oscillators do not mean three different notes. They are layers inside each note. Chords come from pressing multiple keys.',
    recipe:
      'A layered lead: oscillator 1 sawtooth at 55%, oscillator 2 triangle at 30% and +12 semitones, then a short attack and release.',
  },
  waveforms: {
    title: 'Waveforms: choose a starting character',
    short:
      'The shape of a repeating wave changes its tone. Sine is pure, triangle is soft, sawtooth is bright and buzzy, and square is hollow and bold. The Strudel menu adds eight instrument-inspired shapes: Electric piano, Electric bass, Plucked string, Organ, Flute, Cello, Voice, and FM bell. Each repeats a single cycle from Adventure Kid Waveforms, a collection also used by Strudel. Your filter and envelope turn that starting tone into a complete sound.',
    listen:
      'Keep the note the same. Notice how brightness changes even though the musical pitch stays the same.',
    experiment:
      'Load Pure Tone and hold a note. Compare the four shape buttons, then choose Flute and Cello from the Strudel menu. Listen for the extra buzz in the cello.',
    paragraphs: [
      'The waveform sketch shows one repeating pattern. Sine has a smooth curve and only one frequency component. More angular waves contain additional frequencies called harmonics, which give a sound its character.',
      'Triangle contains odd harmonics that become quiet quickly, making it softer than square. Square also has odd harmonics, but they remain stronger. Sawtooth contains both odd and even harmonics and gives filters a lot of brightness to shape.',
      'The Strudel menu offers eight imported wavetables from Adventure Kid Waveforms, a collection also used by Strudel. A wavetable stores one repeating cycle with its own mix of harmonics. Playing a higher note repeats that shape faster. These are starting tones inspired by instruments, rather than recordings of complete notes with their natural attack and decay.',
      'Electric piano and Electric bass offer keyboard- and bass-inspired starting tones. Try Electric piano with a quick attack and a falling volume envelope, or Electric bass an octave lower with a low-pass filter. Plucked string also pairs well with a quick attack, short decay, and low sustain: the envelope creates the plucking motion, while the wavetable supplies the tone.',
      'Organ, Flute, and Cello are useful for comparing sustained tones. Hold the same note and switch between them to hear how their different harmonic balances change its character. Try high sustain for Organ, a gentle attack for Flute, and a slower attack for Cello. Voice offers a vocal-inspired tone; listen for a vowel-like color rather than spoken words or lyrics.',
      'FM bell is a bell-inspired repeating shape. Selecting it does not turn on a separate FM synthesis effect or make the sound fade automatically. Try a quick attack, low sustain, and some release to give it a bell-like ring. Like every imported shape, its final sound depends on your filter, envelope, and tuning settings.',
      'Choose one Strudel wavetable per oscillator, or press a basic shape button to switch back. The imported shape replaces that oscillator’s current waveform; enable another oscillator if you want to layer two different shapes. The sketch shows the source before filtering, while the output shows all the layers together after processing.',
    ],
    mistake:
      'A wave shape is not a complete instrument. The filter, envelope, tuning, and movement all contribute to the final sound.',
    recipe:
      'A gentle flute-like tone: triangle, one unison voice, a little attack, high sustain, and a short release.',
  },
  pitch: {
    title: 'Pitch: move a layer higher or lower',
    short:
      'Pitch describes how high or low a sound is. Semitones move by piano keys; cents make tiny tuning changes. Twelve semitones make one octave, and 100 cents make one semitone.',
    listen:
      'An octave changes register while keeping a similar musical identity. Small tuning differences produce beating between layers.',
    experiment:
      'Enable oscillator 2 at a quieter level. Compare +12 semitones, +7 semitones, and then 0 semitones with +8 cents.',
    paragraphs: [
      'A higher note repeats its wave faster. The keyboard selects the starting note; each oscillator’s semitone control shifts that note up or down.',
      'At +12 semitones the oscillator plays one octave higher, repeating twice as fast. At −12 it plays an octave lower. Fine tuning is measured in cents and is useful for gently separating layers that would otherwise match.',
      'The octave buttons move the keyboard’s playing range. They do not change the saved tuning of the oscillators. Note names help you return to a particular register.',
    ],
    mistake: 'Fine tuning by 12 cents is much smaller than transposing by 12 semitones.',
    recipe:
      'A rounded bass: square wave at −12 semitones, low-pass cutoff around 650 Hz, fast attack, and a short release.',
  },
  unison: {
    title: 'Unison and detuning: make one note feel wider',
    short:
      'Unison plays several copies of an oscillator for each note. Detuning spreads their pitches slightly apart, making a thicker, gently moving sound.',
    listen:
      'With detune at zero, copies overlap closely. With a little spread, the tone starts to shimmer or beat.',
    experiment: 'Choose sawtooth, set unison to 3 copies, and slowly increase detune from 0 to 15 cents.',
    paragraphs: [
      'One keyboard note can contain several unison copies of each enabled oscillator. The copy count is separate from how many keyboard notes you can play at once.',
      'The detune amount spreads copies evenly above and below the original tuning. At three copies, one remains centered and the other two sit on either side. With one copy, detune spread has no effect; use fine tuning to shift that single copy.',
      'Detune ranges from −50 to +50 cents. Negative values reverse the order of the spread; because the copies are symmetric, equal positive and negative amounts produce the same overall tuning. Use fine tuning to lower or raise the whole oscillator.',
      'This instrument balances the copies’ levels to keep increasing the count from simply making the sound much louder. Its unison creates thickness through pitch differences rather than adding a separate stereo-width effect.',
    ],
    mistake: 'Unison does not play a chord. The copies stay close to the same intended pitch.',
    recipe:
      'A soft pad: sawtooth, 3 copies, 9 cents detune, cutoff near 1,800 Hz, 1.2-second attack, and 1.8-second release.',
  },
  filters: {
    title: 'Filters: shape the brightness',
    short:
      'A filter changes which frequencies pass through. A low-pass filter keeps lower frequencies and reduces higher ones. Cutoff sets the boundary; resonance emphasizes frequencies near it.',
    listen:
      'Lowering a low-pass cutoff makes a bright wave duller. Resonance adds an emphasis around the cutoff.',
    experiment:
      'Choose sawtooth, hold a note, and sweep cutoff from 12,000 Hz down to 400 Hz. Then repeat with resonance at 3.',
    paragraphs: [
      'Use a harmonically rich shape such as sawtooth or square to hear a filter clearly. A sine already has very little brightness to remove.',
      'Advanced mode adds high-pass, which reduces lower frequencies, and band-pass, which emphasizes a region around the cutoff. Resonance makes that region more pronounced, so small adjustments can make a big difference.',
      'Two filters can work in series or parallel. In series, sound entering Filter 1 passes through Filter 2 afterward. Sound sent directly to Filter 2 skips Filter 1. In parallel, their outputs mix. Bypass skips both. A disabled filter passes its input onward without processing it.',
    ],
    mistake:
      'Cutoff is measured in Hz, not note volume. Filtering can make a sound quieter because some of its energy is being removed.',
    recipe:
      'A warm lead: sawtooth, low-pass at 2,000 Hz, resonance around 1.5, fast attack, and a little release.',
  },
  envelopes: {
    title: 'Envelopes: give each note a shape',
    short:
      'An envelope is a change triggered by a note. The volume envelope makes sound rise, settle, hold, and fade. A new envelope begins for each note you play.',
    listen: 'A fast rise feels plucked or struck. A slow rise feels bowed or swelling.',
    experiment:
      'Play short notes with a fast attack. Turn attack up to 1 second, then hold a note long enough to hear the swell.',
    paragraphs: [
      'The volume envelope controls loudness over a note’s lifetime. It starts when you press a key and begins its release when you let go, even if the attack or decay has not finished.',
      'The graph and knobs describe the same shape. Drag its handles to adjust the timing and sustained level. Envelope edits apply to the next note, so release and replay a note after changing its shape.',
      'Advanced mode provides ENV 2 as a separate modulation source. Drag it to a supported control, or select the source then a destination’s connection area, to shape brightness, tuning, or a layer’s level. The main volume envelope stays connected so releasing keys can still end notes.',
    ],
    mistake: 'An envelope is triggered by each note; an LFO repeats continuously while the note is sounding.',
    recipe:
      'A swelling string-like tone: sawtooth, attack 0.8 seconds, decay 0.5 seconds, sustain 75%, release 1 second.',
  },
  adsr: {
    title: 'ADSR: attack, decay, sustain, release',
    short:
      'Attack is the time to rise to full level. Decay is the time to settle to sustain. Sustain is the level while holding the key. Release is the time to fade after letting go.',
    listen: 'Compare a pluck with almost no sustain to a pad that stays loud as long as a key is held.',
    experiment:
      'Set sustain to 0% and decay to 0.5 seconds. Hold a key: the sound fades even while you are still pressing it.',
    paragraphs: [
      'Attack starts from silence and rises to the peak. Decay follows that peak and moves to the sustain level. Sustain lasts as long as the key stays held after those stages finish.',
      'Release begins at the current level when you let go. A short tap during a long attack releases from a quiet level, rather than jumping up to the peak first.',
      'Attack, decay, and release are durations in seconds. Sustain is a percentage. The graph’s flat sustain segment is illustrative: its actual duration depends on how long you hold the key.',
    ],
    mistake: 'Sustain is not a duration. Release does not start until you release the key.',
    recipe:
      'A pluck: attack 0.005 seconds, decay 0.7 seconds, sustain 0%, and release 0.2 seconds. A pad uses a slower attack, higher sustain, and longer release.',
  },
  lfo: {
    title: 'LFOs: repeat a movement',
    short:
      'A low-frequency oscillator moves another control repeatedly. Rate is its speed; amount is how far it moves. Pitch movement makes vibrato, filter movement makes a sweep, and volume movement makes tremolo.',
    listen: 'Slow movement sounds like a gradual sweep. Faster movement can make a wobble or shimmer.',
    experiment:
      'Choose sawtooth, set cutoff near 1,000 Hz, and send the LFO to filter cutoff at 25%. Try a rate of 2 Hz.',
    paragraphs: [
      'An LFO is a control signal rather than the main sound source. At 2 Hz it repeats twice per second. Its wave shape determines whether the movement is smooth, angular, rising, or switching.',
      'Beginner mode chooses one destination and a movement amount. Advanced mode lets one LFO affect multiple supported controls, each with its own signed amount. A negative amount reverses the direction of that connection.',
      'Here the LFO restarts for each new note. Holding several notes can produce overlapping movements because the notes began at different times. Pitch depth at 100% spans one octave in each direction; start near 1–3% for gentle vibrato.',
    ],
    mistake: 'An LFO does not change anything until it has a destination and a nonzero amount.',
    recipe:
      'A wobble bass: sawtooth at −12 semitones, low-pass around 650 Hz, resonance 3, and a 2 Hz LFO sent to cutoff at 35%.',
  },
  routing: {
    title: 'Modulation routing: connect movement to a control',
    short:
      'A modulation connection links a source, such as an LFO or envelope, to a destination knob. Its amount controls how strongly the source changes that setting.',
    listen:
      'The knob’s number is the starting setting. Modulation moves the sound around that setting without rewriting the number.',
    experiment:
      'In advanced mode, drag LFO onto Filter 1 cutoff. View the active connection in Modulation connections, then right-click the assigned control to remove it.',
    paragraphs: [
      'You can drag a source onto a destination’s connection area, or select a source then a destination’s connection area. Modulation connections displays the active connections and their amounts. Right-click an assigned control to remove a connection. Adding the same pair again preserves its existing amount rather than duplicating it.',
      'The LFO moves above and below the starting value. ENV 2 moves from zero toward its peak and sustain, then returns to zero. Negative amounts reverse the movement. Each destination lists the scale of a 100% connection.',
      'Multiple connections add together. Pitch uses cents, filter cutoff moves in octaves, and level and resonance use their own ranges. Large level movements can reverse a signal’s polarity when they cross zero; start with a small amount. Returning to beginner mode preserves advanced connections until you explicitly reset them.',
    ],
    mistake:
      'A connection to a disabled oscillator or filter is stored, but you will hear its effect only when that module is enabled and in the sound path.',
    recipe:
      'An opening tone: connect ENV 2 to Filter 1 cutoff, use a low starting cutoff, set ENV 2 attack to 0.8 seconds, and add a positive connection amount.',
  },
  keyboard: {
    title: 'Playing notes and chords',
    short:
      'Press or touch piano keys, or use the printed computer-keyboard shortcuts. Several keys together make a chord. Octave buttons move the range up or down.',
    listen: 'The same preset can feel very different in a low bass register and a high melody register.',
    experiment:
      'Hold C, E, and G together for a major chord. Release them and listen to the envelope’s fade.',
    paragraphs: [
      'The keyboard displays two octaves from C through B. Computer shortcuts cover the first octave and continue through F♯ in the second octave; mouse or touch can reach every displayed key.',
      'Up to eight notes, including their release tails, can sound together. If that limit is reached, the oldest note is replaced. Unison copies live inside those notes and do not count as extra keyboard keys.',
      'Typing inside a numeric field or sound name does not play notes. Leaving the window or pressing Stop sound ends playback. Tab to a piano key and hold Space or Enter to play it with accessible keyboard controls.',
    ],
    mistake: 'Changing the keyboard octave is different from changing the tuning of a saved oscillator.',
    recipe:
      'Try the Soft Pad preset with a C–E–G chord. Then try the Bass preset with single notes one octave lower.',
  },
  presets: {
    title: 'Presets: keep and compare your instruments',
    short:
      'A preset stores the synth’s settings. Start with an example, change it, and save your own named version in this browser.',
    listen: 'Compare presets using the same notes so you can focus on the difference in sound design.',
    experiment:
      'Load Pluck, increase its release, give it a new name, and save it. Switch to another preset, then load your sound from My saved sounds.',
    paragraphs: [
      'Try a C–E–G chord on Warm Keys or play a short repeating melody on Glass Pluck. For a low groove, play single notes on Velvet Bass. Hold a chord on String Cloud to hear the filter slowly open and close. Pure Tone isolates a single classic wave for comparison.',
      'Saved sounds stay in this browser and include your settings and advanced routing. Load them from My saved sounds to play or edit them again.',
      'The current working patch is remembered separately from named saves. Guides use a temporary patch and let you either keep that result or restore the sound you were working on.',
    ],
    mistake:
      'Saved sounds are specific to this browser. Clearing browser data removes them, and they do not transfer to another device.',
    recipe:
      'Make three versions of one sound: a short pluck, a sustained lead, and a slow pad. Change only ADSR first to hear how much the envelope contributes.',
  },
}
export const GUIDE = [
  {
    topic: 'keyboard',
    title: 'Make your first note',
    text: 'Hold a piano key or the A key on your computer. Release it and listen to the fade. Try A, D, and G together.',
    preset: 0,
  },
  {
    topic: 'waveforms',
    title: 'Choose a character',
    text: 'Compare sine, triangle, sawtooth, and square on oscillator 1. Keep playing the same note so you hear the shape change.',
  },
  {
    topic: 'oscillators',
    title: 'Add another layer',
    text: 'Enable oscillator 2. Choose triangle and set its level to 30%. Toggle it off and on to compare.',
  },
  {
    topic: 'pitch',
    title: 'Explore pitch and thickness',
    text: 'Set oscillator 2 pitch to +12 semitones. Then give oscillator 1 three unison copies and a little detune. These are two different ways to add richness.',
  },
  {
    topic: 'filters',
    title: 'Sculpt the brightness',
    text: 'Use sawtooth on oscillator 1, then lower Filter 1 cutoff from 12,000 to 1,000 Hz. Add a little resonance.',
  },
  {
    topic: 'adsr',
    title: 'Turn a pluck into a pad',
    text: 'Try low sustain and a short decay for a pluck. Then increase attack, sustain, and release for a swelling pad. Replay notes after each envelope edit.',
  },
  {
    topic: 'lfo',
    title: 'Give it movement',
    text: 'Choose Filter 1 cutoff as the LFO destination. Set amount near 25% and rate to 2 Hz. Hold a note to hear the repeating sweep.',
  },
  {
    topic: 'presets',
    title: 'Make it yours',
    text: 'Give your sound a name. Choose Keep lesson sound below, then Save sound in the toolbar. Find it again in My saved sounds.',
  },
]
export const ADVANCED_GUIDE = [
  {
    topic: 'routing',
    title: 'Connect a source',
    text: 'Drag LFO onto the connection area beneath Filter 1 cutoff, or select LFO then the destination’s connection area. Play a note and view the active connection in Modulation connections.',
  },
  {
    topic: 'envelopes',
    title: 'Shape another parameter',
    text: 'Connect ENV 2 to Filter 1 cutoff. Raise ENV 2 attack to 0.8 seconds and play a new note. Compare a positive and a negative connection amount.',
  },
  {
    topic: 'filters',
    title: 'Choose a sound path',
    text: 'Enable Filter 2 and choose high-pass. Compare parallel and series routing. In series, oscillator 1 enters Filter 1 and then passes through Filter 2.',
  },
]
