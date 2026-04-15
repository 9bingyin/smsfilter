# smsfilter

一个基于 Bun + TypeScript 的短信过滤服务。

服务接收 IoT 模块通过 HTTP POST 发送的短信 JSON，调用 LLM 判断短信是否需要转发，然后将需要转发的短信推送到 Bark。

## 请求格式

接口：

```http
POST /sms?token=YOUR_WEBHOOK_TOKEN
Content-Type: application/json
```

请求体：

```json
{
  "sender": "发送者号码",
  "message": "短信内容",
  "timestamp": "时间戳"
}
```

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
- 支持 URL 参数 token 鉴权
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
