---
type: dbms
title: 相対時刻と固定の時間範囲
weight: 40
toc: true
description: 直近の範囲を定期的に検索するときと、昨日見たアラームを再調査するときで基準時刻を使い分けます。
aliases:
  - /dbms/reference/sql/relative-time/
  - /dbms-9.0/reference/sql/relative-time/
---

ダッシュボードの範囲は現在時刻に合わせて移動します。レポートを再現するには、検索時の開始・終了時刻を絶対時刻で記録し、タイムゾーンも残してください。[夏時間の切り替え](/ja/dbms/query/date-arithmetic/)がある地域では暦上の 1 日が 24 時間とは限りません。

{{< dbms_since "v8.5.0" >}}

相対時間式を使用すると、`NOW` や `SYSDATE` などの基準時点からの差を SQL 文に直接記述できます。関数を別途呼び出さず、時系列ウィンドウを簡潔に表す場合に便利です。

> 相対時間リテラル（`now - 1h` 形式）は Machbase 8.0.50 以降でサポートします。月/年単位の調整には `ADD_TIME`、文字列の変換には `TO_DATE` を使用します。

## 10 時の停止前の 5 分間を再確認する {#find-the-five-minutes-before-a-10-00-shutdown}

[停止アラームの例](/ja/dbms/getting-started/press-incident/)では、アラームは午前 10 時に発生しました。昨日のアラームを今日調べるときに、現在時刻から 5 分を引いても目的の値は得られません。アラーム発生時刻から 5 分を引いて範囲を固定します。次のクエリにはテーブルは不要です。

```sql
SELECT TO_CHAR(TO_DATE('2026-03-01 10:00:00') - 5m,
               'YYYY-MM-DD HH24:MI:SS');
```

結果は `2026-03-01 09:55:00` です。アラーム時刻ちょうどの測定値を含める場合は `ts >= 開始時刻 AND ts <= アラーム時刻` を条件にします。毎時検索して各行を 1 回だけ数えるには、終了条件を `ts < 終了時刻` に変えます。

## クイックリファレンス {#quick-reference}

| 式 | 例 | 説明 |
|------|------|------|
| `NOW` / `now` | `now` | 現在時刻（ナノ秒精度） |
| `SYSDATE` / `sysdate` | `sysdate` | 現在時刻（`NOW` と同じ） |
| `now - offset` | `now - 1h` | 現在時刻からオフセットを減算 |
| `now + offset` | `now + 30m` | 現在時刻にオフセットを加算 |
| ナノ秒整数の直接使用 | `value + 1000000000` | ナノ秒単位の整数を DATETIME へ加算 |

## 相対時間単位（リテラルの接尾辞） {#relative-time-units-literal-suffixes}

| 接尾辞 | 意味 | 例 |
|--------|------|------|
| `ns` | ナノ秒 | `500ns` |
| `us` | マイクロ秒 | `20us` |
| `ms` | ミリ秒 | `15ms` |
| `s` | 秒 | `45s` |
| `m` | 分 | `30m` |
| `h` | 時間 | `12h` |
| `d` | 日 | `7d` |
| `w` | 週 | `2w` (= 14 日) |

> 月（`month`、`mo`）と年（`year`、`y`）の接尾辞は使えません。
> 暦で 1 か月または 1 年移動するには `ADD_TIME()` を使います。`30d` と `365d` は日数が固定されるため、
> 暦上の 1 か月や 1 年と常に一致するとは限りません。

## ADD_TIME 関数 {#add-time-function}

月・年など、相対時間リテラルにない暦の調整には `ADD_TIME()` を使用します。引数、形式、エラー条件は
[SQL 関数辞典](/ja/dbms/sql/functions/functions-full/#add_time)を参照してください。

## TO_DATE 関数 {#to-date-function}

参照区間の開始と終了を日付文字列で指定するときは、`TO_DATE()` で DATETIME 値を作成します。日付形式と変換エラーは[SQL 関数辞典](/ja/dbms/sql/functions/functions-full/#to_date)を参照してください。

## 利用パターン {#usage-patterns}

### 時間区間の絞り込み {#filtering-time-windows}

以下は業務テーブルに適用する条件の例です。`sensor_tag` の `time` は装置の測定時刻、`app_log` の `_arrival_time` は LOG に記録した到着時刻です。`alert_log` はアラーム発生時刻を `occurred_at` に保存するとします。実際のテーブル名と DATETIME 列名に置き換えて実行してください。

```sql
-- 直近1時間のデータ（相対時間リテラル）
SELECT * FROM sensor_tag WHERE time > now - 1h;

-- 直近1時間のデータ（ADD_TIME関数）
SELECT * FROM sensor_tag WHERE time > ADD_TIME(now, '0/0/0 -1:0:0');

-- 直近24時間の記録
SELECT * FROM app_log WHERE _arrival_time BETWEEN now - 1d AND now;

-- 直近10分以内のアラーム
SELECT alert_id, level, occurred_at FROM alert_log
 WHERE occurred_at >= sysdate - 10m;
```

### 複合時間式 {#compound-time-expressions}

点検予定表 `maintenance_plan` は予定時刻を `planned_at` に保存します。単位を続けて指定すると、`2d6h15m` は 54 時間 15 分、`3s125ms10us4ns` は 3,125,010,004 ナノ秒です。

```sql
-- 2日6時間15分後
SELECT * FROM maintenance_plan WHERE planned_at < now + 2d6h15m;

-- 秒未満の単位の組み合わせ
SELECT TO_CHAR(now + 3s125ms10us4ns, 'YYYY-MM-DD HH24:MI:SS mmm:uuu:nnn');
```

### TO_DATE 結果へのオフセット適用 {#applying-offsets-to-to-date-results}

```sql
-- 日付文字列に3日を加算
SELECT TO_CHAR(TO_DATE('2024-05-01', 'YYYY-MM-DD') + 3d, 'YYYY-MM-DD');
-- 結果: 2024-05-04

-- 日付文字列から4時間15分を減算
SELECT TO_CHAR(
    TO_DATE('2024-05-01 08:00:00', 'YYYY-MM-DD HH24:MI:SS') - 4h15m,
    'YYYY-MM-DD HH24:MI:SS'
);
-- 結果: 2024-05-01 03:45:00
```

### ナノ秒整数の直接使用 {#using-nanosecond-integers-directly}

数値リテラルはナノ秒として解釈されます。同じ時刻に `1s` を足した結果と `1` を足した結果の差は 999,999,999 ナノ秒です。次の例の `events.event_time` は DATETIME 列です。

```sql
-- 1秒 = 1,000,000,000ナノ秒
SELECT event_time + 1000000000 AS event_time_plus_1s FROM events;

-- 250ナノ秒を減算
SELECT event_time - 250 AS event_time_minus_250ns FROM events;
```

## 制約 {#constraints}

- 相対時間リテラル（`1h`、`30m` など）は Machbase 8.0.50 以降でのみサポートします。
- 月（`mo`）と年（`y`）単位のリテラルは非対応です。`ADD_TIME()` の年/月の位置を使用してください。
- 文字列リテラルは interval 演算で DATETIME へ暗黙変換されないため、先に `TO_DATE()` で変換してください。
- インターバル自体は `ORDER BY` 句では使用できません。

## エラー処理 {#error-handling}

| 状況 | エラー | 対処方法 |
|------|------|-----------|
| 非対応の接尾辞(`1y`, `5mo`) | `ERR-02034` invalid time expression | 暦単位には `ADD_TIME()`、固定期間には `d` などの対応する接尾辞を使用 |
| 単位の省略(`now + 10`) | ナノ秒として解釈 | 意図する単位の接尾辞を明示 |
| 大きすぎる値(`1000000d`) | `ERR-02040`（9.0 の `now + 1000000d`） | 日付と間隔の許容範囲内に縮める |

<a id="log-duration"></a>

## LOG の DURATION {#duration-on-log-tables}

相対時間リテラルと DURATION は役割が異なります。`event_time >= now - 1h` は選択列の WHERE 条件で、
DURATION は LOG の `_arrival_time` 範囲を指定します。TAG の時間列やユーザー定義 DATETIME 列には WHERE 条件を使用してください。

```text
SELECT ... FROM log_table
 [WHERE ...]
 DURATION n unit [BEFORE base_time | AFTER base_time]
 [GROUP BY ...] [HAVING ...] [ORDER BY ...] [LIMIT ...]

SELECT ... FROM log_table
 [WHERE ...]
 DURATION FROM from_time TO to_time
 [GROUP BY ...] [HAVING ...] [ORDER BY ...] [LIMIT ...]
```

上記は基本形式です。期間には `HOUR`、`MINUTE`、`DAY` などの単位を使用します。全範囲を表す `ALL` も使用できます。
DURATION は WHERE の後、GROUP BY・ORDER BY の前に置きます。

| 形式 | 範囲 | 指定されるスキャン方向 |
|---|---|---|
| DURATION 1 HOUR | 現在時刻を基準とする直近 1 時間 | 新しい順 |
| DURATION 1 HOUR BEFORE t | t−1 時間から t まで | 新しい順 |
| DURATION 1 HOUR AFTER t | t から t+1 時間まで | 古い順 |
| DURATION FROM a TO b, a < b | a から b まで | 古い順 |
| DURATION FROM a TO b, a > b | b から a まで | 新しい順 |

範囲の両端を含みます。FROM と TO が同時刻なら、その時刻の行が対象です。スキャン方向と結合・集計後の最終出力順は区別してください。結果順序が必要な場合は ORDER BY を明示し、同時刻の複数行には追加のソートキーを指定します。

次の例では終了時刻ちょうどの 2 番の行も選ばれます。同名のテーブルがない実習環境を使用してください。

```sql
CREATE LOG TABLE ch7_ref_duration (event_id INTEGER);
INSERT INTO ch7_ref_duration(_arrival_time, event_id)
VALUES (TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'), 1);
INSERT INTO ch7_ref_duration(_arrival_time, event_id)
VALUES (TO_DATE('2026-01-01 11:00:00', 'YYYY-MM-DD HH24:MI:SS'), 2);

SELECT event_id FROM ch7_ref_duration
 DURATION 1 HOUR BEFORE TO_DATE('2026-01-01 11:00:00', 'YYYY-MM-DD HH24:MI:SS')
 ORDER BY event_id;
```

確認後は自分が作ったテーブルだけを削除します。

```sql
DROP TABLE ch7_ref_duration;
```

結果は 1 番と 2 番です。日ごとに連続した区間を分けるには、`WHERE _arrival_time >= 開始時刻 AND _arrival_time < 終了時刻` のような半開区間で境界の行の二重集計を防ぎます。LOG と LOOKUP を併用するクエリでは DURATION の代わりに LOG の列を指定した WHERE 条件で範囲を定めてください。

## 関連ドキュメント {#related-documentation}

- [LOG 時間範囲の演習](/ja/dbms/tables/log/query-analysis/) — 境界・ソート・結合結果の比較
- [相対時間式](/ja/dbms-8.5/sql-reference/time-expressions/) — 8.5 リファレンスの詳細
