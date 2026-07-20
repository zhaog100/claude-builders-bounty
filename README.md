# Claude PR Review Agent

A Claude Code sub-agent that reviews GitHub PR diffs and returns structured Markdown review comments.

## Usage

```bash
# Review a PR by URL
claude-review --pr https://github.com/owner/repo/pull/123

# Review with JSON output
claude-review --pr https://github.com/owner/repo/pull/123 --json

# Review a diff file
claude-review --diff path/to/diff.patch

# Pipe diff from stdin
git diff main...feature | claude-review
```

## Environment Variables

- `ANTHROPIC_API_KEY` — Anthropic API key (required)
- `GITHUB_TOKEN` — GitHub token for fetching PR diffs (required for `--pr`)
- `CLAUDE_MODEL` — Model name (default: `claude-sonnet-4-20250514`)

## Output

### Markdown (default)

```markdown
## PR Review: Fix login bug

**Repository:** owner/repo#123
**Confidence:** High
**Assessment:** positive

### Summary
This PR fixes a critical auth bypass...

### ⚠️ Risks
- Session validation may introduce latency

### 💡 Suggestions
- Add rate limiting to login endpoint
```

### JSON (`--json`)

```json
{
  "summary": "This PR fixes a critical auth bypass...",
  "risks": ["Session validation may introduce latency"],
  "suggestions": ["Add rate limiting"],
  "confidence": "High",
  "files_reviewed": ["src/auth/session.js"],
  "overall_assessment": "positive"
}
```

## GitHub Action

See `.github/workflows/review.yml` for auto-review on every PR.

## License

MIT
