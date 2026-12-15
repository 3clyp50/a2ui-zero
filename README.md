# Interactions

Work with Agent Zero, not just read it. Follow its steps as they happen, answer its
questions with a click, and start the follow-up tasks it suggests in a new chat.
When an answer deserves more than text, it can also compose cards, forms and media.

Formerly **a2ui-zero**. Everything it did still works, and existing installs update in place.

![A question with three options and a short description under each](docs/screenshots/question.png)

## Three built-in interactions

**Progress.** For work with several real steps, a live list sits above the goal bar and
the preset and agent selectors. It shows up to six steps, or four on a phone, and scrolls
for the rest. It collapses when the agent finishes or stops, and goes away with your next
message.

![A live list of steps above the preset and agent selectors, with the current step spinning](docs/screenshots/progress.png)

**Questions.** When a choice is yours to make, the agent offers options. One tap
answers a single question; several questions become a short form. You can always type
your own answer instead. Telegram, WhatsApp and email get the same question as a
numbered list.

**Suggested chats.** If the agent notices something worth doing outside your request,
it adds a card below its reply. Nothing starts until you choose:

- **Start chat** starts a new chat in the background with the full instructions already
  sent. You stay where you are. The card becomes a line that links to the new chat and
  says what it is doing: working, waiting for your answer, finished or stopped.
- **Do it here** continues in the current chat.
- **Options** opens a menu with the project, agent profile and model preset for the new
  chat. **Show prompt** reveals the exact prompt that will be sent.

![A suggested chat with its Options menu open above the card](docs/screenshots/suggestion.png)

Chats you start this way sit under the chat they came from in the sidebar. They are full
chats of their own, except that deleting the chat above them deletes them too.

![A chat in the sidebar with three started chats under it](docs/screenshots/nested.png)

## Rich answers

![The flight example rendered in Agent Zero with aligned price and action footers](docs/screenshots/comparison-layout.png)

The agent can also design a view for the occasion. Try:

- “Show two illustrative flight options from Rome to Tokyo as interactive cards.
  Let me choose direct or one stop. Don't book anything.”
- “Give me a visual Kyoto guide with a photograph and choices for what to explore.”
- “Ask me for a destination, interests, date and daily budget in an interactive
  form, then use my answers to plan a day.”
- “Show the generated image, audio, and video together so I can review them.”

Interactions adds presentation, not data: it does not supply flights, photos or
bookings. Choices and forms send ordinary, readable user messages and never run
tools directly.

## Install

Open **Plugins → Add plugin** in Agent Zero and search for **Interactions**, or paste
[this repository's](https://github.com/3clyp50/a2ui-zero) URL. Refresh the page and
start a new chat so the agent receives the new tools. There are no extra packages,
keys, servers or setup steps.

The plugin's ID is still **a2ui_zero**, and it lives in `/a0/usr/plugins/a2ui_zero`.
Keeping the ID is what lets existing installs and saved chats carry on.

Each tool can be switched off separately in an agent's **Tool Access** settings:
`progress`, `ask_user`, `suggest_chat` and `a2ui`.

## How the built-in cards work

The agent sends only the content, such as a question and its options. The plugin
turns it into a fixed A2UI layout, so a question takes the model about a sixth as much
text as composing the layout itself, and always looks the same.

- `progress` takes `steps`, and optionally `title` and `current`. To avoid an extra
  model turn for every step, the agent adds `"progress": N` beside its next tool call.
- `ask_user` takes `questions`, each with 2–6 `options`, and ends the turn. Any reply
  closes the question.
- `suggest_chat` takes `title`, `summary` and `prompt`. Up to three cards stay in a chat.
  Started ones make room for new ones first, then the oldest.
- Only the chat's main agent uses them. Subordinates return questions to their superior.
- Starting a chat, running a suggestion and opening Options are reserved for these
  built-in cards. A layout the agent composes itself cannot use them.
- A started chat is named after its card. It uses Agent Zero's own parent link, so it also
  moves between projects with the chat above it. The main agent never treats it as one of
  its subordinates.
- A started chat counts as finished only when its turn reached the end. One that was
  stopped or failed says so.
- Projects, agents and presets are loaded from Agent Zero when you open **Options**.
  They are never sent to the model or saved with the card.

### Add a row to the Options menu

Any plugin can add rows with a script in `extensions/webui/a2ui_chat_options/`:

```javascript
export default function ({ options, contextId, prompt }) {
  options.push({
    id: "quiet",
    label: "Run quietly",
    value: false,
    apply: (newContextId, value) => value && muteChat(newContextId),
  });
}
```

- A true/false `value` draws a switch.
- `choices: [{ key, label }]` draws a list, and `value` holds the chosen key.
- `control` takes a DOM element of your own.
- `apply` runs after the new chat exists and before its first message. If it throws, the
  new chat is removed and the card stays open.

`options` already holds the built-in rows, so a script can also reorder, change or remove
them. The menu scrolls if it outgrows the screen.

## A2UI support

The plugin consumes real **A2UI v0.9.1** envelopes with the custom catalog
`urn:a2ui-zero:catalog:1`. The catalog is supplied locally, never fetched from an
agent-provided URL. Its schema is in [schema/catalog.json](schema/catalog.json).

| Purpose | Components |
| --- | --- |
| Layout | Column, Row, List, Card, Divider |
| Content | Text, Image, Icon, Link, Steps |
| Media | Audio, Video |
| Choices | Button, ChoicePicker |
| Forms | TextField, CheckBox, DateTimeInput, Slider |

Colors, typography, spacing, borders, focus rings and controls inherit Agent
Zero's design tokens, including light mode.
Rich views and media previews sit inside the response body, above its normal
actions, and follow its Show more / Show less controls. Surfaces and cards have
no decorative frame or background. Surface titles are accessibility labels;
use a Text component when the answer needs a visible heading. The built-in question and
suggestion cards stay fully visible while they are open.

Comparison cards stretch evenly within a Row and stack when the available width
gets narrow. Use a Column inside each Card, ending with a Button or a Column/Row
of summary details and actions; that footer anchors to the bottom automatically.
This keeps prices and choices aligned without fixed heights or clipped text.

The examples are authoring references, not fixed workflows. The agent composes
and updates these components at runtime. A questionnaire can combine several
radio or checkbox groups with separate text fields for custom answers, then
submit them together. Conditional fields require an agent update; choosing
"Other" does not automatically reveal a text field.

## Media previews

![Generated image, audio, and video cards in Agent Zero](docs/screenshots/media-cards.png)

Images, audio, and video play directly in rich chat cards, including files created
by generation tools. Image cards open Agent Zero's existing zoom/pan viewer.
Audio and video use native playback controls and can expand in the native modal
shell.

Ordinary assistant replies containing media file links receive inline preview
cards automatically, without another model call. Existing Markdown images keep
their native preview and image viewer. Text, scripts, and code retain their
existing file and Editor behavior.

- `Image`: `url`, `alt`; optional `caption` and `fit` (`contain` or `cover`).
- `Audio`: `url`, `title`; optional `caption`.
- `Video`: `url`, `title`; optional `caption` and `poster` (an image source).

Sources may be HTTP(S) URLs or existing files inside `/a0`, such as
`/a0/usr/workdir/output.mp4`, `file:///a0/usr/uploads/recording.wav`, or
`img:///a0/usr/workdir/generated.png`. Standard Agent Zero image/download links
are also recognized. URL and poster fields support data-model bindings.
Use actual output paths from tools; the plugin does not generate media itself.

Local files stream through an authenticated, media-only endpoint with byte-range
support for seeking. Files outside `/a0`, including escaping symlinks, are rejected.
Playback starts only on user interaction; opening an expanded player pauses its
inline counterpart, and closing it releases playback.

Recognized formats: JPEG, PNG/APNG, GIF, BMP, WebP, AVIF, SVG/SVGZ, ICO;
MP4, WebM, OGV, MOV; MP3, WAV, FLAC, AAC, M4A, OGG, and Opus. OGG defaults to
audio; use an explicit `Video` component for an Ogg video. Playback depends on
the browser's codecs; unsupported files keep an original-file link. No transcoder,
external player, autoplay, HTML, PDF, or code preview is added.

## The `a2ui` tool

`a2ui` accepts `action: "show"`, a plain-text fallback `text`, and `messages`.
Optional argument: `title`. `show` completes the turn. `action: "inspect"` reads this
chat's current surface state without ending the turn.

Supported messages: `createSurface`, `updateComponents`, `updateDataModel`, and
`deleteSurface`. Use one `root` component per surface. Create a surface once;
later messages can replace components by ID or replace/delete data at a JSON
Pointer. Forward component references render when their definitions arrive.

Complete tool arguments:
[flight comparison](examples/flights.json), [place guide](examples/place-guide.json),
[trip brief](examples/trip-brief.json).

`Button.action.event` uses `name: "user_message"` and
`context: {"message": "The user's readable request"}`. Its message is shown in
the button tooltip. Local form edits update bound text immediately. Submitting
validates against the saved component definitions and current revision, then
uses Agent Zero's normal send/queue behavior. The composer draft and attachments
are preserved; a choice never moves to a different chat.

## Persistence and boundaries

- Current surfaces live in Agent Zero's persisted chat context; response logs
  retain snapshots for history replay and exported chats. Older chat responses
  remain historical snapshots; stale choices
  are rejected. Deletion removes the current surface, preserving the transcript.
- Local form edits stay in the current chat while mounted. They are discarded
  on a new server revision, chat switch or page reload. Submit them
  before leaving if the agent should remember them.
- Form values enter ordinary chat messages. There is no password/secret input
  component or private credential handoff to terminal tools; do not use these
  forms to collect credentials.
- Supports this custom catalog, not the entire upstream Basic Catalog. Static
  child references and JSON Pointer bindings are supported; template child lists,
  arbitrary client functions, custom themes, HTML, scripts and iframes are not.
  `sendDataModel` metadata is not used: this transport sends the visible form
  fields as a normal user message. Input bindings must use distinct leaf paths.
- Updates stream through Agent Zero's existing log synchronization after each
  completed tool call. Partial JSON tokens are not rendered.
- Up to 16 surfaces / 500 KB state per chat, 160 component definitions per
  surface, 512 expanded nodes, 24 nesting levels, and 4,000 characters per value.
- Media accepts the sources described above; ordinary Link components accept
  HTTP(S) URLs plus plugin-owned assets. External media is fetched by the browser;
  images use no referrer. Text remains selectable plain text;
  the normal response fallback can still use Agent Zero Markdown.
- Disable/remove through Plugins. Hooks create no external files or processes and
  never alter shared dependencies. Saved chat snapshots remain; the readable
  fallback continues to work without this plugin.

Since 0.3.0, all A2UI views appear in chat. There is no canvas panel or launch
control. Older saved views also render in chat; their obsolete canvas controls
are ignored. The removed `CanvasPanel`, `placement`, and `open_in_canvas` options
are rejected in new tool calls.

## Development

Use the existing Agent Zero environment:

```bash
conda run --no-capture-output -n a0 python -m unittest discover -s tests -v
node tests/renderer.test.mjs
```

`tests/test_templates.py` covers the built-in cards. It needs the framework, so it is
skipped outside an installed copy; inside the container, run:

```bash
cd /a0 && python -m unittest discover -s usr/plugins/a2ui_zero/tests
```

With the installed WebUI open on a test chat, run the DOM regression through
Playwright CLI: `playwright-cli run-code --filename tests/chat-rendering.browser.js`.
It checks response containment, action ordering, repeat rendering, fallback
visibility, unframed styling, the progress strip's place, the Options menu and the
built-in cards without submitting a message.

For the streaming API check, run inside the installed Agent Zero framework:

```bash
cd /a0/usr/plugins/a2ui_zero
PYTHONPATH=/a0 /opt/venv-a0/bin/python tests/check_media_api.py
```

See the [implementation plan](docs/PLAN.md), [verification report](docs/VERIFICATION.md),
and [artwork provenance](docs/ARTWORK.md). Plugin code is MIT licensed; the two
upstream A2UI schemas retain their Apache 2.0 license and attribution in
[schema/NOTICE.md](schema/NOTICE.md).

Media preview coverage and inline file-serving approach are adapted from
[keyboardstaff/attachment_preview](https://github.com/keyboardstaff/attachment_preview)
by **Wabifocus (keyboardstaff)**, MIT licensed. Attribution is retained in the
root [LICENSE](LICENSE); the reference revision is
`aae4c890a5fba3d84d0b49ff6f90493ed7b212f6`.
