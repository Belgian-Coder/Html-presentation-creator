//@ Section 17: aiDraftsTalk (round 293), a whole new talk asked of the AI assistant ("Draft a five-slide talk about Beethoven", "Maak een presentatie van vijf dia's over Beethoven", "Rédige un exposé sur Beethoven"): never "This slide · Rewrite", it opens Slides from my notes with the request in it.
//@ where: editor-only
  /** Number words for the slides of a new talk, in English, Dutch and French. */
  const AI_TALK_NUMBERS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, twee: 2, drie: 3, vier: 4, vijf: 5, zes: 6, zeven: 7, acht: 8, negen: 9, tien: 10, elf: 11, twaalf: 12,
    deux: 2, trois: 3, quatre: 4, cinq: 5, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12 };
  /** { slides } when a request asks for a whole new talk (a verb such as draft, write, make, maak, schrijf, rédige, then "a five-slide talk", "a talk of 5 slides" or "a talk about …"), else null; slides is 0 when no number is named (pure: unit-tested in tests/ai-293.test.mjs). */
  function aiDraftsTalk(request) {
    const text = String(request || '').trim().replace(/[‐-–]/g, '-');
    const lead = '^\\W*(?:(?:please|can\\s+you|could\\s+you|kun\\s+je|kan\\s+je|kunt\\s+u|peux-tu|pouvez-vous)\\s+)?';
    const verb = '(?:draft|write|make|create|build|prepare|outline|plan|maak|schrijf|ontwerp|bereid|cr[ée]e|cr[ée]er|[ée]cris|[ée]crire|r[ée]dige|r[ée]diger|pr[ée]pare|pr[ée]parer|fais|faire)';
    const article = '(?:me\\s+|moi\\s+)?(?:a|an|een|une|un|my|mijn|ma|mon)\\s+(?:(?:new|nieuwe|nouvelle|nouveau|short|korte|courte|whole|complete|full|hele|volledige|compl[eè]te)\\s+)*';
    const count = '(\\d{1,2}|' + Object.keys(AI_TALK_NUMBERS).join('|') + ')', slides = count + '[\\s-]*(?:slides?|dia[\'’]?s?|diapositives?|diapos?)';
    const talk = '(?:talk|presentation|deck|slide\\s+deck|lecture|pitch|keynote|slideshow|presentatie|lezing|voordracht|pr[ée]sentation|expos[ée]|conf[ée]rence|diaporama)';
    const forms = [lead + verb + '\\s+' + article + slides + '\\s+' + talk + '(?![\\p{L}])',
      lead + verb + '\\s+' + article + talk + '\\s+(?:of|with|van|met|de|avec|en)\\s+' + slides + '(?![\\p{L}])',
      lead + verb + '\\s+' + article + talk + '\\s+(?:about|on|over|sur|for|voor|pour)\\s+(?!\\d+(?:[.,]\\d+)?\\s*(?:minutes?|mins?|minuten|seconds?|secondes?|seconden)(?![\\p{L}]))\\S'];   // (round 308: "make my talk about 5 minutes" is a length, not a topic)
    for (const form of forms) {
      const found = new RegExp(form, 'iu').exec(text);
      if (!found) continue;
      const said = found[1] ? found[1].toLowerCase() : '', number = /^\d+$/.test(said) ? Number(said) : AI_TALK_NUMBERS[said] || 0;
      return { slides: number > 0 && number <= 60 ? number : 0 };
    }
    return null;
  }
