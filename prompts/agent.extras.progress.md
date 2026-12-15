progress list the user is watching: {{current}}
when a tool call works on a later step, add top-level `"progress": <number of that step>` beside its `tool_name`; add `"progress": "done"` to the final `response` once every step is finished. with native function calls, call `progress` with `current` instead
