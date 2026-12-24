# Browsers: what works where

**Use Chrome or Edge on a computer to make and give a talk.** Every feature works there. Safari and Firefox are fine for watching a shared copy. Phones are a remote or a viewer, not the place to present from.

Checked in December 2026 against MDN, Chrome Platform Status, the Microsoft Edge docs and the WebKit and Firefox release notes (links at the bottom). Current versions then: Chrome 159, Firefox 161, Safari 26. Edge uses Chrome's version numbers.

**Oldest versions that open the file:** Chrome and Edge 111, Firefox 121, Safari 16.4. An older browser, or one with JavaScript off, shows a short message instead of the slides.

**Signs.** ✅ works. ⚠️ works in part: read the note with the same number. ❌ does not work. A number is the first browser version that has it.

- **Link with OBS:** tried in Chrome from a local file. It reaches only `127.0.0.1`. A browser may ask permission for the local network, and Safari blocks the link on a page served over https. A page served over plain http from another computer does not offer it.

## Which browser should I use?

- **To edit and present:** Chrome or Edge on Windows, macOS or Linux, kept up to date. Only they have Save into the same file, slides on the projector by themselves, Stream Deck and Spotlight, video export, the colour pipette and the built-in AI.
- **To watch a shared copy:** any of the four. Slides, clicks, effects, morph, notes and the reading view work in Safari and Firefox too.
- **On a phone:** use it as the remote (Chrome on Android, Safari on iPhone), or to read a copy. Do not present from it.

## What happens in an unsupported browser

Nothing breaks. A feature the browser cannot do hides itself, or shows a one-line reason in its place. Examples: *Export as video* says the browser cannot record its own tab; the Devices list says WebHID is missing; the AI tools are not in the menus. Save becomes a download. Check what your browser can do in *Settings › Screens and devices › Tech check* and, in the editor, *AI › On-device AI…*.

## The matrix

**Internet.** Rows that go online carry the globe mark in the app: live captions through the internet, the first download of a caption or translation language and of the AI model, online voices, and the online icon search. Everything else works offline. The list is in the user guide, *What needs internet*.

| Feature | Chrome | Edge | Safari | Firefox | Android Chrome | iPhone Safari |
|---|---|---|---|---|---|---|
| **Basics** | | | | | | |
| Present: slides, clicks, effects, keys | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Morph and smart transitions ¹ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Editor fades (View Transitions) ² | ✅ 111 | ✅ 111 | ✅ 18 | ✅ 144 | ✅ 111 | ✅ 18 |
| Editor | ✅ | ✅ | ✅ | ✅ | ⚠️ ³ | ⚠️ ³ |
| Save into the same file (File System Access) | ✅ 86 | ✅ 86 | ⚠️ ⁴ | ⚠️ ⁴ | ⚠️ ⁴ | ⚠️ ⁴ |
| Presenter view with an audience window | ✅ | ✅ | ✅ | ✅ | ❌ ⁵ | ❌ ⁵ |
| Full screen | ✅ 71 | ✅ 79 | ✅ 16.4 | ✅ 64 | ✅ | ❌ ⁶ |
| Screen stays on (Wake Lock) | ✅ 84 | ✅ 84 | ✅ 16.4 | ✅ 126 | ✅ 84 | ✅ 16.4 ⁷ |
| **Screens and windows** | | | | | | |
| Slides on the projector by themselves (Window Management) | ✅ 100 | ✅ 100 | ❌ | ❌ | ❌ | ❌ |
| Window for screen sharing (Teams, Zoom) | ✅ | ✅ | ⚠️ ⁸ | ⚠️ ⁸ | ❌ | ❌ |
| **Captions and speech** | | | | | | |
| Live captions through the internet | ✅ | ✅ | ⚠️ ⁹ | ❌ | ✅ | ⚠️ ⁹ |
| Live captions on this computer (offline) | ✅ 139 | ⚠️ ¹⁰ | ❌ | ⚠️ 160 ¹¹ | ❌ | ❌ |
| Translated captions (Translator API) | ✅ 144 ¹² | ✅ 148 | ❌ | ❌ | ⚠️ ¹³ | ❌ |
| Pick the microphone for captions | ✅ 135 | ✅ 135 | ❌ ¹⁴ | ⚠️ 160 ¹¹ | ❌ | ❌ |
| Pick the microphone for recordings (rehearsal voice, narration) | ✅ | ✅ | ✅ 14.1 | ✅ | ✅ | ✅ 14.5 |
| Spoken voices (speech synthesis) ¹⁵ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **On-device AI** ¹⁶ | | | | | | |
| Model | Gemini Nano | Aion Instruct | – | – | – | – |
| Prompt API (AI assistant, notes, alt text, Slides from my notes) | ✅ 148 | ⚠️ 158 flag ¹⁷ | ❌ | ❌ | ❌ | ❌ |
| Summarizer (title, takeaway, summary, handout) | ✅ 138 | ⚠️ 158 flag ¹⁷ | ❌ | ❌ | ❌ | ❌ |
| Writer (Write a draft) | ⚠️ flag ¹⁸ | ⚠️ 158 flag ¹⁷ | ❌ | ❌ | ❌ | ❌ |
| Rewriter (shorter, clearer, more formal) | ⚠️ flag ¹⁸ | ⚠️ 158 flag ¹⁷ | ❌ | ❌ | ❌ | ❌ |
| Proofreader (Proofread, Proofread every slide) | ⚠️ flag ¹⁸ | ⚠️ 158 flag ¹⁷ | ❌ | ❌ | ❌ | ❌ |
| Translator (Translate the whole deck) | ✅ 138 | ✅ 148 | ❌ | ❌ | ⚠️ ¹³ | ❌ |
| Language Detector | ✅ 138 | ✅ 148 | ❌ | ❌ | ⚠️ ¹³ | ❌ |
| **Phone as remote** | | | | | | |
| Connection laptop to phone (WebRTC) | ✅ 103 | ✅ 103 | ⚠️ 16.4 ¹⁹ | ⚠️ 113 ¹⁹ | ✅ 103 | ✅ 16.4 |
| Read the QR code with the camera in the page (BarcodeDetector) | ⚠️ ²⁰ | ⚠️ ²⁰ | ❌ | ❌ | ✅ 83 | ❌ |
| **Devices** | | | | | | |
| Stream Deck, Logitech Spotlight (WebHID) | ✅ 89 | ✅ 89 | ❌ | ❌ | ❌ | ❌ |
| **Export and media** | | | | | | |
| Export as a video (records its own tab) | ✅ 94 ²¹ | ✅ 94 ²¹ | ❌ | ❌ | ❌ | ❌ |
| Video file type: MP4 (H.264, AAC) | ✅ 126 | ✅ 126 | – | – | – | – |
| Video file type: WebM (VP9, Opus) | ✅ | ✅ | – | – | – | – |
| Colour pipette (EyeDropper) | ✅ 95 | ✅ 95 | ❌ | ❌ | ❌ | ❌ |
| Background video: MP4 (H.264) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Background video: WebM (VP9) | ✅ | ✅ | ⚠️ ²² | ✅ | ✅ | ⚠️ ²² |
| Background video: AV1 | ✅ 70 | ✅ 121 | ⚠️ 17 ²² | ✅ | ✅ | ⚠️ 17 ²² |
| Print and PDF | ✅ | ✅ | ✅ | ✅ | ⚠️ ²³ | ⚠️ ²³ |
| Cropped and zoomed pictures (`object-view-box`) | ✅ 104 | ✅ 104 | ⚠️ ²⁴ | ⚠️ ²⁴ | ✅ 104 | ⚠️ ²⁴ |

## Notes

1. **Morph** moves the shared parts with the Web Animations API, which every current browser has. With reduced motion it is a plain fade.
2. **Editor fades** (galleries, previews) use View Transitions. Without them the change shows at once.
3. **Editor on a phone.** It opens and saves, but the screen is too small for real work. Use a computer.
4. **Save.** Chrome and Edge on a computer write into the same file after you pick it once. Other browsers download a new copy each time. MDN lists the save picker in Chrome on Android from version 132; it was not tested here.
5. **Presenter view on a phone.** A phone shows one window and has no second screen. Use the phone as the remote instead.
6. **iPhone full screen.** Safari on iPhone can make only a video full screen, not a page. iPad can (16.4).
7. **iPhone wake lock** works in Safari from 16.4, and in an app added to the Home Screen from 18.4.
8. **Screen sharing window in Safari and Firefox.** The window opens there too, but its exact 16:9 size and place were tested only in Chrome and Edge. Check it before the meeting.
9. **Captions through the internet.** Chrome sends the sound to Google, Edge to Microsoft. Safari has a prefixed version (`webkitSpeechRecognition`, 14.1) that uses Apple's speech service; it often stops by itself and was not tested with this app. Do not use online captions for confidential talks.
10. **Edge offline captions.** Microsoft offers its on-device speech model only in Edge Canary and Dev (150 or later), with the flag *Speech Recognition with on-device model*, for six languages (English, German, Italian, Portuguese, Spanish, Korean). Edge stable says *Needs internet* and uses Microsoft's service.
11. **Firefox 160** recognises speech on the computer only, on desktop, in about 40 languages. It has no online service. It also accepts a chosen microphone. Not yet tested with this app.
12. **Translated captions** need the Translator API (Chrome 138). The app asks for Chrome 144 or later for the captions part.
13. **Android Chrome.** MDN lists the Translator and Language Detector in Chrome 161 on Android, on capable phones. That version was not out yet in December 2026.
14. **Safari microphone.** Safari's captions always use the system's default input. Make your microphone the default in macOS *System Settings › Sound › Input*.
15. **Voices** come from the operating system, so they differ per computer. Chrome adds Google voices and Edge adds Microsoft *Natural* voices; both need the internet.
16. **On-device AI.** Hardware, languages and download size are in the guide: [AI on this computer](GUIDE.md#ai-on-this-computer). In short: Windows, macOS or Linux with about 20 GB free disk space and a graphics card with 3 to 4 GB of memory (Chrome can also use 16 GB of memory and 4 cores). No phone or tablet has it. Gemini Nano has no official Dutch: a Dutch task is asked in English, with the instruction to answer in Dutch.
17. **Edge 158 or later**, behind flags in `edge://flags` (*Prompt API*, *Summarizer API*, *Writer API*, *Rewriter API*, *Proofreader API*), as a developer preview. Since November 2026 websites can also use the Prompt API in an origin trial; that does not work in a file opened from disk. The model is Aion Instruct (2.3 billion parameters), which replaced Phi-4-mini.
18. **Chrome flags.** Writer, Rewriter and Proofreader are a developer trial: turn on their flag in `chrome://flags`. Their origin trials ended (Writer and Rewriter Chrome 137 to 148, Proofreader 141 to 145). Without them, the editor uses the Prompt API for these tools.
19. **Phone as remote, laptop side in Safari or Firefox.** WebRTC and the code compression the pairing uses are there (Safari 16.4, Firefox 121). It was tested with Chrome and Edge only.
20. **QR codes with the laptop's webcam.** Chrome reads them on macOS and ChromeOS; Edge only on macOS. On Windows and Linux, type or paste the phone's code.
21. **Video export** needs *This tab* sharing (`preferCurrentTab`, 94). Cutting out the slide sharply uses Element Capture (132) or Region Capture (104); without them the whole tab is recorded. MP4 recording needs Chrome or Edge 126; otherwise the file is WebM.
22. **Safari video.** WebM VP9 plays in Safari 14.1 or later on macOS 11.3 or later; on iPhone use MP4. AV1 plays only on devices with an AV1 chip (iPhone 15 Pro, Macs with M3 and later). **MP4 (H.264) plays everywhere: use it.**
23. **Print on a phone** uses the phone's own print and PDF dialog. Page size and backgrounds are less reliable than on a computer.
24. **Crop and zoom of a picture** use `object-view-box`: Chrome and Edge 104, Safari 27.3, not Firefox. Where it is missing, the page shows a cut-out copy of the kept part instead, so the picture looks the same. The file still holds the whole picture and the crop, so both can be changed later.

## A file opened from your disk (file://)

- **Chrome and Edge** treat a local file as a safe page. Save into the same file, two screens, WebHID devices, the wake lock and on-device captions work from it. In Chrome 158, a local file has the Prompt API, Summarizer, Translator and Language Detector (the model download itself was not tested from a file).
- **Origin trials** never work in a local file. Use the browser flag there.
- **If a browser blocks a feature in a local file**, the app says so (for example *This browser does not allow captions on this computer in a local file*). Open the same file from a web address to use it.
- **Safari and Firefox** open a local file and present it. Save downloads a new copy.
- **On a phone**, open the file in the browser itself (Chrome or Safari), not in a file preview: a preview may not run the presentation.

## Sources

All checked on 6 December 2026.

- MDN browser compatibility data: [SpeechRecognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition), [processLocally](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/processLocally), [Translator](https://developer.mozilla.org/en-US/docs/Web/API/Translator), [Summarizer](https://developer.mozilla.org/en-US/docs/Web/API/Summarizer), [LanguageModel data](https://github.com/mdn/browser-compat-data/blob/main/api/LanguageModel.json), [Window Management](https://developer.mozilla.org/en-US/docs/Web/API/Window/getScreenDetails), [showSaveFilePicker](https://developer.mozilla.org/en-US/docs/Web/API/Window/showSaveFilePicker), [Screen Wake Lock](https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API), [requestFullscreen](https://developer.mozilla.org/en-US/docs/Web/API/Element/requestFullscreen), [WebHID](https://developer.mozilla.org/en-US/docs/Web/API/WebHID_API), [BarcodeDetector](https://developer.mozilla.org/en-US/docs/Web/API/BarcodeDetector), [EyeDropper](https://developer.mozilla.org/en-US/docs/Web/API/EyeDropper_API), [CropTarget](https://developer.mozilla.org/en-US/docs/Web/API/CropTarget), [RestrictionTarget](https://developer.mozilla.org/en-US/docs/Web/API/RestrictionTarget), [getDisplayMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getDisplayMedia), [View Transitions](https://developer.mozilla.org/en-US/docs/Web/API/Document/startViewTransition), [CompressionStream](https://developer.mozilla.org/en-US/docs/Web/API/CompressionStream), [SpeechSynthesis](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis), [MediaRecorder](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder) (December 2026)
- Can I use: [WebM](https://caniuse.com/webm), [AV1](https://caniuse.com/av1), [MP4 H.264](https://caniuse.com/mpeg4), [View Transitions](https://caniuse.com/view-transitions), [Wake Lock](https://caniuse.com/wake-lock) (December 2026)
- Chrome: [Built-in AI APIs](https://developer.chrome.com/docs/ai/built-in-apis), [Prompt API](https://developer.chrome.com/docs/ai/prompt-api), [Writer API](https://developer.chrome.com/docs/ai/writer-api), [Rewriter API](https://developer.chrome.com/docs/ai/rewriter-api), [Proofreader API](https://developer.chrome.com/docs/ai/proofreader-api), [Translator API](https://developer.chrome.com/docs/ai/translator-api), [Screen sharing controls](https://developer.chrome.com/docs/web-platform/screen-sharing-controls), [Chrome Platform Status](https://chromestatus.com/), [Chromium release schedule](https://chromiumdash.appspot.com/schedule) (December 2026)
- Microsoft Edge (docs updated 23 November 2026): [Prompt API](https://learn.microsoft.com/en-us/microsoft-edge/web-ai/prompt-api), [Writing Assistance APIs](https://learn.microsoft.com/en-us/microsoft-edge/web-ai/writing-assistance-apis), [Proofreader API](https://learn.microsoft.com/en-us/microsoft-edge/web-ai/proofreader-api), [Translator API](https://learn.microsoft.com/en-us/microsoft-edge/web-ai/translator-api), [Language Detector API](https://learn.microsoft.com/en-us/microsoft-edge/web-ai/languagedetector-api), [SpeechRecognition with the on-device model](https://learn.microsoft.com/en-us/microsoft-edge/web-ai/speech-recognition-api), [Introducing Aion Instruct (19 November 2026)](https://blogs.windows.com/msedgedev/2026-11-19/hybrid-intelligence-on-the-web-introducing-aion-instruct-and-prompt-api-in-microsoft-edge/)
- WebKit: [Safari 18.4 features](https://webkit.org/blog/16574/webkit-features-in-safari-18-4/) (WebM recording, wake lock in Home Screen apps) (December 2026)
- Firefox: [Firefox 160 for developers](https://developer.mozilla.org/en-US/docs/Mozilla/Firefox/Releases/160) (on-device speech recognition), [Firefox 144 for developers](https://developer.mozilla.org/en-US/docs/Mozilla/Firefox/Releases/144) (View Transitions), [Firefox release calendar](https://whattrainisitnow.com/calendar/) (December 2026)

Not tried on real devices: Stream Deck, a real microphone and sound on an iPhone. Browser tests cover their code paths.
