# bodu-web · 帛度统一会员中台工作台前端

> **星垣 · 天市经营域（`tianshi`）**
> 帛度（`bodu`）统一会员中台后台配置与运营管理微前端应用。

## 核心能力

- **会员套餐与权益矩阵（`/plans`）**：按会员体系（产品订阅、开放接口计量、团队席位、积分权益卡等）隔离管理多类型会员套餐、动态权益项字典及跨等级「权益项 × 套餐」内联配置矩阵。
- **会员订阅与发放（`/subscriptions`）**：基于统一 `WorkspaceList` + `WorkspaceTable` 检索跨体系订阅流水，支持运营人工赋权与顺延。
- **额度钱包与流水账本（`/quotas`）**：基于统一 `WorkspaceList` + `WorkspaceTable` 管理各会员体系配额科目的双桶余额与幂等流水账本。
- **会员经营概览（`/overview`）**：跨会员体系订阅规模、配额消耗指标与套餐分布列表。

## 本地验证

```bash
npm ci
npm run lint
npm run typecheck
npm test
npm run build
```
