//@ Section 17: the AI assistant's quick-start chips and honest answers (round 295): the chips that work now (no "Hide this slide" first, none that hides the only slide shown), a hide refused when it would leave no slide to present, "1 slide" or "N slides" in a missing-slide answer, a route that is only a guess.
//@ uses: AI_REWRITE_WORDS (from 17-editor-ai-assistant-helpers)
//@ where: editor-only
  /** The interface keys of the quick-start chips without a model (round 295): a new slide of a layout first, then duplicate and the time plan; Hide only when another slide stays in the talk. `shown`: the slides the talk presents (not hidden, not backup). */
  function aiInstantChipKeys(shown) {
    return ['ai.chipLayout', 'ai.chipDuplicate', 'ai.chipPlan'].concat(shown > 1 ? ['ai.chipHide'] : []);
  }
  /** The slides the talk still presents once `hiding` is hidden (round 295): those without data-skip or data-backup. `scenes`, `hiding`: elements (or anything with hasAttribute). */
  function aiShownAfterHide(scenes, hiding) {
    return scenes.filter(scene => !hiding.includes(scene) && !scene.hasAttribute('data-skip') && !scene.hasAttribute('data-backup')).length;
  }
  /** The interface key of "There is no slide N" for a deck of `count` slides (round 295: "has 1 slide", never "1 slides"); `place`: the new-slide variant. */
  function aiSlideMissingKey(count, place) {
    return (place ? 'ai.placeMissing' : 'ai.slideMissing') + (Number(count) === 1 ? 'One' : '');
  }
  /** True when a rewrite route is only a guess (round 295): the request names no part of the slide and no kind of change ("Write me a poem about the sea"), so "Understood as" says it guessed. */
  function aiRouteGuessed(request, action) {
    if (action !== 'rewrite') return false;
    const text = String(request || '').toLowerCase();
    if (AI_REWRITE_WORDS.test(text)) return false;
    const change = /(?<![\p{L}])(?:rewrit\p{L}*|herschrijf\p{L}*|herschrijv\p{L}*|réécri\p{L}*|reecri\p{L}*|reformul\p{L}*|herformul\p{L}*|rephras\p{L}*|shorten\p{L}*|inkort\p{L}*|raccourci\p{L}*|translat\p{L}*|vertaal\p{L}*|tradui\p{L}*|fix|correct\p{L}*|corrig\p{L}*|improv\p{L}*|verbeter\p{L}*|amélior\p{L}*|ameliore\p{L}*|polish|tweak|edit|bewerk\p{L}*|proofread|simplif\p{L}*|vereenvoudig\p{L}*|summari[sz]e|samenvat\p{L}*|résume\p{L}*|resume)(?![\p{L}])/u;
    const part = /(?<![\p{L}])(?:titles?|titel|titre|texts?|tekst\p{L}*|textes?|points?|punt\p{L}*|bullets?|headings?|kop|slides?|dia[’']?s?|diapos?|diapositives?|this|these|it|dit|deze|het|ceci|cela|ça|cette|ces|everything|alles|tout|words?|woorden|mots?|sentences?|zinn?en|zin|phrases?|selection|selectie|sélection|notes?|notities|cards?|kaart\p{L}*|cartes?|captions?|quote|citaat|citation)(?![\p{L}])/u;
    return !change.test(text) && !part.test(text);
  }
