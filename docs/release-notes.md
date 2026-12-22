# Release notes

What changed in `Presentation.html` and the skill for AI assistants, newest first. Your saved talks are files of their own: they keep working and do not change.

## Next release

**While presenting**

- **Back to where I was** (private preview) works again when you are already on that slide at another click. It stopped with an error.
- **Pen:** a line you are still drawing when the slide changes stays on its slide, and is saved.
- **Teleprompter:** it no longer says "Connection lost" when the presenter window is hidden, and it shows changed notes at once.
- **Event log:** the list keeps showing new lines after the first 3,000.
- **Slide list:** a click between the slides keeps the list open.
- **Late in a long talk:** the suggestion of chapters to leave out takes less work every second.
- **Presenter view on a phone:** the time bar no longer touches the stopwatch, and the words and icons on the buttons are whole and in the middle.
- **Presenter view in a tall window:** you can read where the next click goes, and the More menu and the first warning are no longer cut off.

**In the editor**

- **Talk versions:** a slide's planned time in a version stays when you rename the slide.
- **Narration:** a recording always lands on the slide and in the language you recorded it for, also when you go on quickly. Play after Undo plays the right sound. A microphone that is unplugged ends the recording and keeps it.
- **Numbers from Excel in Dutch and French:** `-1.234` is read as minus 1234, and `0.125` stays 0.125.
- **Find and replace:** it also finds the callouts on charts, and keeps `&` and `<` in translated ones.
- **Translations:** a file for Belgian Dutch no longer goes to Dutch from the Netherlands when a talk has both.
- **Data tables:** two columns with the same name show their new names at once.
- **Palettes (Settings › Look):** a click gives the palette of the tile, not one made from the preview.
- **Review comments** without a date no longer say 1 January 1970.
- **Save:** a slide that shows the words `id="deckAssets"` no longer makes the editor think that the file was changed elsewhere.
- **Slide list on a phone:** the round + stands between the slides again, not on top of a title.
- **Share and export:** the words stand in the middle of the buttons.
- **Record a take:** Retake keeps your whole take when you cancel the question to share the tab. It cuts the take only when the new recording starts.

**In narrated lessons and transcripts**

- **Quiz:** the computer's voice stops when you choose an answer.
- **Keep a transcript:** stopping the captions right after the start leaves no half transcript behind.

**In the skill (`deck.py`)**

- **Rename or delete a slide:** the planned times of talk versions follow.
