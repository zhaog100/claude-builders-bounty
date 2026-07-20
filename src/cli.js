#!/usr/bin/env node
/**
 * claude-review — PR Review Agent powered by Claude
 * 
 * Usage:
 *   claude-review --pr https://github.com/owner/repo/pull/123
 *   claude-review --diff < diff.patch
 *   cat diff.patch | claude-review --json
 */

const { Anthropic } = require("@anthropic-ai/sdk");
const https = require("https");
const http = require("http");
const fs = require("fs");

const MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-4-20250514";
const MAX_TOKENS = 4096;

function parseArgs(argv) {
  const args = argv.slice(2);
  const config = {
    prUrl: null,
    diffFile: null,
    json: false,
    token: process.env.GITHUB_TOKEN || "",
    apiKey: process.env.ANTHROPIC_API_KEY || "",
  };
  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case "--pr": config.prUrl = args[++i]; break;
      case "--diff": config.diffFile = args[++i]; break;
      case "--json": config.json = true; break;
      case "--token": config.token = args[++i]; break;
      case "--api-key": config.apiKey = args[++i]; break;
      case "--help": case "-h": printHelp(); process.exit(0);
    }
  }
  return config;
}

function printHelp() {
  console.log(`
claude-review — PR Review Agent powered by Claude

Usage:
  claude-review --pr <url> [--json] [--token <gh-token>]
  claude-review --diff <file> [--json]
  cat diff.patch | claude-review

Options:
  --pr        GitHub PR URL
  --diff      Path to unified diff file
  --json      Output raw JSON
  --token     GitHub token (or GITHUB_TOKEN env)
  --api-key   Anthropic API key (or ANTHROPIC_API_KEY env)
`);
}

function fetch(url, options = {}) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const lib = parsed.protocol === "https:" ? https : http;
    const req = lib.request({
      hostname: parsed.hostname, port: parsed.port,
      path: parsed.pathname + parsed.search,
      method: options.method || "GET", headers: options.headers || {},
    }, (res) => {
      let data = "";
      res.on("data", (c) => data += c);
      res.on("end", () => resolve({ status: res.statusCode, body: data }));
    });
    req.on("error", reject);
    if (options.body) req.write(options.body);
    req.end();
  });
}

async function getPRDiff(prUrl, token) {
  const match = prUrl.match(/github\.com\/([^/]+)\/([^/]+)\/pull\/(\d+)/);
  if (!match) throw new Error("Invalid PR URL");
  const [, owner, repo, prNum] = match;
  const resp = await fetch(`https://api.github.com/repos/${owner}/${repo}/pulls/${prNum}`, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "User-Agent": "claude-review/1.0",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (resp.status >= 400) throw new Error(`GitHub API error ${resp.status}`);
  const pr = JSON.parse(resp.body);
  const patchResp = await fetch(pr.patch_url);
  const diff = resp.status >= 400 ? "" : patchResp.body;
  return {
    owner, repo, number: prNum, title: pr.title, body: pr.body || "",
    html_url: pr.html_url, user: pr.user?.login,
    additions: pr.additions, deletions: pr.deletions, changed_files: pr.changed_files,
    diff,
  };
}

const REVIEW_PROMPT = `You are an expert code reviewer. Analyze the following PR diff and provide a structured review.

Focus on correctness, security, performance, maintainability, and edge cases.
Be specific: reference file paths and line numbers when possible.
Keep summary concise (2-3 sentences). Rate confidence honestly.

Return valid JSON only:
{
  "summary": "2-3 sentence overview of what this PR does",
  "risks": ["risk 1"],
  "suggestions": ["improvement 1"],
  "confidence": "Low|Medium|High",
  "files_reviewed": ["file1.ext"],
  "overall_assessment": "positive|neutral|concerning"
}

## PR Diff:

${DIFF_PLACEHOLDER}`;

async function analyzeWithClaude(diff, token) {
  const client = new Anthropic({ apiKey: token });
  const response = await client.messages.create({
    model: MODEL, max_tokens: MAX_TOKENS,
    messages: [{ role: "user", content: REVIEW_PROMPT.replace("${DIFF_PLACEHOLDER}", diff) }],
  });
  const text = response.content[0].text;
  const jsonMatch = text.match(/```json\s*([\s\S]*?)\s*```/) || text.match(/({[\s\S]*})/);
  if (!jsonMatch) throw new Error("Failed to parse Claude response as JSON");
  return JSON.parse(jsonMatch[1]);
}

function formatMarkdown(review, pr) {
  const lines = [];
  lines.push(`## PR Review: ${pr.title}`);
  lines.push("");
  lines.push(`**Repository:** ${pr.owner}/${pr.repo}#${pr.number}`);
  lines.push(`**Author:** @${pr.user}`);
  lines.push(`**Changes:** ${pr.changed_files ?? "?"} files, +${pr.additions ?? "?"}/-${pr.deletions ?? "?"}`);
  lines.push(`**Confidence:** ${review.confidence}`);
  lines.push(`**Assessment:** ${review.overall_assessment}`);
  lines.push("");
  lines.push("### Summary");
  lines.push(review.summary);
  lines.push("");
  if (review.risks.length > 0) {
    lines.push("### ⚠️ Risks");
    review.risks.forEach((r) => lines.push(`- ${r}`));
    lines.push("");
  }
  if (review.suggestions.length > 0) {
    lines.push("### 💡 Suggestions");
    review.suggestions.forEach((s) => lines.push(`- ${s}`));
    lines.push("");
  }
  lines.push("### Files Reviewed");
  review.files_reviewed.forEach((f) => lines.push(`- \`${f}\``));
  lines.push("");
  lines.push("---");
  lines.push("_Generated by [claude-review](https://github.com/claude-builders-bounty/claude-builders-bounty/issues/4) using Claude Sonnet_");
  return lines.join("\n");
}

async function main() {
  const config = parseArgs(process.argv);
  if (!config.apiKey) {
    console.error("Error: Set ANTHROPIC_API_KEY or use --api-key");
    process.exit(1);
  }
  let diff = "";
  let prInfo = null;
  try {
    if (config.prUrl) {
      if (!config.token) {
        console.error("Error: Set GITHUB_TOKEN or use --token for --pr");
        process.exit(1);
      }
      prInfo = await getPRDiff(config.prUrl, config.token);
      diff = prInfo.diff;
    } else if (config.diffFile) {
      diff = fs.readFileSync(config.diffFile, "utf-8");
    } else {
      const chunks = [];
      for await (const chunk of process.stdin) chunks.push(chunk);
      diff = Buffer.concat(chunks).toString("utf-8");
    }
    if (!diff.trim()) {
      console.error("Error: No diff provided. Use --pr, --diff, or pipe to stdin.");
      process.exit(1);
    }
    const review = await analyzeWithClaude(diff, config.apiKey);
    if (config.json) {
      console.log(JSON.stringify(review, null, 2));
    } else {
      console.log(formatMarkdown(review, prInfo || {
        title: "Piped Diff", owner: "unknown", repo: "unknown", number: "?",
        user: "unknown", changed_files: null, additions: null, deletions: null,
      }));
    }
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }
}

main();
