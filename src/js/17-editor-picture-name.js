//@ Section 17: numberedPictureName, the file name of a numbered slide picture (slides as pictures, carousel).
//@ where: editor-only
  /** The name of slide picture `at` (from 0) of `count`: "07-results.png" (three digits from 100 pictures on; a slide without a usable name is "slide"). */
  function numberedPictureName(at, count, slug) {
    return String(at + 1).padStart(String(count).length > 2 ? 3 : 2, '0') + '-' + (slug || 'slide') + '.png';
  }
