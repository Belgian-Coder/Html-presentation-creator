//@ Section 17: aiDraftsTalk (round 293), a whole new talk asked of the AI assistant ("Draft a five-slide talk about Beethoven", "Maak een presentatie van vijf dia's over Beethoven", "Rédige un exposé sur Beethoven", "Create my talk about coffee"): never "This slide · Rewrite", it opens Slides from my notes with the request in it.
//@ where: editor-only
  /** Number words for the slides of a new talk, in English, Dutch and French. */
  const AI_TALK_NUMBERS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, twee: 2, drie: 3, vier: 4, vijf: 5, zes: 6, zeven: 7, acht: 8, negen: 9, tien: 10, elf: 11, twaalf: 12,
    deux: 2, trois: 3, quatre: 4, cinq: 5, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12 };
  /** Words that ask to change the talk there is ("shorter", "more formal", "korter", "plus court"): "my talk" with one of them is never a new talk. */
  const AI_TALK_CHANGE = /(?<![\p{L}])(?:shorter|longer|more|less|formal|informal|simpler|clearer|instead|not|korter|langer|meer|minder|formeel|formeler|eenvoudiger|duidelijker|niet|plus|moins|formelle?|pas)(?![\p{L}])/iu;
  /** { slides } when a request asks for a whole new talk (a verb such as draft, write, make, maak, schrijf, rédige, then "a five-slide talk", "a talk of 5 slides" or "a talk about …"), else null; slides is 0 when no number is named (pure: unit-tested in tests/ai-293.test.mjs). */
  function aiDraftsTalk(request) {
    const text = String(request || '').trim().replace(/[‐-–]/g, '-');
    const lead = '^\\W*(?:(?:please|can\\s+you|could\\s+you|kun\\s+je|kan\\s+je|kunt\\s+u|peux-tu|pouvez-vous)\\s+)?';
    const verb = '(?:draft|write|make|create|build|prepare|outline|plan|maak|schrijf|ontwerp|bereid|cr[ée]e|cr[ée]er|[ée]cris|[ée]crire|r[ée]dige|r[ée]diger|pr[ée]pare|pr[ée]parer|fais|faire)';
    const adjectives = '(?:(?:new|nieuwe|nouvelle|nouveau|short|korte|courte|whole|complete|full|hele|volledige|compl[eè]te)\\s+)*';
    const article = '(?:me\\s+|moi\\s+)?(?:a|an|een|une|un)\\s+' + adjectives;
    const length = '(?!\\d+(?:[.,]\\d+)?\\s*(?:minutes?|mins?|minuten|seconds?|secondes?|seconden)(?![\\p{L}]))';   // (round 308: "make a talk about 5 minutes" is a length, not a topic)
    const own = lead + '(?:(?:draft|write|create|schrijf|ontwerp|cr[ée]e|cr[ée]er|[ée]cris|[ée]crire|r[ée]dige|r[ée]diger)\\s+(?:my|mijn|ma|mon)\\s+|(?:make|build|maak|fais)\\s+(?:my|mijn|ma|mon)\\s+(?:new|nieuwe|nouvelle|nouveau)\\s+)' + adjectives;
    const count = '(\\d{1,2}|' + Object.keys(AI_TALK_NUMBERS).join('|') + ')', slides = count + '[\\s-]*(?:slides?|dia[\'’]?s?|diapositives?|diapos?)';
    const talk = '(?:talk|presentation|deck|slide\\s+deck|lecture|pitch|keynote|slideshow|presentatie|lezing|voordracht|pr[ée]sentation|expos[ée]|conf[ée]rence|diaporama)';
    const forms = [lead + verb + '\\s+' + article + slides + '\\s+' + talk + '(?![\\p{L}])',
      lead + verb + '\\s+' + article + talk + '\\s+(?:of|with|van|met|de|avec|en)\\s+' + slides + '(?![\\p{L}])',
      lead + verb + '\\s+' + article + talk + '\\s+(?:about|on|over|sur|for|voor|pour)\\s+' + length + '\\S'];
    if (new RegExp(own + talk + '\\s+(?:about|over|sur)\\s+' + length + '\\S', 'iu').test(text) && !AI_TALK_CHANGE.test(text)) return { slides: 0 };   // (round 308: "my talk" is a new talk only with a create verb and a topic: "create my talk about coffee", never "make my presentation for Monday more formal")
    for (const form of forms) {
      const found = new RegExp(form, 'iu').exec(text);
      if (!found) continue;
      const said = found[1] ? found[1].toLowerCase() : '', number = /^\d+$/.test(said) ? Number(said) : AI_TALK_NUMBERS[said] || 0;
      return { slides: number > 0 && number <= 60 ? number : 0 };
    }
    return null;
  }
