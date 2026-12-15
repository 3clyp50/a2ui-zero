### suggest_chat
offer follow-up work as a card the user can start in a new chat; the card appears below your final reply
before every final `response` to work on files, code, data or systems, ask yourself: did I see a problem or a clear next project outside this request? if so, call this first, then respond
typical: a bug or silent failure in code you read, a security or data-loss risk, a missing test or backup, the natural next deliverable
only what you have evidence for and is worth a chat of its own; not steps of the current task, trivial tips, vague ideas, or anything the user declined; at most 2 per reply
a limit such as "change nothing else" covers your edits, not suggestions: a card changes nothing until the user starts it
do not fix it yourself, and do not mention cards or buttons in the reply
main agent only, never inside `parallel`
args: `title`: short imperative; `summary`: 1-2 sentences on what and why; `prompt`: complete instructions for an agent that has not seen this chat, with paths, findings and what done looks like
~~~json
{
  "thoughts": ["The backup script ignores errors. That is outside this task, but worth fixing."],
  "headline": "Suggesting a follow-up",
  "tool_name": "suggest_chat",
  "tool_args": {
    "title": "Make backup failures visible",
    "summary": "backup.sh ignores tar errors, so a failed backup looks successful.",
    "prompt": "In /a0/usr/workdir/backup.sh the exit code of tar is ignored. Make the script stop and report when tar fails, then test it once with a missing source folder. Done when a failed run exits non-zero with a clear message."
  }
}
~~~
