//@ Section 17: aiWritesText (round 267), whether a request asks for new words at all: a request no instant command and no writing kind matches is answered "I could not match that", not sent to the model as a rewrite.
//@ uses: aiActionsFor, aiIsQuestion, aiWantsIdeas (from 17-editor-ai-requests)
//@ where: editor-only
  /** True when a request asks for writing or changing words (rewrite, shorter, notes, translate, proofread, a new slide, a question, ideas), in English, Dutch or French; false for "blablabla" or "Export as PDF". */
  function aiWritesText(request) {
    const text = String(request || '');
    if (aiIsQuestion(text) || aiWantsIdeas(text) || aiActionsFor(text, 'slide').some(kind => kind !== 'rewrite')) return true;
    return /(?<![\p{L}])(?:rewrit|herschrijf|herschrijv|réécri|reecri|reformul|herformul|rephras|write|schrijf|écri|ecri|make|maak|rends|rendre|fais|turn|change|verander|chang|improv|verbeter|amélior|ameliore|polish|tweak|edit|bewerk|corrig|short|korter|inkort|court|raccourci|long|lang|word|woord|mots?|texts?|teksten|tekst|textes?|tone|toon|ton|friendl|vriendel|aimabl|clear|duidel|clair|simpl|eenvoud|fix|correct|proofread|spell|spel|typo|mistake|fout|faute|orthograph|grammar|grammatica|grammaire|punch|krachtig|formal|formeel|formel|informal|informeel|informel|professional|zakelijk|professionnel|sound|klink|sonne|funn|grappig|drôle|catchy|expand|elaborate|uitbreid|développ|summar|samenvat|résum|enrich|verrijk|bullet|title|titel|titre|heading|sentence|zin|phrase|point|punt|better|beter|mieux|style|stijl|engag|concis|beknopt|detail|translat|vertaal|tradu|check|controleer|relis)/iu.test(text);
  }
