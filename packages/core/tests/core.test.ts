/*
 * 订阅簿 · 逻辑层测试
 * 跑法：node --test tests/
 */
// @ts-nocheck -- ported from the v0.9 prototype test suite; tightening types is tracked separately.
import { test } from 'vitest';
import assert from 'node:assert/strict';
import * as L from '../src/index';

const CNY = L.CURRENCIES;

/* ---------------- 日期 ---------------- */

test('parseISO 只认真实存在的日期', () => {
  assert.equal(L.parseISO('2026-02-30'), null);
  assert.equal(L.parseISO('2026-13-01'), null);
  assert.equal(L.parseISO('2026-2-1'), null);
  assert.equal(L.parseISO(''), null);
  assert.equal(L.isoOf(L.parseISO('2026-11-29')), '2026-11-29');
});

test('daysUntil 跨月、跨年、闰年都对', () => {
  assert.equal(L.daysUntil('2026-12-01', '2026-11-29'), 2);
  assert.equal(L.daysUntil('2026-11-29', '2026-11-29'), 0);
  assert.equal(L.daysUntil('2026-11-27', '2026-11-29'), -2);
  assert.equal(L.daysUntil('2027-01-01', '2026-12-31'), 1);
  assert.equal(L.daysUntil('2028-03-01', '2028-02-28'), 2); // 2028 是闰年
  assert.equal(L.daysUntil('2026-03-01', '2026-02-28'), 1);
});

test('addMonthsISO 月底夹紧', () => {
  assert.equal(L.addMonthsISO('2026-01-31', 1), '2026-02-28');
  assert.equal(L.addMonthsISO('2028-01-31', 1), '2028-02-29');
  assert.equal(L.addMonthsISO('2026-12-31', 2), '2027-02-28');
  assert.equal(L.addMonthsISO('2026-03-31', 1), '2026-04-30');
  assert.equal(L.addMonthsISO('2026-11-29', 12), '2027-11-29');
});

test('addMonthsAnchored 保住最初的几号', () => {
  assert.equal(L.addMonthsAnchored('2026-02-28', 1, 31), '2026-03-31');
  assert.equal(L.addMonthsAnchored('2027-02-28', 1, 31), '2027-03-31');
  assert.equal(L.addMonthsAnchored('2026-04-30', 1, 31), '2026-05-31');
  assert.equal(L.addMonthsAnchored('2026-02-28', 1, 30), '2026-03-30');
});

/* ---------------- 周期与折算 ---------------- */

test('monthlyCNY：月/季/半年/年/周/自定义', () => {
  const s = (cycle, price, extra = {}) => ({ cycle, price, currency: 'CNY', customDays: null, ...extra });
  assert.equal(L.monthlyCNY(s('monthly', 30), CNY), 30);
  assert.equal(L.monthlyCNY(s('quarterly', 90), CNY), 30);
  assert.equal(L.monthlyCNY(s('semiannual', 180), CNY), 30);
  assert.equal(L.monthlyCNY(s('yearly', 360), CNY), 30);
  assert.equal(L.round2(L.monthlyCNY(s('weekly', 7), CNY)), 30.44);
  assert.equal(L.round2(L.monthlyCNY(s('custom', 90, { customDays: 45 }), CNY)), 60.88);
  assert.equal(L.round2(L.monthlyCNY({ cycle: 'monthly', price: 20, currency: 'USD' }, CNY)), 143);
});

test('yearlyCNY：月付 ×12、周付按 365.25 天', () => {
  const s = (cycle, price, extra = {}) => ({ cycle, price, currency: 'CNY', customDays: null, ...extra });
  assert.equal(L.yearlyCNY(s('monthly', 10), CNY), 120);
  assert.equal(L.yearlyCNY(s('quarterly', 30), CNY), 120);
  assert.equal(L.yearlyCNY(s('semiannual', 60), CNY), 120);
  assert.equal(L.yearlyCNY(s('yearly', 120), CNY), 120);
  assert.equal(L.yearlyCNY(s('weekly', 7), CNY), 365.25);
  assert.equal(L.yearlyCNY(s('custom', 365, { customDays: 365 }), CNY), 365.25);
});

test('币种折算：USD / HKD / JPY', () => {
  const usd = { cycle: 'monthly', price: 10, currency: 'USD' };
  assert.equal(L.round2(L.monthlyCNY(usd, CNY)), 71.5);
  const hkd = { cycle: 'monthly', price: 100, currency: 'HKD' };
  assert.equal(L.round2(L.monthlyCNY(hkd, CNY)), 92);
  const jpy = { cycle: 'monthly', price: 1000, currency: 'JPY' };
  assert.equal(L.round2(L.monthlyCNY(jpy, CNY)), 48);
});

test('周期标签', () => {
  assert.equal(L.cycleLabel({ cycle: 'monthly' }), '每月');
  assert.equal(L.cycleLabel({ cycle: 'yearly' }), '每年');
  assert.equal(L.cycleLabel({ cycle: 'custom', customDays: 45 }), '每 45 天');
});

/* ---------------- 续费推进 ---------------- */

test('advanceRenewal：未来日期只推一期，过期日期推到今天之后', () => {
  const monthly = { cycle: 'monthly', customDays: null, anchorDay: 20, nextDate: '2026-12-20' };
  assert.equal(L.advanceRenewal(monthly, '2026-11-29'), '2027-01-20');

  const overdue = { cycle: 'monthly', customDays: null, anchorDay: 15, nextDate: '2026-09-15' };
  assert.equal(L.advanceRenewal(overdue, '2026-11-29'), '2026-12-15');

  const today = { cycle: 'monthly', customDays: null, anchorDay: 29, nextDate: '2026-11-29' };
  assert.equal(L.advanceRenewal(today, '2026-11-29'), '2026-12-29');

  const yearly = { cycle: 'yearly', customDays: null, anchorDay: 10, nextDate: '2026-01-10' };
  assert.equal(L.advanceRenewal(yearly, '2026-11-29'), '2027-01-10');

  const weekly = { cycle: 'weekly', customDays: null, anchorDay: 25, nextDate: '2026-11-25' };
  assert.equal(L.advanceRenewal(weekly, '2026-11-29'), '2026-12-02');
});

test('advanceRenewal：31 号扣费不会越推越早', () => {
  const a = { cycle: 'monthly', customDays: null, anchorDay: 31, nextDate: '2026-01-31' };
  const feb = L.advanceRenewal(a, '2026-01-31');
  assert.equal(feb, '2026-02-28');
  assert.equal(L.advanceRenewal({ ...a, nextDate: feb }, '2026-02-28'), '2026-03-31');
});

test('renewalState 四种档位', () => {
  const sub = (days, status = 'active') => ({
    status,
    nextDate: L.addDaysISO('2026-11-29', days)
  });
  assert.equal(L.renewalState(sub(-3), '2026-11-29').tone, 'danger');
  assert.match(L.renewalState(sub(-3), '2026-11-29').text, /已过期 3 天/);
  assert.equal(L.renewalState(sub(0), '2026-11-29').text, '今天扣费');
  assert.equal(L.renewalState(sub(1), '2026-11-29').tone, 'warn');
  assert.equal(L.renewalState(sub(7), '2026-11-29').tone, 'warn');
  assert.equal(L.renewalState(sub(8), '2026-11-29').tone, 'muted');
  assert.equal(L.renewalState(sub(1, 'paused'), '2026-11-29').tone, 'paused');
});

/* ---------------- 统计 ---------------- */

test('totals 只把活跃订阅算进支出', () => {
  const subs = [
    { status: 'active', cycle: 'monthly', price: 30, currency: 'CNY', nextDate: '2026-12-01' },
    { status: 'active', cycle: 'yearly', price: 120, currency: 'CNY', nextDate: '2026-12-05' },
    { status: 'active', cycle: 'monthly', price: 20, currency: 'USD', nextDate: '2026-12-02' },
    { status: 'paused', cycle: 'monthly', price: 999, currency: 'CNY', nextDate: '2026-12-03' }
  ];
  const t = L.totals(subs, CNY, '2026-11-29');
  assert.equal(t.activeCount, 3);
  assert.equal(t.pausedCount, 1);
  assert.equal(t.totalCount, 4);
  assert.equal(t.monthly, 183); // 30 + 10 + 143
  assert.equal(t.yearly, 30 * 12 + 120 + 143 * 12);
  assert.equal(t.dueSoon, 3); // 12-01、12-02、12-05（6 天后也算）
  assert.equal(t.overdue, 0);
});

test('totals：过期与 7 天内分开数', () => {
  const subs = [
    { status: 'active', cycle: 'monthly', price: 1, currency: 'CNY', nextDate: '2026-11-25' },
    { status: 'active', cycle: 'monthly', price: 1, currency: 'CNY', nextDate: '2026-11-29' },
    { status: 'active', cycle: 'monthly', price: 1, currency: 'CNY', nextDate: '2026-12-06' },
    { status: 'active', cycle: 'monthly', price: 1, currency: 'CNY', nextDate: '2026-12-07' }
  ];
  const t = L.totals(subs, CNY, '2026-11-29');
  assert.equal(t.overdue, 1);
  assert.equal(t.dueSoon, 2); // 今天、+7；+8 不算
});

test('categoryBreakdown 按分类聚合、占比合计 100%', () => {
  const subs = [
    {
      status: 'active',
      category: 'video',
      cycle: 'monthly',
      price: 30,
      currency: 'CNY',
      nextDate: '2026-12-01'
    },
    {
      status: 'active',
      category: 'video',
      cycle: 'monthly',
      price: 20,
      currency: 'CNY',
      nextDate: '2026-12-01'
    },
    {
      status: 'active',
      category: 'software',
      cycle: 'monthly',
      price: 10,
      currency: 'USD',
      nextDate: '2026-12-01'
    },
    {
      status: 'paused',
      category: 'game',
      cycle: 'monthly',
      price: 99,
      currency: 'CNY',
      nextDate: '2026-12-01'
    }
  ];
  const { list, total } = L.categoryBreakdown(subs, CNY);
  assert.equal(total, 121.5);
  assert.equal(list.length, 2); // 暂停的游戏不计
  assert.equal(list[0].id, 'software');
  assert.equal(list[0].monthly, 71.5);
  const pct = list.reduce((a, c) => a + c.pct, 0);
  assert.ok(Math.abs(pct - 100) < 1e-9);
});

test('projectMonths：未来 6 个月，月付从下个月开始扣 5 次', () => {
  const subs = [
    { status: 'active', cycle: 'monthly', price: 10, currency: 'CNY', nextDate: '2026-12-01', anchorDay: 1 }
  ];
  const buckets = L.projectMonths(subs, CNY, 6, '2026-11-29');
  assert.equal(buckets.length, 6);
  assert.deepEqual(
    buckets.map((b) => b.label),
    ['11月', '12月', '1月', '2月', '3月', '4月']
  );
  assert.equal(buckets[0].amount, 0);
  assert.equal(buckets[1].amount, 10);
  assert.equal(
    buckets.reduce((a, b) => a + b.amount, 0),
    50
  );
});

test('projectMonths：过期的订阅从下一期开始算，不把旧的补进去', () => {
  const subs = [
    { status: 'active', cycle: 'monthly', price: 10, currency: 'CNY', nextDate: '2026-09-15', anchorDay: 15 }
  ];
  const buckets = L.projectMonths(subs, CNY, 3, '2026-11-29');
  assert.equal(buckets[0].amount, 0); // 11 月没有
  assert.equal(buckets[1].amount, 10); // 12-15
  assert.equal(buckets[2].amount, 10); // 1-15
});

test('projectMonths：年付只落在续费那个月', () => {
  const subs = [
    { status: 'active', cycle: 'yearly', price: 120, currency: 'CNY', nextDate: '2027-01-05', anchorDay: 5 }
  ];
  const buckets = L.projectMonths(subs, CNY, 6, '2026-11-29');
  assert.equal(
    buckets.reduce((a, b) => a + b.amount, 0),
    120
  );
  const jan = buckets.find((b) => b.label === '1月');
  assert.equal(jan.amount, 120);
});

test('projectMonths：暂停的订阅不参与估算', () => {
  const subs = [{ status: 'paused', cycle: 'monthly', price: 99, currency: 'CNY', nextDate: '2026-12-01' }];
  const buckets = L.projectMonths(subs, CNY, 6, '2026-11-29');
  assert.equal(
    buckets.reduce((a, b) => a + b.amount, 0),
    0
  );
});

/* ---------------- 筛选 / 排序 ---------------- */

const listSubs = [
  {
    name: 'Netflix',
    category: 'video',
    status: 'active',
    cycle: 'monthly',
    price: 20,
    currency: 'USD',
    nextDate: '2026-11-24',
    notes: '家庭套餐'
  },
  {
    name: '腾讯视频',
    category: 'video',
    status: 'active',
    cycle: 'monthly',
    price: 25,
    currency: 'CNY',
    nextDate: '2026-12-01',
    notes: ''
  },
  {
    name: '机械键盘分期',
    category: 'other',
    status: 'paused',
    cycle: 'monthly',
    price: 60,
    currency: 'CNY',
    nextDate: '2026-12-09',
    notes: ''
  },
  {
    name: 'Notion',
    category: 'software',
    status: 'active',
    cycle: 'monthly',
    price: 10,
    currency: 'USD',
    nextDate: '2027-01-10',
    notes: '工作笔记'
  }
];

test('filterSubs：全部 / 即将续费 / 已暂停 / 分类 / 搜索', () => {
  assert.equal(L.filterSubs(listSubs, { type: 'all' }, '', '2026-11-29').length, 4);
  const due = L.filterSubs(listSubs, { type: 'due' }, '', '2026-11-29');
  assert.deepEqual(due.map((s) => s.name).sort(), ['Netflix', '腾讯视频'].sort());
  assert.equal(L.filterSubs(listSubs, { type: 'paused' }, '', '2026-11-29').length, 1);
  assert.equal(L.filterSubs(listSubs, { type: 'category', id: 'video' }, '', '2026-11-29').length, 2);
  assert.equal(L.filterSubs(listSubs, { type: 'all' }, '工作', '2026-11-29').length, 1);
  assert.equal(L.filterSubs(listSubs, { type: 'all' }, 'NOTION', '2026-11-29').length, 1);
  assert.equal(L.filterSubs(listSubs, { type: 'all' }, '影音', '2026-11-29').length, 2);
});

test('sortSubs：按续费日，暂停垫底；按价格用汇率', () => {
  const renewal = L.sortSubs(listSubs, 'renewal', '2026-11-29', CNY);
  assert.equal(renewal[0].name, 'Netflix'); // 已过期
  assert.equal(renewal[renewal.length - 1].name, '机械键盘分期'); // 暂停垫底

  const price = L.sortSubs(listSubs, 'price', '2026-11-29', CNY);
  assert.equal(price[0].name, 'Netflix'); // 20 USD = 143
  assert.equal(price[1].name, 'Notion'); // 10 USD = 71.5
  assert.equal(price[2].name, '机械键盘分期'); // 60
  assert.equal(price[3].name, '腾讯视频'); // 25
});

test('sortSubs：按价格排序时美元 10 也要算 71.5', () => {
  const price = L.sortSubs(listSubs, 'price', '2026-11-29', CNY);
  const names = price.map((s) => s.name);
  assert.deepEqual(names, ['Netflix', 'Notion', '机械键盘分期', '腾讯视频']);
});

test('sortSubs：按名称（中文拼音序）', () => {
  const names = L.sortSubs(listSubs, 'name', '2026-11-29', CNY).map((s) => s.name);
  assert.equal(names.length, 4);
  // 中文按拼音：机械(j) 在 腾讯(t) 前面；拉丁名固定紧随其后
  const zh = names.filter((n) => !/^[A-Za-z]/.test(n));
  assert.deepEqual(zh, ['机械键盘分期', '腾讯视频']);
});

/* ---------------- 表单校验 ---------------- */

test('validateSubscription：空表单全部报错', () => {
  const r = L.validateSubscription({}, { currencies: CNY, today: '2026-11-29' });
  assert.equal(r.ok, false);
  assert.ok(r.errors.name);
  assert.ok(r.errors.price);
  assert.ok(r.errors.nextDate);
});

test('validateSubscription：合法输入返回干净的值', () => {
  const r = L.validateSubscription(
    {
      name: '  ChatGPT Plus ',
      price: '20',
      currency: 'usd',
      cycle: 'monthly',
      nextDate: '2026-12-05',
      category: 'software',
      status: 'active',
      notes: ' 按月 '
    },
    { currencies: CNY, today: '2026-11-29' }
  );
  assert.equal(r.ok, true);
  assert.equal(r.value.name, 'ChatGPT Plus');
  assert.equal(r.value.currency, 'USD');
  assert.equal(r.value.price, 20);
  assert.equal(r.value.notes, '按月');
  assert.equal(r.value.customDays, null);
});

test('validateSubscription：价格和日期要拦得住', () => {
  const bad = (patch) =>
    L.validateSubscription(
      {
        name: 'X',
        price: 10,
        currency: 'CNY',
        cycle: 'monthly',
        nextDate: '2026-12-01',
        category: 'other',
        ...patch
      },
      { currencies: CNY, today: '2026-11-29' }
    );

  assert.ok(bad({ price: 0 }).errors.price);
  assert.ok(bad({ price: '-5' }).errors.price);
  assert.ok(bad({ price: 'abc' }).errors.price);
  assert.ok(bad({ nextDate: '2026-02-30' }).errors.nextDate);
  assert.ok(bad({ nextDate: '' }).errors.nextDate);
  assert.ok(bad({ name: '   ' }).errors.name);
  assert.ok(bad({ currency: 'XYZ' }).errors.currency);
  assert.ok(bad({ cycle: 'custom', customDays: '' }).errors.customDays);
  assert.ok(bad({ cycle: 'custom', customDays: 3651 }).errors.customDays);
  assert.equal(bad({ cycle: 'custom', customDays: 45 }).ok, true);
});

test('validateSubscription：价格里的逗号空格能认', () => {
  const r = L.validateSubscription(
    {
      name: 'X',
      price: '1,299.90',
      currency: 'CNY',
      cycle: 'yearly',
      nextDate: '2027-01-01',
      category: 'other'
    },
    { currencies: CNY, today: '2026-11-29' }
  );
  assert.equal(r.ok, true);
  assert.equal(r.value.price, 1299.9);
});

/* ---------------- 数据模型 ---------------- */

test('normalizeState：空数据给默认状态', () => {
  const s = L.normalizeState(null);
  assert.equal(s.version, 1);
  assert.equal(s.subscriptions.length, 0);
  assert.equal(s.currencies.length, 8);
  assert.equal(s.currencies.find((c) => c.code === 'USD').rate, 7.15);
});

test('normalizeState：坏订阅丢掉，好订阅修好', () => {
  const s = L.normalizeState({
    currencies: [{ code: 'usd', rate: '7.2' }],
    subscriptions: [
      { name: 'Good', price: '12.5', currency: 'USD', cycle: 'monthly', nextDate: '2026-12-01' },
      { name: '', price: 10 },
      null,
      { name: 'NoPrice', price: 'abc', currency: 'USD', nextDate: '2026-12-02' },
      { name: 'BadCycle', price: 5, cycle: 'hourly', nextDate: '2026-12-03' }
    ]
  });
  assert.equal(s.subscriptions.length, 3);
  assert.equal(s.subscriptions[0].price, 12.5);
  assert.equal(s.subscriptions[0].currency, 'USD');
  assert.equal(s.subscriptions[0].anchorDay, 1);
  assert.equal(s.subscriptions[1].price, 0);
  assert.equal(s.subscriptions[1].currency, 'USD');
  assert.equal(s.subscriptions[2].cycle, 'monthly');
  assert.equal(s.currencies.find((c) => c.code === 'USD').rate, 7.2);
  assert.equal(s.currencies.length, 8);
});

test('normalizeState：未知币种回落人民币，ID 重复会换新', () => {
  const s = L.normalizeState({
    subscriptions: [
      { id: 'same', name: 'A', price: 1, currency: 'XYZ', nextDate: '2026-12-01' },
      { id: 'same', name: 'B', price: 1, currency: 'CNY', nextDate: '2026-12-01' }
    ]
  });
  assert.equal(s.subscriptions[0].currency, 'CNY');
  assert.equal(s.subscriptions[0].id, 'same'); // 先出现的保留原 ID
  assert.notEqual(s.subscriptions[1].id, 'same'); // 后出现的换新 ID
});

test('newSubscription 带 id / 时间戳 / 锚定日', () => {
  const s = L.newSubscription({
    name: 'Test',
    price: 9.9,
    currency: 'CNY',
    cycle: 'monthly',
    nextDate: '2026-01-31',
    category: 'software'
  });
  assert.ok(s.id.length > 5);
  assert.equal(s.anchorDay, 31);
  assert.equal(s.price, 9.9);
  assert.ok(!isNaN(new Date(s.createdAt).getTime()));
  assert.deepEqual(s.history, []);
});

/* ---------------- 导入导出 ---------------- */

test('toCSV：带 BOM、引号转义、报价按币种精度', () => {
  const state = L.defaultState();
  state.subscriptions = [
    L.newSubscription({
      name: 'A,B "测试"',
      price: 1234.5,
      currency: 'CNY',
      cycle: 'monthly',
      nextDate: '2026-12-01',
      category: 'video',
      notes: '第一行\n第二行'
    }),
    L.newSubscription({
      name: 'JPY 项目',
      price: 1200,
      currency: 'JPY',
      cycle: 'yearly',
      nextDate: '2027-01-01',
      category: 'other'
    })
  ];
  const csv = L.toCSV(state, '2026-11-29');
  assert.ok(csv.startsWith('\ufeff'));
  const lines = csv.split('\r\n').filter(Boolean);
  assert.equal(lines.length, 3);
  assert.ok(lines[1].includes('"A,B ""测试"""'));
  assert.ok(lines[1].includes('"第一行\n第二行"'));
  assert.ok(lines[2].includes('1200,JPY')); // 日元不带小数
});

test('exportJSON / normalizeState 往返不丢数据', () => {
  const state = L.sampleState('2026-11-29');
  const back = L.normalizeState(JSON.parse(L.exportJSON(state)));
  assert.equal(back.subscriptions.length, state.subscriptions.length);
  const a = state.subscriptions.map((s) => s.name).sort();
  const b = back.subscriptions.map((s) => s.name).sort();
  assert.deepEqual(a, b);
  assert.deepEqual(back.currencies, state.currencies);
});

/* ---------------- 示例数据 / 展示格式 ---------------- */

test('sampleState：有暂停、有过期、有多币种，日期都合法', () => {
  const s = L.sampleState('2026-11-29');
  assert.ok(s.subscriptions.length >= 10);
  assert.ok(s.subscriptions.some((x) => x.status === 'paused'));
  assert.ok(s.subscriptions.some((x) => x.currency !== 'CNY'));
  const t = L.totals(s.subscriptions, s.currencies, '2026-11-29');
  assert.equal(t.overdue, 1);
  assert.ok(t.monthly > 0);
  s.subscriptions.forEach((x) => {
    assert.ok(L.parseISO(x.nextDate), x.name + ' 日期不合法');
    assert.ok(x.price >= 0);
  });
});

test('金额格式化：分组、日元整数、紧凑写法', () => {
  assert.equal(L.formatAmount(1234.56, 'CNY'), '¥1,234.56');
  assert.equal(L.formatAmount(1200, 'JPY'), 'JP¥1,200');
  assert.equal(L.formatAmount(68, 'HKD'), 'HK$68.00');
  assert.equal(L.formatCNY(0), '¥0.00');
  assert.equal(L.formatCompactCNY(12345), '¥1.2万');
  assert.equal(L.formatCompactCNY(1500), '¥1.5k');
  assert.equal(L.formatCompactCNY(320), '¥320');
});

test('formatDateCN：同年省略年份', () => {
  assert.equal(L.formatDateCN('2026-12-05', '2026-11-29'), '12月5日');
  assert.equal(L.formatDateCN('2027-01-05', '2026-11-29'), '2027年1月5日');
});

/* ---------------- 复查补充：边界与数据安全 ---------------- */

test('todayISO 传日期字符串不会因 UTC 偏移差一天', () => {
  assert.equal(L.todayISO('2026-11-29'), '2026-11-29');
  assert.equal(L.todayISO('2026-01-01'), '2026-01-01');
  assert.equal(L.todayISO('bad'), L.todayISO());
});

test('advanceRenewal：按天周期再久也能推到未来', () => {
  const daily = { cycle: 'custom', customDays: 1, anchorDay: 1, nextDate: '2022-01-01' };
  const next = L.advanceRenewal(daily, '2026-11-29');
  assert.ok(L.parseISO(next), '结果应该是合法日期');
  assert.ok(L.daysUntil(next, '2026-11-29') > 0, '必须落在未来，实际 ' + next);

  const weekly = { cycle: 'weekly', customDays: null, anchorDay: 1, nextDate: '2025-01-05' };
  const nextWeek = L.advanceRenewal(weekly, '2026-11-29');
  assert.ok(L.daysUntil(nextWeek, '2026-11-29') > 0);
});

test('advanceRenewal：闰日年付的锚定日能回来', () => {
  const leap = { cycle: 'yearly', customDays: null, anchorDay: 29, nextDate: '2028-02-29' };
  assert.equal(L.advanceRenewal(leap, '2028-01-01'), '2029-02-28');
  assert.equal(L.advanceRenewal({ ...leap, nextDate: '2031-02-28' }, '2031-02-28'), '2032-02-29');
});

test('projectMonths：自定义 1 天、24 个月不会被保护次数截断', () => {
  const subs = [
    { status: 'active', cycle: 'custom', customDays: 1, price: 1, currency: 'CNY', nextDate: '2026-12-01' }
  ];
  const buckets = L.projectMonths(subs, CNY, 24, '2026-11-29');
  const total = buckets.reduce((a, b) => a + b.amount, 0);
  assert.ok(total >= 700, '24 个月每天一笔应该 >= 700，实际 ' + total);
});

test('validateSubscription：四舍五入后归零的价格要拦住', () => {
  const base = { name: 'X', currency: 'CNY', cycle: 'monthly', nextDate: '2026-12-01', category: 'other' };
  assert.ok(
    L.validateSubscription({ ...base, price: '0.001' }, { currencies: CNY, today: '2026-11-29' }).errors.price
  );
  assert.ok(
    L.validateSubscription({ ...base, price: '0.004' }, { currencies: CNY, today: '2026-11-29' }).errors.price
  );
  const ok = L.validateSubscription({ ...base, price: '0.005' }, { currencies: CNY, today: '2026-11-29' });
  assert.equal(ok.ok, true);
  assert.equal(ok.value.price, 0.01);
});

test('normalizeState：基准币人民币汇率强制为 1，折算不会整体放大', () => {
  const state = L.normalizeState({
    currencies: [
      { code: 'CNY', symbol: '¥', name: '人民币', rate: 7 },
      { code: 'USD', symbol: '$', name: '美元', rate: 7.15 }
    ],
    subscriptions: [
      {
        name: 'USD 项目',
        price: 100,
        currency: 'USD',
        cycle: 'monthly',
        nextDate: '2026-12-01',
        category: 'other'
      }
    ]
  });
  assert.equal(state.currencies.find((c) => c.code === 'CNY').rate, 1);
  assert.equal(L.round2(L.monthlyCNY(state.subscriptions[0], state.currencies)), 715);
});

test('导出导入往返保留 id / anchorDay / history / createdAt', () => {
  const state = L.sampleState('2026-11-29');
  state.subscriptions[0].history = [{ date: '2026-10-27', price: 68, currency: 'CNY' }];
  const back = L.normalizeState(JSON.parse(L.exportJSON(state)));
  const a = state.subscriptions[0];
  const b = back.subscriptions.find((s) => s.id === a.id);
  assert.ok(b, '往返后找不到同一个 id');
  assert.equal(b.anchorDay, a.anchorDay);
  assert.equal(b.createdAt, a.createdAt);
  assert.deepEqual(b.history, a.history);
});

test('CSV：暂停行月均写 0，公式开头的文本加单引号', () => {
  const state = L.defaultState();
  state.subscriptions = [
    L.newSubscription({
      name: '=SUM(A1)',
      price: 10,
      currency: 'CNY',
      cycle: 'monthly',
      nextDate: '2026-12-01',
      category: 'other',
      notes: '+1'
    }),
    L.newSubscription({
      name: '暂停的',
      price: 99,
      currency: 'CNY',
      cycle: 'monthly',
      nextDate: '2026-12-01',
      category: 'other',
      status: 'paused'
    })
  ];
  const csv = L.toCSV(state, '2026-11-29');
  assert.ok(csv.includes("'=SUM(A1)"), '公式开头应该被转义');
  assert.ok(csv.split('\r\n').some((line) => line.includes('暂停的') && line.includes(',0.00,')));
});

test('筛选 / 排序遇到坏日期和缺 createdAt 不崩', () => {
  const subs = [
    {
      name: '坏日期',
      category: 'other',
      status: 'active',
      cycle: 'monthly',
      price: 1,
      currency: 'CNY',
      nextDate: 'not-a-date'
    },
    {
      name: '没有时间',
      category: 'other',
      status: 'active',
      cycle: 'monthly',
      price: 1,
      currency: 'CNY',
      nextDate: '2026-12-01'
    }
  ];
  assert.equal(L.filterSubs(subs, { type: 'due' }, '', '2026-11-29').length, 1);
  assert.doesNotThrow(() => L.sortSubs(subs, 'renewal', '2026-11-29', CNY));
  assert.doesNotThrow(() => L.sortSubs(subs, 'created', '2026-11-29', CNY));
  assert.equal(L.renewalState(subs[0], '2026-11-29').text, '日期无效');
});
