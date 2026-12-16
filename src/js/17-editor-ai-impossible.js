//@ Section 17: aiNotThis and aiCommandAlias (round 269), the requests the assistant cannot do by asking (font, size, colour, background, picture, animation, small talk) are answered at once with the menu path that does it, and a few plain commands said another way ("Maak dia 4 zichtbaar", "Geef deze dia 2 minuten") are read as the command they mean.
//@ uses: aiIsQuestion (from 17-editor-ai-requests)
//@ where: editor-only
  /** The refusal ({ key, args }, an interface text with the menu path) for a request the assistant cannot do by asking, or null: a font, a size, a colour, a background, a picture, an animation, or small talk ("Make me a sandwich", "What time is it"). */
  function aiNotThis(request) {
    const text = String(request || '').trim(), word = list => new RegExp('(?<![\\p{L}])(?:' + list + ')(?![\\p{L}])', 'iu');
    const deckWord = word('slides?|dia[\'’]?s?|diapositives?|folie|versions?|versie|summary|summaries|samenvatting|r[ée]sum[ée]|notes?|notities?|outline|title|titles?|titel|chart|layout|list|text|talk|presentation|deck|minutes?|minuten?'), now = '(?:\\s+(?:now|right\\s+now|nu|today|vandaag|maintenant|aujourd[\'’]hui|outside|buiten|dehors))?\\W*$';
    if (new RegExp('^\\W*(?:(?:make|maak|fais)\\s+(?:me|mij|moi)\\s+(?:an?|een|une?)\\s|(?:order|bestel|commande)\\s+(?:me|mij|moi)\\s|(?:turn|switch)\\s+(?:on|off)\\s+the\\s|(?:zet|doe)\\s+(?:de|het)\\s+(?:lichten?|licht|tv|muziek|radio|verwarming)\\s+(?:aan|uit))', 'iu').test(text) && !deckWord.test(text)) return { key: 'ai.notThat', args: {} };
    if (new RegExp('^\\W*(?:(?:what|wat)(?:[\'’]s|\\s+is)?\\s+(?:the\\s+|de\\s+)?(?:time|tijd|weather|weer)|what\\s+time\\s+is\\s+it|hoe\\s+laat\\s+is\\s+het|quelle\\s+heure\\s+est[\\s-]il|quel\\s+temps\\s+fait[\\s-]il|hoe\\s+laat\\s+is\\s+het)' + now, 'iu').test(text)) return { key: 'ai.notThat', args: {} };
    if (!text || aiIsQuestion(text)) return null;
    const verb = '(?:change|set|use|switch|make|turn|put|update|adjust|apply|pick|choose|add|give|verander|wijzig|gebruik|zet|pas|maak|geef|kies|voeg|mets|utilise|changes?|passe|rends|donne|ajoute|applique|choisis)', start = new RegExp('^\\W*(?:please\\s+|graag\\s+|svp\\s+)?' + verb + '(?![\\p{L}])', 'iu');
    const colourNames = 'red|blue|green|yellow|orange|purple|pink|brown|grey|gray|black|white|rood|blauw|groen|geel|oranje|paars|roze|bruin|grijs|zwart|wit|rouge|bleu|vert|jaune|violet|rose|marron|gris|noir|blanc', sizeWords = 'bigger|larger|smaller|groter|kleiner|plus\\s+grand|plus\\s+petit|enlarge|agrandi\\p{L}*|réduis|reduis|shrink';
    if ((!start.test(text) && !word(sizeWords).test(text)) || word('themes?|thema[\'’]?s?|th[èe]mes?').test(text)) return null;
    if (word('fonts?|typefaces?|lettertypes?|letter\\s?types?|polices?').test(text) && !/(?:font|text)\s+size|tekstgrootte|lettergrootte|taille\s+de\s+(?:la\s+)?(?:police|texte)/iu.test(text)) return { key: 'ai.notFont', args: {} };
    if (word('background|achtergrond|arri[èe]re-?plan').test(text) && !word('music|muziek|musique|info|information|story|context|noise').test(text) && (!/(?<![\p{L}])(?:background|achtergrond|arri[èe]re-?plan)\s+(?:on|about|over|sur|of|van|de|d['’])(?![\p{L}])/iu.test(text) || word('colou?rs?|kleur|couleur|picture|photo|image|foto|afbeelding|gradient|video|red|blue|green').test(text))) return { key: 'ai.notBackground', args: {} };
    if (new RegExp('(?:' + sizeWords + '|font\\s+size|text\\s+size|tekstgrootte|lettergrootte)(?:[\\s-]+(?:le|la|les|it|het|dit))?\\W*$', 'iu').test(text) && (start.test(text) || /^\W*(?:agrandi|réduis|reduis|enlarge|shrink)/iu.test(text))) return { key: 'ai.notSize', args: {} };
    if (/^\W*(?:please\s+)?(?:make|maak|rends|mets|paint|colou?r|kleur)(?![\p{L}])/iu.test(text) && !word('more|less|meer|minder|plus|moins|colou?rs?|kleuren?|couleurs?|themes?|thema[\'’]?s?|th[èe]mes?|mode|modus').test(text) && new RegExp('(?<![\\p{L}])(?:' + colourNames + ')\\W*$', 'iu').test(text)) return { key: 'ai.notColour', args: {} };   // ("Change the colours to blue" is the model's: the palette)
    if (!word('slides?|dia[\'’]?s?|diapositives?|folie|notes?|notities?|about|over|sur|alt|description|caption|beschrijving|bijschrift|texte|tekst|text').test(text) && /^\W*(?:please\s+)?(?:add|insert|put|place|voeg|plaats|zet|ajoute[rz]?|insère|mets)(?![\p{L}])/iu.test(text) && word('pictures?|photos?|images?|afbeeldingen?|afbeelding|foto[\'’]?s?|plaatjes?|illustrations?|screenshots?|logo[\'’]?s?').test(text)) return { key: 'ai.notPicture', args: {} };
    if (/^\W*(?:please\s+)?(?:add|give|apply|put|voeg|geef|ajoute[rz]?|donne[rz]?|applique[rz]?)(?![\p{L}])/iu.test(text) && word('animations?|animaties?|animatie|transitions?|overgangen?|overgang').test(text) && !word('slides?|dia[\'’]?s?|click|klik|step|stap|clic').test(text)) return { key: 'ai.notAnimation', args: {} };
    return null;
  }
  /** A request said another way as the plain command it means ("Maak dia 4 zichtbaar" is "Toon dia 4", "Geef deze dia 2 minuten" sets the time), or the request itself. */
  function aiCommandAlias(request) {
    const text = String(request || '').trim(), lead = '^\\W*(?:(?:please|graag|svp)\\s+)?', slideRef = '((?:(?:this|that|deze|die|dit|cette|ce|the\\s+current|de\\s+huidige)\\s+(?:slide|dia|diapositive|folie)|(?:slide|dia|diapositive)\\s*#?\\d{1,3}))';
    const amount = '(\\d{1,4}(?:[.,]\\d)?\\s*(?:seconds?|secs?|s|seconden|secondes?|minutes?|mins?|min|minuten))';
    let found = new RegExp(lead + '(?:maak|mets|rends|make|put)\\s+((?:de\\s+|het\\s+|la\\s+|the\\s+)?(?:slide|dia|diapositive)\\s*#?\\d{1,3})\\s+(?:weer\\s+)?(?:again\\s+)?(?:zichtbaar|visible)(?:\\s+again|\\s+weer)?\\W*$', 'iu').exec(text);
    if (found) return 'Toon ' + found[1];
    found = new RegExp(lead + '(?:maak|make|fais)\\s+(\\d{1,2}|\\p{L}+)\\s+(?:kopie[eë]n|kopieën|copies|copie|copy)\\s+(?:van|of|de|d[\'’])\\s*(.+?)\\W*$', 'iu').exec(text);
    if (found) return 'Dupliceer ' + found[2] + ' ' + (/^(?:an?|een|une?)$/i.test(found[1]) ? '1' : found[1]) + ' keer';
    found = new RegExp(lead + '(?:ga|go|spring|jump)\\s+(?:naar|to)\\s+(?:het\\s+|the\\s+)?(begin|start|beginning|eerste|first|einde|end|laatste|last)\\W*$', 'iu').exec(text);
    if (found) return 'Go to the ' + (/^(?:einde|end|laatste|last)$/i.test(found[1]) ? 'last' : 'first') + ' slide';
    found = new RegExp(lead + '(?:make|give|geef|maak|donne[rz]?)\\s+' + slideRef + '\\s+(?:to\\s+|op\\s+|à\\s+)?' + amount + '\\W*$', 'iu').exec(text) || new RegExp(lead + '(?:give|geef|donne[rz]?)\\s+' + amount + '\\s+(?:to|aan|à)\\s+' + slideRef + '\\W*$', 'iu').exec(text);
    if (found) { const here = words => (/^(?:slide|dia|diapositive)\s*#?\d/i.test(words) ? words : 'this slide'), numbered = /^\d/.test(found[1]); return 'Set the time of ' + here(numbered ? found[2] : found[1]) + ' to ' + (numbered ? found[1] : found[2]); }   // (a demonstrative such as "deze dia" becomes "this slide")
    return text;
  }
