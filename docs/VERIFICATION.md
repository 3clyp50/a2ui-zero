# Verification

## Nested chats with a live status (0.6.0)

Verified on **http://localhost:32081**, 2026-12-16 (Europe/Rome), in Chrome, with three
real runs of a suggestion that asks a question.

- The started chat appeared under its parent at once, named after its card. The card went
  from working to waiting for an answer, back to working and to finished without a reload,
  and was the same after one. Stopping the chat showed stopped. The sidebar keeps Agent
  Zero's own dot, which pulses while a chat works.
- Pausing a chat updates its status the next time you switch chats. Agent Zero does not
  announce a pause to other tabs.
- Deleting the parent while it was open and its nested chat was running removed both from
  the sidebar, the server and the disk. Without `webui/chat-family.js`, Agent Zero moved to
  the nested chat and then created it again, empty. When a delete failed or the connection
  dropped, the nested chats came back with the parent.
- `tests/test_templates.py` covers nesting and how turns end, and
  `tests/chat-rendering.browser.js` every status and leaving a deleted family.

## Options menu, background chats, accent buttons and progress strip (0.5.0)

Verified on **http://localhost:32081**, 2026-12-15 (Europe/Rome), in Chrome, on saved
chats. Creating chats and sending messages was intercepted, except for one real start.

- **Start chat** ran a real suggestion in the background. The open chat and an unsent draft
  stayed as they were, the sidebar showed the new chat running, and the card's link to it
  worked after a reload.
- When the new chat could not be created, or its model was not set up, the reason was shown,
  no empty chat was left and the card stayed open. A link to a deleted chat says so.
- **Options** opens a menu above the card. Near the top of the screen it opens above the
  button, then below the card, then in the middle. It stayed on screen at 1280×900,
  375×812 and 740×360, also with the prompt open. It follows the card while scrolling and
  hides with it. Escape, a click outside and the button all close it, and Tab moves into it.
- With three cards open, each menu opened on its own card. Very long preset names are
  shortened. When the lists cannot be loaded, the menu closes and opening it again retries.
- A test extension added a switch and a control of its own. Start chat applied the agent
  profile, preset and switch to the new chat before its first message.
- Buttons use Agent Zero's `.button` and `.button.confirm`. They are 44 px tall on touch
  screens, and a suggestion's buttons still share one row at 360 px.
- **Progress** has no border and sits above the goal bar and the selectors, with icons and
  text in the same columns. Checked in dark and light mode and at phone width.
- With 4 to 12 steps, the list showed at most six at 1280 px and four at 768 px and below.
  It opened with the step before the current one at the top, and never cut a one-line step.
- `tests/chat-rendering.browser.js` covers the strip's place and length, the accent color,
  the menu's direction, the folded prompt and the started line. It fails with the 0.4.1 stylesheet, and when the
  strip's row, its order, its step limit or the menu's direction is broken on purpose.
- The menu needs CSS anchor positioning. Firefox 161 places it the same way, checked in a
  copy of the card outside Agent Zero. Browsers without it show the menu in the middle of
  the screen.

## Focus rings and phone buttons (0.4.1)

Verified on **http://localhost:32081**, 2026-12-15 (Europe/Rome), on saved chats.

- The focus ring around a question's options was cut off where the options touch the
  edge of the message. Open built-in cards no longer clip their content.
- A suggestion's three buttons needed 301 px and had 283 px on a 375 px screen, so
  Start chat wrapped. They now share one row at 375 px and 360 px, clear of the chat's
  floating scroll controls. Narrower screens can still wrap. The layout above 600 px is
  unchanged.
- Answered questions still fold behind Show more.
- `tests/chat-rendering.browser.js` covers both. It fails with the 0.4.0 stylesheet and
  with either fix removed.

## Interactions (0.4.0)

Verified on **http://localhost:32081**, 2026-12-15 (Europe/Rome), in fresh chats with
OpenRouter **minimax-m4** (JSON tool calls) and Codex **gpt-6.2-sol** (native function calls).

- **Progress.** Both models started a list unprompted for multi-step requests and kept
  it current to the end. In JSON mode every move rode on another tool call. In native
  mode `progress` was called separately. The list survived a question mid-plan and
  resumed, stopped spinning when the chat was stopped, and disappeared on the next
  message and on chat reset.
- **Questions.** A single choice answered on click. A form with checkboxes and a required
  radio group refused to send while incomplete, then produced one readable message.
  Answered questions are marked and disabled, also after a reload.
- **Suggested chats.** Start chat created a chat with the chosen agent profile and sent
  the prompt. Do it here sent it in the current chat. Dismiss was saved with the chat.
  Of nine requests that contained a nearby bug, three got a card. The wording was tuned
  between those runs; the final wording was tried on two buggy scripts and one clean one,
  and offered a card for the two buggy ones only.
- Layout passed at 1280×860 and 375×812, in dark and light mode, without horizontal overflow.
- Twenty Python tests pass in the installed framework, as do the Node checks and
  `tests/chat-rendering.browser.js`, which now covers step states, answered questions
  and closed suggestions.
- Not tested live: the numbered question text on Telegram, WhatsApp and email. It uses the
  same response log entry those integrations already send.

## Native chat layout (0.3.1)

Verified on **http://localhost:32081**, 2026-09-16 (Europe/Rome), container
`42eb67c9f635`.

- A2UI responses and automatic media previews now render inside `.message-body`,
  before the host response actions. Only the redundant Markdown fallback is
  hidden for A2UI responses; ordinary media replies retain their text.
- Surface headers, decorative surface/card/media borders and backgrounds, and
  redundant container padding are removed. Accessible names, content headings,
  field labels, media filenames/captions, and stale-version notices remain.
- Replayed both reported chats. The project questionnaire has no visible internal
  title or frame. The video reply's action row follows the entire preview.
  Show less reduces the questionnaire from 2500 px to 240 px and the video reply
  from 918 px to 240 px; Show more restores them. Video playback, seeking, and
  expansion still work. Original chat data was not edited.
- A fresh model-driven media/form request succeeded in one A2UI call. Radio,
  checkbox, and notes submission produced one readable user message and an
  acknowledgment; the composer draft was preserved. All three media previews
  rendered. At 390×844 the rich view measured 330 px with no horizontal overflow.
- Comparison CTAs remain aligned. Transparent styling also passed in light mode.
  README screenshots were refreshed with the live renderer and the isolated
  comparison example. Screenshots of the reported chats remain local QA artifacts.
- Eleven protocol tests, Node checks, and the media streaming API check pass.
  `tests/chat-rendering.browser.js` reproduces the old insertion bug and passes
  with 0.3.1, including duplicate prevention, fallback visibility, transparent
  styling, hidden metadata titles, offscreen state updates, and overflow remeasurement.

## Chat-only release (0.3.0)

Verified on **http://localhost:32081**, 2026-09-10 (Europe/Rome), container
`42eb67c9f635`, using the configured **Cerebras gpt-oss-120b** model.

- Removed the canvas registration, panel and modal wrapper, header launch button,
  `CanvasPanel` catalog component, and `placement` / `open_in_canvas` tool options.
  The loaded canvas registry contains only Files, Browser, Desktop, and Editor.
  Production plugin code and tool instructions contain no canvas routing.
- Eleven protocol tests pass locally and in the installed framework, including
  rejection of `CanvasPanel`, absence of new placement metadata, and the retained
  complete prompt example. Node URL/binding checks and renderer/store syntax pass.
  The live framework rejects both removed tool arguments with repairable errors.
- Fresh chat `ZS7xGcFT` rendered image, audio, video, radio choices, a checkbox,
  notes, and a submit button in chat. The model initially omitted required image
  `alt` text; validation rejected the call and the next call corrected it. This
  was a successful repair, not a first-attempt success.
- Image zoom/pan viewer opened; inline audio played and paused when expanded;
  expanded audio played; video playback, seeking, expansion, and modal close
  worked. The media API full/partial/unsatisfiable-range check still passes.
- Submitted Video, keep-style=true, and notes appeared as one visible user
  message. The agent acknowledged them. An existing composer draft was preserved.
- At 390×844, the media/form view fit without horizontal overflow. Comparison
  buttons retained identical top/bottom positions. Current README screenshots
  were recaptured without canvas controls using the live renderer.
- Old chat `vt7QADGJ` replayed four response snapshots, including historical
  automatic-open requests, with no launch buttons or A2UI canvas entry. A temporary
  browser-only snapshot with `placement: "canvas"`, `open_in_canvas: true`, and a
  `CanvasPanel` rendered its saved input in chat and ignored the obsolete control.
  Saved chat data was not rewritten. Fresh-chat media also survived reload.

The sections below are historical checks for versions 0.1.0–0.2.1. Their canvas
behavior was removed in 0.3.0; it is not a current capability.

## Initial release baseline (0.1.0)

Target: **http://localhost:32081**, 2026-09-09 (Europe/Rome).
Container: `42eb67c9f635`, with `/home/eclypso/a0/agent-zero` bind-mounted at `/a0`.
Plugin runtime: `/a0/usr/plugins/a2ui_zero`.
Framework checks use `/opt/venv-a0/bin/python`; host checks use conda `a0`.
The WebUI showed the configured **Codex gpt-6-astra** model for the live chats.

## Automated checks

- Eight Python tests passed both in conda `a0` and inside the live framework.
- Node checks passed for JSON Pointer escaping, prototype-key rejection, and
  image/link URL handling; renderer and store syntax checked.
- All three complete examples validate against the vendored A2UI envelope and
  custom catalog, and serialize/deserialize without state changes.
- Tested atomic updates/deletion, duplicate IDs, cycles and size bounds, unknown
  components/properties, unsafe URL changes, form types/options, hidden fields,
  overlapping input paths, and unsupported metadata flags.
- All 17 CSS variables used by the plugin are defined Agent Zero design tokens.
- Thumbnail checked: WebP, 256×256, **18,016 bytes**.

## Real agent and browser checks

| Check | Observed result |
| --- | --- |
| Natural flight-comparison request | Agent chose `a2ui` on its first attempt and generated two interactive cards. Example data was labelled; no flight search or booking. |
| Choice continuation | Clicking Choose direct created exactly one visible user message; the agent continued the conversation. |
| Composer preservation | Existing unsent draft remained unchanged after the choice. |
| Place image + form | A second natural request generated a Kyoto photo and five form controls; the 960 px source image loaded. |
| Local binding | Typing Osaka updated the bound text immediately without an agent turn. |
| CanvasPanel | Opened the brief beside chat, retaining destination, date, interests, slider value and checkbox edits. Opening alone did not send a user turn. |
| Form submission | Canvas submit sent Destination: Osaka, Food, 2026-10-15, budget 176, and step-free preference as readable user text. |
| Model continuation | The agent created a second rich surface with an Osaka itinerary based on those preferences. |
| Multiple surfaces | Both brief and itinerary appeared in the native canvas view selector. |
| Update existing surface | Agent used updateDataModel to set Nara / 180 without recreating the surface. Latest canvas updated; old chat controls became disabled with Earlier version. |
| Delete + automatic open | Agent deleted only the itinerary, updated the brief budget to 190, and automatically opened the brief. Deleted historical UI is marked Removed and disabled. |
| Chat isolation | Creating a fresh chat cleared the previous chat's canvas data. Action callbacks check the selected chat before and after preparing a message. |
| Replay | Page reload restored rich response snapshots and current canvas state. Local unsent form drafts reset as documented. |
| Floating window | Docked and floating forms retained the same edits; repeated tooltip-hover/window teardown passed after disabling animation on plugin-owned tooltips. |
| Mobile | At 390×844, all three rendered response surfaces had scrollWidth equal to clientWidth (308 px); native mobile modal had 315 px width with no horizontal overflow. |
| Light mode | Surface background and text matched the active light tokens (`#ecf1fb`, `#1e2947` in the installed theme). |
| Accessibility | Labelled native inputs, checkbox/radio choices, accessible slider name and keyboard ArrowRight input verified. |
| Literal HTML | An img/onerror-shaped string stayed literal text: zero inserted image/script nodes and no execution. |
| API boundaries | Valid choice 200; stale/deleted surface 409; undeclared field 400; missing chat 404; missing CSRF 403. |

## Final installation and replay

- Installed from ZIP through Agent Zero's normal plugin management API.
- Restarted the container, waited for HTTP 200, and verified persisted revision 4
  with the single remaining trip brief. Malformed context input returned 400.
- Disabled via Plugins API: the plugin route returned 403; after reload there
  were no rich surfaces or plugin store, and all five response fallbacks remained
  visible.
- Uninstalled and reinstalled the current ZIP through the management APIs.
  Installation hooks succeeded, the plugin was enabled, and context state survived.
- Opened a fresh browser session at the normal `/` URL (not safe mode). Both test
  chats restored rich content. The latest brief remained revision 4, older views
  retained Earlier version / Removed indicators, and replay did not open the
  canvas. The fresh-session browser console contained no errors or warnings.
- Standalone source, installed runtime files and ZIP contents were compared by
  SHA-256. Runtime configuration, caches, Git internals and local QA output are
  excluded from the ZIP.

Final screenshot: [flight comparison](screenshots/flight-comparison.png).
Additional local QA screenshots are in the standalone repository's ignored
`output/playwright/` directory. Existing test chats are retained for inspection.

## Comparison layout

- The original saved flight response now has equal 280 px card heights and
  exactly matching CTA top and bottom positions despite unequal copy lengths.
- The revised `examples/flights.json` uses content and footer Columns. Rendered
  through the live plugin renderer, both price/footer tops and button tops matched
  exactly. This was a temporary catalog preview; saved chat content was unchanged.
- Cards stacked without horizontal overflow in a 480 px surface and at a
  390×844 viewport. Heights remain content-driven; colors, spacing, fonts and
  borders continue to use the same Agent Zero tokens.
- The eight existing Python checks passed with the revised example.
- [Refined catalog example](screenshots/comparison-layout.png).

## Scope and limits

This verifies the custom catalog on the named runtime and configured model; it
does not establish support for every A2UI catalog, every model, or every browser.
External flight services and booking were deliberately not involved. Images
remain dependent on their source. Unsent form drafts are not durable; saved
surfaces and chat snapshots are. No Agent Zero core files were changed.

## Media previews (0.2.0)

Verified on the same Docker target on 2026-09-09:

- Ten Python tests passed locally and in the installed framework. They include
  media components, bound-source/poster updates, URL and path validation, and
  symlink containment. Node source/routing checks also passed.
- The framework API check covers full responses (200), exact byte ranges (206),
  and unsatisfiable ranges (416). Live browser requests verified these statuses,
  inline disposition, media MIME types, missing files (404), rejected paths and
  non-media files (400), and missing session/CSRF cookies (403).
- A natural request generated Image, Audio, and Video components on the first
  attempt. The image loaded at its original 1254 px width; both four-second media
  clips loaded and played. The image fixture was generated by imagegen during
  the original artwork work; audio/video were deterministic test fixtures.
- Image clicks opened the existing zoom/pan viewer; zoom reached 1.25. Audio and
  video expanded through the native modal shell. Playback and seeking worked;
  expanding paused the inline player, and closing removed the active source.
- Ordinary Markdown media links produced three preview cards automatically.
  Both download links and core path links open the media viewer. Encoded spaces
  in filenames worked. Repeated rendering preserved the same card nodes; text
  file links received no preview or click override.
- An agent update changed the layout to a compact Row while retaining the media.
  Historical choices became disabled, while historical media remained viewable.
- The A2UI canvas loaded and played audio/video, respected light theme tokens,
  and had no horizontal overflow at 637 px. Submitting a media choice sent one
  readable user message, preserved the composer draft, and the agent continued.
  Closing the canvas paused and released its players.
- At 390×844, chat surfaces and automatic media galleries had no horizontal
  overflow. No new UI dependencies or Agent Zero core changes were needed.
- A fresh browser at the normal `/` entry point restored both rich response
  snapshots and automatic attachment cards. Media loaded, players stayed paused,
  and the canvas stayed closed until requested. The expanded viewer worked and
  the fresh browser console had no errors or warnings.

[Media cards](screenshots/media-cards.png). Codec coverage depends on the browser;
these checks exercise PNG, WAV, and H.264/AAC MP4, not every listed codec. They do
not test new image/audio/video provider generation or remote filesystem mounts.

Reference implementation: `keyboardstaff/attachment_preview` at
`aae4c890a5fba3d84d0b49ff6f90493ed7b212f6`, MIT, copyright 2026 Wabifocus.
DeepAPI repository inspection succeeded (request
`7dd3a33e-29eb-49a7-962a-30e27fe100d0`); source attribution is retained in LICENSE.

## Compact instructions (0.2.1)

Shortened directives and catalog notation; kept all 18 components, protocol and
action rules, media routing, layout guidance, and a complete inline example.
The example demonstrates surface creation, text/checkbox bindings, initial data,
and submission. The three full examples under `examples/` are unchanged.

Measured against 0.2.0 using Agent Zero's `cl100k_base` counter:

| Instruction text | Before | After | Saved |
| --- | ---: | ---: | ---: |
| Source Markdown | 1,240 | 862 | 378 (30.5%) |
| Rendered prompt | 1,234 | 856 | 378 (30.6%) |
| Native tool description | 1,280 | 922 | 358 (28.0%) |

Native tool identity and parameter schema are unchanged. Counts exclude request
wrapping and generated UI output; provider tokenization and caching affect billing.

Validation at localhost:32081 used the current Cerebras `gpt-oss-120b` preset:

- The final prompt produced image/audio/video previews, radio choices, a checkbox,
  custom notes, and Continue in one A2UI call, with no warnings in that creation
  turn. All three previews loaded.
- Continue submitted the selected video, true checkbox value, and custom note as
  one user message; the agent acknowledged all three correctly.
- Eleven protocol tests passed, including validation and submission of the exact
  inline prompt example.
- An initial draft without an example was rejected: the model copied an abstract
  `OP` placeholder literally. Intermediate checks also exposed an omitted fallback
  and invented checkbox properties. The final prompt uses a complete example,
  explicit required arguments, and the exact checkbox shape.

This is focused live evidence for the named model, not a guarantee for every
model or task. No model settings, renderer behavior, or protocol validation changed.
