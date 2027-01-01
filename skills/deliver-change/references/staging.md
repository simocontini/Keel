# Staging

- If a push would start a staging pipeline that needs permission, get it first. Never trigger a deployment that nobody authorized, even indirectly.
- `pipeline`: observe the approved preview of the existing PR.
- `ask`: confirm with the user before triggering it.
- Never run a manual deploy. Report the staging result of the exact verified commit.
