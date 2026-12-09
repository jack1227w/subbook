# Importing subscriptions (v1)

SubBook v1 can import subscriptions without an account or a server. Everything is parsed in the
browser; the raw receipt or file is not uploaded anywhere.

![Import wizard](screenshot-import-preview.png)

## What works today

| Input | How it works |
|---|---|
| Manual entry | Add/edit/delete/pause from the main screen |
| Pasted receipt or email text | Finds the service name, amount, currency and date |
| CSV upload | Header-based mapping, Excel/UTF-8/GBK exports, quoted commas |
| JSON upload | SubBook backup or an array of objects |
| Export | JSON backup and CSV from the footer |

After parsing, you get a preview. You can edit every row, deselect duplicates, and import in bulk.
Nothing is written to your data until you press **Import selected**.

## CSV format

Only two columns are required: a name and a price. Everything else is optional.

| Column | Aliases (examples) | Example |
|---|---|---|
| Name | `name`, `名称`, `服务`, `订阅名称` | `Netflix` |
| Price | `price`, `amount`, `价格`, `金额` | `68` |
| Currency | `currency`, `币种`, `货币` | `CNY` |
| Cycle | `cycle`, `周期`, `续费周期` | `monthly`, `每月`, `每年` |
| Next renewal | `nextDate`, `续费日`, `下次续费日` | `2026-12-10` |
| Category | `category`, `分类` | `影音`, `软件` |
| Notes | `notes`, `备注` | `标准套餐` |

```csv
名称,价格,币种,周期,下次续费日,分类,备注
Netflix,68,CNY,每月,2026-12-10,影音,标准套餐
"ChatGPT, Plus",$20,USD,monthly,2026/12/15,软件,
```

Encoding support: UTF-8 with or without BOM, plus GB18030/GBK fallback for Excel exports.
A sample is in [`samples/subscriptions.sample.csv`](../samples/subscriptions.sample.csv).

## Receipt text

Paste the body of a receipt email. The parser looks for:

- the merchant (Netflix, Spotify, Apple/iCloud, Google, OpenAI, Anthropic, Adobe, Microsoft, AWS,
  Notion, GitHub, Figma, Tencent Video, iQIYI, NetEase Music, Aliyun, and more)
- an amount with a currency symbol/code (`$15.49`, `¥68.00`, `HK$68`, `12.99 USD`)
- a date (`December 5, 2026`, `2026-12-05`, `2026年12月5日`)
- a billing period (`monthly`, `yearly`, `每月`, `每年`)

If the date is missing, the next renewal is estimated as today + one cycle. If the merchant is
unknown, the first non-generic line is used and you can rename it in the preview.

## Privacy

- Parsing happens in your browser. There is no API call, account, analytics or third-party script.
- The imported result is stored in this browser's `localStorage`.
- The original receipt text is not kept.
- Clearing browser data removes subscriptions; export a JSON backup first.

## Not supported yet

- Forwarding receipts to a dedicated email address
- Reading Gmail/Outlook via OAuth or IMAP
- Bank/Alipay/WeChat APIs or screen scraping
- Apple/Google purchase-history files
- A native Android/iOS share extension

These are on the roadmap after the mobile app. The product will never promise complete automatic
discovery: there is no universal subscription API.

## Troubleshooting

| Message | Fix |
|---|---|
| No name/price column | Put the header on the first row and include `名称`/`name` and `价格`/`price` |
| No valid price | Remove currency symbols from the price column or put the code in `币种` |
| No amount found in receipt | Include the total line, e.g. `Total: $15.49` |
| All rows are duplicates | They match existing subscriptions; check the preview and import only what you need |
