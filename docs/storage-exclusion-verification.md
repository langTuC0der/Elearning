# T01.4 — Storage exclusion verification (assignment submissions)

**Date:** 2026-07-14  
**Scope:** Confirm assignment submissions remain **link-only** with no Storage upload path.

## Checks performed

| Check | Result |
|---|---|
| Init migration creates no `storage.buckets` for submissions | Pass — comment block only in `20260714000001_init_schema.sql` |
| `submissions` has no `file_paths` / `content_text` | Pass |
| App UI has no file input for assignment submit | Pass — `SubmitForm` is URL + note only |
| Server action accepts only URL/note | Pass — `submitAssignment` Zod schema |
| No signed-URL download for submission files | Pass — none in codebase |
| Unrelated future Storage (DOCX/PPTX materials) | Isolated — not implemented; must use separate buckets if added later |

## Grep targets (repeatable)

```text
file_paths
content_text
storage.from
createSignedUrl
type="file"
assignment-submission
```

Expected for submission flow: **no matches** that enable file upload of student work.

## Acceptance

- [x] No assignment submission upload endpoint/component/policy
- [x] Link-only model preserved
- [x] D-05 greenfield: no legacy file cleanup job
