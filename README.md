# SF6 Data Hub

一个街霸 6 信息聚合应用，包含以下能力：

- 查看每个角色的招式帧数，并附带 GIF 演示
- 查看每个角色常用连段
- 查看最新版本更新（优先远程抓取，失败则回退本地数据）
- 接入 Liquipedia 获取赛事信息（失败自动回退本地数据）
- 通过用户码查询段位和 LP（支持接入私有 provider）

## 技术栈

- Node.js 18+
- Express
- 原生 HTML/CSS/JS（单页）

## 启动

```bash
npm install
npm run start
```

默认启动地址：`http://localhost:3000`

## 从卡普空官网同步全角色帧数

项目内置了全角色元数据（当前 27 名角色），并支持一键从官方页面同步：

```bash
npm run sync:frames
```

该命令会抓取：

- `https://www.streetfighter.com/6/en-uk/character/<角色>/frame`

由于部分环境会被 CloudFront 拦截，脚本默认通过只读镜像通道抓取官方页面内容后解析。
同步结果会写入：

- `server/data/characters.json`

## 环境变量

参考 `.env.example`：

- `PORT`：服务端口
- `LIQUIPEDIA_APP_NAME`：请求 Liquipedia 时的 User-Agent
- `LIQUIPEDIA_API_TOKEN`：可选，若你有 Liquipedia API token 可填入
- `BUCKLER_API_BASE_URL`：可选，你自己的玩家数据桥接 API
- `BUCKLER_API_TOKEN`：可选，桥接 API 的鉴权 token

## API 说明

- `GET /api/characters` 角色列表
- `GET /api/characters/:id/frame-data` 角色帧数
- `GET /api/characters/:id/combos` 角色连段
- `GET /api/patch-notes/latest` 最新版本信息
- `GET /api/tournaments/latest` 最新赛事信息
- `GET /api/players/:code/rank` 用户码段位查询

## 关于真实数据源

1. 帧数：由 `scripts/sync-capcom-frame-data.js` 从 CAPCOM 官方角色 frame 页面同步。
2. 连段：当前为示例占位，可继续扩展为全角色实战连段。
3. 版本更新：默认读取 SuperCombo 的 SF6 页面 wikitext（仅取最新一条）。
4. Liquipedia：调用 `streetfighter` wiki 搜索接口抽取最新赛事条目。
5. 玩家码查询：
   - 若配置 `BUCKLER_API_BASE_URL`，优先调用你的桥接服务
   - 否则使用本地示例数据

## 注意

- 官方页面文本结构会随版本调整，解析脚本已做容错，但建议同步后抽查关键角色。
- 赛事和版本更新接口若网络受限会自动降级到本地回退数据，前端会标注“回退数据”。

