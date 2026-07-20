# GitHub Weekly Dev Summary with Claude 🤖📊

一个 n8n 工作流，每周五自动从 GitHub API 获取本周仓库活动数据（提交、关闭的 Issue、合并的 PR），调用 Claude API 生成叙述性开发总结，并通过邮件/Discord/Slack 分发。

## 快速上手（5 步）

### 1. 导入工作流

在 n8n 中点击 **Import from File**，选择 `github-weekly-summary.json`。

### 2. 配置 GitHub 凭证

在 `Fetch Commits`、`Fetch Closed Issues`、`Fetch Merged PRs` 三个节点上配置 GitHub API 凭证：
- 创建一个 Personal Access Token（需要 `repo` 权限）
- 在 n8n 中添加 GitHub API Credential

### 3. 配置 OpenAI/Claude 凭证

在 `Generate Summary with Claude` 节点上配置 OpenAI API 凭证：
- 使用 Anthropic API Key（通过 OpenAI 兼容端点）
- 模型已设置为 `claude-sonnet-4-20250514`

### 4. 修改仓库地址

编辑 `Calculate Date Range` 节点中的代码，将 `owner/repo` 替换为你的仓库：

```javascript
return {
  repo: 'your-username/your-repo',  // ← 改这里
  ...
};
```

### 5. 配置分发渠道

编辑 `Config` 节点的代码，设置你需要的通知方式：

```javascript
return {
  email: 'dev-team@example.com',           // 邮件收件人
  discordChannel: '#dev-updates',          // Discord 频道
  slackChannel: 'C000000000',              // Slack Channel ID
  slackTeam: '',                           // Slack Team
  language: '中文'                          // 输出语言：中文/English
};
```

## 工作流结构

```
Weekly Trigger (每周五)
    ↓
Calculate Date Range (计算上周时间范围)
    ↓
┌─────────────────────────────────┐
│ Fetch Commits (GitHub API)      │
│ Fetch Closed Issues (GitHub API)│
│ Fetch Merged PRs (GitHub API)   │
└─────────────────────────────────┘
    ↓
Process Data (合并 & 格式化数据)
    ↓
Generate Summary with Claude (调用 Claude Sonnet 生成叙述总结)
    ↓
┌──────────┬──────────┬──────────┐
│ Email    │ Discord  │ Slack    │
│ (可选)   │ (可选)   │ (可选)   │
└──────────┴──────────┴──────────┘
```

## 配置变量

| 变量 | 说明 | 默认值 |
|------|------|--------|
| `email` | 邮件收件人 | `dev-team@example.com` |
| `discordChannel` | Discord 频道 | `#dev-updates` |
| `slackChannel` | Slack Channel ID | - |
| `slackTeam` | Slack Team | - |
| `language` | 总结语言 | `中文` |

## 输出示例

```markdown
## 📊 本周开发总结 — my-org/my-project

本周是项目里程碑式的一周！我们共完成了 **23 次提交**，**5 个 Issue 关闭**，
以及 **3 个重要 PR 合并**。

### 主要进展

张三在认证模块上取得了突破性进展...
李四修复了长期存在的数据库连接泄漏问题...

### 关键贡献者

- 张三：8 次提交
- 李四：6 次提交
- 王五：4 次提交

### 下周展望

建议继续推进...
```

## 测试

在 n8n 中手动触发工作流，检查：
1. GitHub API 调用是否正常返回数据
2. Claude 生成的总结是否符合预期
3. 邮件/Discord/Slack 是否正常发送

## 文件结构

```
github-weekly-summary/
├── github-weekly-summary.json  # n8n 工作流（可导入）
├── README.md                   # 本文件
└── test-output/                # 测试输出示例
    └── sample-summary.md
```

## License

MIT
