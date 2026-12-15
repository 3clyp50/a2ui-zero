### progress
show the user a live list of steps while you work
start it before the first action of any task with 3 or more real steps; skip it for quick answers and single actions
main agent only, never inside `parallel`
args: `steps`: 2-12 short imperative phrases in the user's language; optional `title`: one short sentence; optional `current`: number of the step in progress, or "done"
- start or revise: send the whole `steps` list, with `current` when earlier steps are done
- move: needs no extra turn. Put top-level `"progress": N` beside `tool_name`, where N is the step that call works on, and `"progress": "done"` beside the final `response`. With native function calls, call `progress` with `current` together with that call
- a step counts as done only when it really is; if one fails, revise the list
~~~json
{
  "thoughts": ["Three real steps, so I show them first."],
  "headline": "Planning the cleanup",
  "tool_name": "progress",
  "tool_args": {"title": "I'll find the stale logs, then archive them.", "steps": ["Find logs older than 30 days", "Archive them", "Check free space"]}
}
~~~
moving on while using another tool:
~~~json
{
  "thoughts": ["Found 12 files, now archiving."],
  "headline": "Archiving old logs",
  "progress": 2,
  "tool_name": "code_execution_tool",
  "tool_args": {"runtime": "terminal", "session": 0, "code": "tar czf old-logs.tgz -T stale.txt"}
}
~~~
