# smsfilter

一个基于 Bun + TypeScript 的短信过滤服务。

服务接收 IoT 模块通过 HTTP POST 发送的短信 JSON，调用 LLM 判断短信是否需要转发，然后将需要转发的短信推送到 Bark。

## 请求格式

接口：

```http
POST /sms?token=YOUR_WEBHOOK_TOKEN
Content-Type: application/json
```

直接提交：

```json
{
  "sender": "发送者号码",
  "message": "短信内容",
  "timestamp": "时间戳"
}
```

VoCat Webhook 也可以打到同一个地址。在 VoCat 里把 Webhook URL 填成 `http://<host>:<port>/sms`，数字签名密钥填 `WEBHOOK_TOKEN`。不填密钥时，把 token 放进 URL：`http://<host>:<port>/sms?token=YOUR_WEBHOOK_TOKEN`。

VoCat 短信请求体：

```json
{
  "event": "sms.received",
  "number": "发送者号码",
  "content": "短信正文",
  "timestamp": "2026-04-15T14:00:00Z",
  "message": "VoCat 渲染后的通知文本"
}
```

分类和转发使用 `number`、`content`、`timestamp`。签名放在 `X-Vocat-Signature: sha256=<hmac-sha256>`，对原始请求体计算，密钥是 `WEBHOOK_TOKEN`。`test`、`call.received`、`automatic_task.completed` 会直接返回成功，不调用分类。

## 返回格式

成功：

```json
{
  "success": true,
  "decision": {
    "is_spam": false,
    "reason": "登录验证码短信，需要转发"
  },
  "forwarded": true,
  "barkUrl": "https://api.day.app/..."
}
```

失败：

```json
{
  "success": false,
  "code": "unauthorized",
  "error": "Unauthorized"
}
```

## 功能

- 支持 `OpenRouter` 和 `OpenAI` 两种 LLM Provider
- 使用结构化 JSON 输出做短信分类
- 支持 Bark 转发
- 支持 URL 参数 token 鉴权，以及 VoCat 的 `X-Vocat-Signature` 签名
- 支持 VoCat `sms.received` Webhook
- 支持统一的 LLM 推理配置

## 环境变量

```env
HOST=0.0.0.0
PORT=3000
WEBHOOK_TOKEN=change-me

LLM_API_KEY=
LLM_PROVIDER=openrouter
LLM_BASE_URL=
LLM_MODEL=openai/gpt-4o-mini
LLM_TIMEOUT_MS=15000
LLM_REASONING_ENABLED=false
LLM_REASONING_LEVEL=medium
LLM_REASONING_MAX_TOKENS=

BARK_BASE_URL=https://api.day.app
BARK_DEVICE_KEY=
BARK_ICON_URL=https://raw.githubusercontent.com/9bingyin/static/main/images/GIKHQE5bAAAQM06.jpg
FORWARD_TIMEOUT_MS=8000
```

说明：

- `LLM_PROVIDER` 支持 `openrouter` 和 `openai`
- `LLM_BASE_URL` 为空时会按 provider 使用默认官方地址
- `is_spam=true` 表示不转发
- `is_spam=false` 表示转发
