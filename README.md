> 2026-10-25 更新：系统不计算或展示任何员工工资、提成、保底或补足。工资由老板自行计算。仅统计员工业绩、营业额和收款方式。

# 按摩店收银管理系统

适合店内 iPad 使用的网页版第一版。第一版需求与临时口径位于 `docs/`。

支持中英文一键切换，在登录页、工作台顶部或「设置 → 语言」中选择，立即生效并在当前浏览器记住。英文使用简单词语，并保留员工业绩、转账等重要中文提示。详见 [中英文切换](docs/中英文切换.md)。

## 已实现

- 门店账号登录：服务端验证、12 小时会话、退出登录、错误提示与登录尝试限流。
- 营业首页：今日营业额、收款分类、在岗技师、剩余计时、待开始订单。
- 员工：只填写姓名添加；无个人密码上班、下班；撤回无订单的误打卡。
- 单项目开单：项目 → 时长 → 技师 → 加价 / 临时改价 → 组合付款。
- 手工登记现金、刷卡、转账，三种合计必须等于实际收费。
- 付款后单独点击开始；按服务端开始时间与预计结束时间计时，到时自动恢复空闲，刷新不重置。
- 日 / 周 / 月 / 半年 / 年报表，含员工每日业绩展开明细。
- 按出勤日独立计算 `max(实际收费业绩 × 50%, $180)`，再汇总。
- 结束营业：统一下班、锁定当天、保留汇总与收据补打。
- 浏览器收据打印，支持组合付款明细及改价说明。
- 服务端 D1 持久化；整数分金额；原子版本检查防止多页面覆盖和重复接单。

## 本地开发

需要 Node.js 22.13+ 与 npm。以下命令在项目根目录下运行：

```sh
npm run install:ci
npm run test
npm run typecheck
npm run build
```

第一次本地运行，依次应用数据库迁移（每个迁移仅一次）：

```sh
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_white_ogun.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_flowery_toad_men.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0002_spooky_magdalene.sql
npm start
```

浏览器访问终端显示的本地地址。若继续开发可运行 `npm run dev`，使用相同的本地数据库。

登录功能需要配置 `SHOP_LOGIN_USERNAME` 与 `SHOP_LOGIN_PASSWORD_HASH`。线上使用 Sites 的运行时密钥；本地开发使用未提交的 `.dev.vars`（构建后预览放在 `dist/server/.dev.vars`）。密码校验格式由 `lib/shop-auth.mjs` 的 `passwordVerifier()` 生成，为带随机盐的 PBKDF2-SHA256 校验值，不是明文密码。不要将真实账号密码或校验值提交到 Git。

## 数据与访问

线上私有网站使用平台店主访问权限，并新增门店账号登录；店内可以共用一台已登录的 iPad，员工打卡不需要个人密码。**门店共用登录不等于店内角色隔离**。独立的老板 / 店长 / 员工身份和改价验证尚待用户确定，当前只适合由获授权的店主监督试用。

登录会话采用 32 字节随机凭证，仅其 SHA-256 摘要保存在数据库。浏览器凭证使用 HttpOnly、SameSite=Strict、线上 Secure 的 Cookie，12 小时后到期；退出时从服务端删除该会话。未登录 / 伪造 / 到期 / 已退出的会话不能读取或修改营业数据。登录接口对每分钟的尝试次数设限。账号密码不存入 localStorage。

正式记录保存于云端数据库，不存入浏览器 localStorage。员工、项目、出勤与订单逐条保存；当次写入以事务和版本号保护。计时状态由持久化时间戳决定，不依赖页面定时器持续运行。断网时暂停写操作，恢复后重新获取数据。线上与本地预览数据库相互独立，本地测试数据不会发布。

第一版读取完整店铺记录以计算报表，后续数据量增大时需增加按日期分页查询。自动备份、恢复演练、订单作废 / 纠错、角色验证和实际打印机测试尚未完成，不能将本次交付视为已完成正式营业验收。

## 暂定口径与边界

详见 [第一版需求](docs/需求说明-v1.md) 和 [临时口径与验收](docs/实现口径与验收.md)。这些是待确认的实现选择，不是用户已经确认的业务规则。

- 时区暂用 Australia/Sydney，币种 AUD。
- 暂用周一至周日、自然月、1–6 月 / 7–12 月、自然年。
- 每单一项目一技师，已付款待开始订单会占用该技师，防止重复安排。
- 改价暂要求说明；权限暂由店主私有访问承担，无独立店内身份验证。
- 跨日开单 / 开始被阻止；有进行中或待开始订单时不能关店。
- 全天班下班后当天不再打卡；已有订单的出勤不能撤回。
- 不实现退款、提前结束、延长时间、作废、历史修改。
- 收据不是税务发票，不包含尚未提供的 ABN / GST 信息。

需求基线日期：2026 年 10 月 18 日。

2026-10-25 收款及营业更新：Cash / Card 一键填入全额，金额仍可编辑及组合付款。主页不再展示营业额和收款汇总，请在 Reports 查看。关店后可重新营业；返回的员工需点击“继续上班”，保留原下班时间及返回时间，所有已保存订单继续计入当天报表。
