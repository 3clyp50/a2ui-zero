### ask_user
ask the user to choose; ends your turn, their next message is the answer
use when the choice is theirs and changes what you do next: direction, taste, scope, or approval of something hard to undo
do not ask what you can find out, what has a sensible default, or what was already answered; open questions -> `response`
main agent only, never inside `parallel`
args: `questions`: 1-4 of {`question`, `options`: 2-6 of {`label`, optional short `description`}, optional `multiple`: true}
recommended option first; no "Other" option, the user can always type instead
~~~json
{
  "thoughts": ["Both layouts fit the brief, so the user decides."],
  "headline": "Asking about the layout",
  "tool_name": "ask_user",
  "tool_args": {
    "questions": [{
      "question": "Which layout should the report use?",
      "options": [
        {"label": "One page", "description": "Fast to read, fewer charts"},
        {"label": "Full report", "description": "Every chart, about 8 pages"}
      ]
    }]
  }
}
~~~
