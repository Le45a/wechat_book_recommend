# 书间一刻

微信小程序书摘原型，包含标准模式和沉浸模式。沉浸模式按心情显示独立默认背景，用户自选图片保存在本地。

## 配置

复制 `.env.example` 作为个人配置记录。`.env` 不提交版本库。微信云开发不会自动读取本地 `.env`：需在云开发控制台把云函数变量逐项配置到函数环境；小程序环境 ID 写入 `app.js` 的 `globalData.envId`；管理后台 Web SDK 环境 ID 放在被忽略的 `admin/admin-config.local.js` 中。

云函数变量：`DEEPSEEK_API_KEY`（仅 generateDaily）、`DEEPSEEK_BASE_URL`、`DEEPSEEK_MODEL`、`ADMIN_OPENID`、`MINIPROGRAM_ENV_VERSION`、`GENERATION_TIMEZONE`、`QUOTE_MAX_CHARS`、`INTERPRETATION_MAX_CHARS`。微信调用者身份由云开发上下文提供。

## 云开发部署

1. 在微信开发者工具开通云开发环境，把环境 ID 配到 `app.js` 的 `envId`。
2. 按 `database/collections.json` 创建三个集合和索引，并配置集合安全规则。
3. 在云开发控制台创建并部署 `quotes`、`favorites`、`generateDaily`、`shareCard` 云函数。云函数根目录为 `cloudfunctions`，依赖 `wx-server-sdk`。
4. 为 `generateDaily` 配置 DeepSeek 密钥、模型和长度变量；将 `ADMIN_OPENID` 配到 `quotes` 与 `generateDaily`。
5. 为 `generateDaily` 创建每天 23:30（Asia/Shanghai）的定时触发器，事件传入 `{"action":"scheduled"}`，生成次日内容。
6. 管理员 OpenID 需通过微信云开发上下文获取后写入变量。不要把管理员身份或密钥写进小程序端。
7. `admin/` 管理页面部署到可信 HTTPS 域名。复制 `admin/admin-config.js` 为被忽略的 `admin/admin-config.local.js` 并填写环境 ID。后台所有写操作都由云函数校验管理员 OpenID。

## 当前实现范围

云函数包含今日/历史查询、收藏切换、管理员列表/修改/撤回/删除、DeepSeek 每日生成和小程序码生成。后台可按日期编辑内容。管理后台 Web SDK 登录初始化需根据你所用 CloudBase 环境补齐后才能实际使用。

DeepSeek 可能生成错误出处或非逐字原文，生成内容标为 `ai_generated`，管理员可编辑或撤回。正式发布前需核对原文和出处。
