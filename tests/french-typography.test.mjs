// French typography while typing (round 186): frenchTypography puts the apostrophe and the no-break spaces right, and leaves addresses, code and times alone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { frenchTypography } = load(['TYPOGRAPHY_KEPT', 'frenchTypographyPiece', 'frenchTypography']);
const NNBSP = ' ', NBSP = ' ';

test('frenchTypography: apostrophe, narrow space before ; ? !, no-break space before : (round 253) and inside « »', () => {
  assert.equal(frenchTypography("moins d'erreurs"), 'moins d’erreurs');
  assert.equal(frenchTypography('Vraiment ?'), 'Vraiment' + NNBSP + '?');
  assert.equal(frenchTypography('Oui !'), 'Oui' + NNBSP + '!');
  assert.equal(frenchTypography('un ; deux'), 'un' + NNBSP + '; deux');
  assert.equal(frenchTypography('Coût moyen : 18 400 €'), 'Coût moyen' + NBSP + ': 18 400 €');
  assert.equal(frenchTypography('« Bonjour »'), '«' + NBSP + 'Bonjour' + NBSP + '»');
  assert.equal(frenchTypography('«Bonjour»'), '«' + NBSP + 'Bonjour' + NBSP + '»');
  assert.equal(frenchTypography('deux  espaces'), 'deux espaces');
  assert.equal(frenchTypography('Déjà' + NBSP + '?'), 'Déjà' + NBSP + '?');   // (round 253: a no-break space already there is right too and stays; the one the browser types is made narrow by typographyWhileTyping)
  assert.equal(frenchTypography('Déjà' + NBSP + ' ?'), 'Déjà' + NNBSP + '?');
});

test('frenchTypography: addresses, e-mail, code, times and a colon without a space stay as typed', () => {
  for (const text of ['https://example.com/a?b=1;c', 'www.exemple.fr/page!', 'jean.dupont@exemple.fr', 'à 12:30', 'Note: rien', '`a ? b : c`', '12,5 %', 'Réponse?'])
    assert.equal(frenchTypography(text), text);
  assert.equal(frenchTypography("Voir https://x.fr/l'a ?"), "Voir https://x.fr/l'a" + NNBSP + '?');
  assert.equal(frenchTypography('Écrivez à info@exemple.fr !'), 'Écrivez à info@exemple.fr' + NNBSP + '!');
});

test('frenchTypography: it can run again and again (typing calls it after every letter)', () => {
  const once = frenchTypography("« C'est prêt ? Oui : demain ! »");
  assert.equal(frenchTypography(once), once);
  let typed = '';
  for (const letter of "Qu'en pensez-vous ?") typed = frenchTypography(typed + letter);
  assert.equal(typed, 'Qu’en pensez-vous' + NNBSP + '?');
});

test('frenchTypography: every space before a colon becomes the no-break space the slides use (round 253)', () => {
  assert.equal(frenchTypography('Note' + NNBSP + ': rien'), 'Note' + NBSP + ': rien');
  assert.equal(frenchTypography('Note' + NBSP + ': rien'), 'Note' + NBSP + ': rien');
});
