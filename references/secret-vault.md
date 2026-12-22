# 全局凭据库参考（`tds-secret` = `gopass` + `age`）

面向 TalexDreamSoul 个人与 AI Agent 的**零订阅、本机加密、不回显明文**统一凭据底座。

## 为什么用 `tds-secret`

- **零订阅无云锁定**：底层是 `gopass` + `age`（现代 X25519 + ChaCha20-Poly1305 加密，告别 GPG 繁琐配置）。
- **防上下文泄漏**：AI Agent 通过 `tds-secret ls` / `has` 发现有哪些凭据，用 `tds-secret exec` 把密钥直接注入单次子进程环境变量，**全程不把明文打印进对话、日志或仓库**。
- **跨终端复用**：单文件脚本 [`scripts/tds-secret`](../scripts/tds-secret) 安装到 `~/.local/bin/tds-secret`，所有 Agent / Shell 会话通用。

## 安装与初始化

```bash
brew install gopass age
install -m 0755 ~/.pi/agent/skills/tds.skill/scripts/tds-secret ~/.local/bin/tds-secret
tds-secret init
tds-secret doctor
```

> 密钥文件位于 `~/.config/gopass/age/identities`（权限 `0600`），密文库位于 `~/.local/share/gopass/stores/root`。**严禁**把 `identities` 提交到任何 Git 仓库；如需多机同步，可将 `stores/root` 推到私有 Git 仓库，并单独安全备份 `identities` 文件。

## 命令速查

| 命令 | 用途 | AI Agent 可用？ |
|---|---|---|
| `tds-secret ls [prefix]` | 仅列出凭据路径，不输出值 | ✅ 推荐 |
| `tds-secret has <path>` | 判断凭据是否存在（返回码 0/1） | ✅ 推荐 |
| `tds-secret exec -e VAR=path -- <cmd>` | 注入环境变量执行单次命令 | ✅ 推荐 |
| `tds-secret set <path>` | 从 stdin 或隐藏输入写入密文 | ⚠️ 仅写入非对话来源/用户授权凭据 |
| `tds-secret get <path>` | 输出明文值 | ❌ **严禁 Agent 用来打印明文进上下文** |
| `tds-secret rm <path>` | 删除条目 | ⚠️ 需明确授权 |

### 典型用法

```bash
# 写入（通过管道或交互提示，不进命令行参数历史）
printf '%s' "$MY_TOKEN" | tds-secret set api/cloudflare/api-token

# 列出可用凭据
tds-secret ls cloud/

# 注入单次进程（注意用单引号包住 sh -c，避免外层 shell 提前展开）
tds-secret exec \
  -e TENCENTCLOUD_SECRET_ID=cloud/tencent/main/secret-id \
  -e TENCENTCLOUD_SECRET_KEY=cloud/tencent/main/secret-key \
  -- sh -c 'tccli cvm DescribeInstances --Region ap-siliconvalley'
```

## 命名空间约定

保持路径扁平可读，让 Agent 第一眼就能猜中或 `ls` 找到：

- `cloud/<provider>/<account>/<key>`：云厂商凭据（如 `cloud/tencent/main/secret-id`、`cloud/cloudflare/main/api-token`）
- `api/<service>/<key>`：第三方 API 密钥（如 `api/github/pat`、`api/openai/key`）
- `relay/<service>/<node>`：自建基础设施密钥（如 `relay/kuku/dmit-key`、`relay/kuku/gg-key`）
- `ssh/<host>/<key>`：主机口令或补充凭据

## 安全红线

1. **禁止明文回显**：Agent 调用 `tds-secret exec` 时，子命令不得 `echo`/`printenv`/`set -x` 泄露注入的变量。
2. **禁止裸查 `get`**：不要执行 `tds-secret get <path>` 直接看明文；若某工具只认文件参数，用临时 `0600` 文件并在命令退出时 `trap 'rm -f ...' EXIT` 立即销毁。
3. **缺凭据时的降级顺序**：先 `tds-secret ls` 查本地库 → 没有且目标有网页控制台时直接用 `ego-browser` 借登录态操作 → 仍需用户输入时才通过安全密文卡片（如 `request_secret`）索取并征得同意后存入 `tds-secret`。
