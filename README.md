# bodu-web · 帛度运营工作台前端

> **星垣 · 天市经营域（`tianshi`）**
> 帛度（`bodu`）会员套餐、客户订阅与 AI 配额账本运营管理微前端应用。

## 核心能力

- **会员套餐与权益矩阵（`/plans`）**：维护 `Free` / `Pro` / `Scholar` 等套餐等级、功能开关、在线设备数上限与月度周期配额模板。
- **客户订阅与手工赋权（`/subscriptions`）**：检索 C 端客户当前有效会员等级与到期时间，支持运营人工赠送/延期会员订阅。
- **配额钱包与流水账本（`/quotas`）**：查看客户周期额度与永久额度余额、补发永久加油包积分、追溯每一笔发放与消耗幂等流水。
- **微前端与天枢多语言融合**：基于 React 19 + TypeScript + Ant Design + `@stellar-enclosure/stellar-enclosure-web-shared`，接入星垣 Portal 工作台与天枢（`tianshu`）多语言能力（`zh-CN` / `en-US`）。

## 本地开发与验证

```bash
npm ci
npm run lint
npm run typecheck
npm test
npm run build
```
