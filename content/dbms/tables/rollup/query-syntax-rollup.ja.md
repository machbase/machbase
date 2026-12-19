---
type: dbms
title: rollup() のクエリと集計の選択
weight: 40
toc: true
description: 時間単位と origin を指定し、対象列、条件、タグ、NULL の扱いで結果が変わる理由を確認します。
nextstep: tables/rollup/conditional-rollup
aliases:
  - /dbms/tag-rollup-usage/query-syntax-rollup/
  - /dbms/tag-rollup-usage/week-month-year-timezone-rollup/
  - /dbms-9.0/tag-rollup-usage/query-syntax-rollup/
  - /dbms-9.0/tag-rollup-usage/week-month-year-timezone-rollup/
---

{{< dbms_since >}}

1 秒単位で保存した温度統計を 1 分単位で読み出します。照会する時間範囲と結果 1 行の時間幅は別々に決めます。下の実習では 2 分間を照会して `TEMP_01` の 1 分区間を 2 つ取得します。

| 問題 | 確認箇所 |
|---|---|
| センサーごとに分かれない | 名前を `GROUP BY` に含めたか確認 |
| 同じ周期の ROLLUP が複数あり平均が異なる | [候補と条件](#rollup-pick)で対象パス、ヒント、NULL サンプルを照合 |
| 分散と標準偏差も必要 | [COUNT、SUM、SUMSQ](#query-sumsq-stddev-rollup) で計算 |
| 週や月の区間の開始が異なる | [origin と接続のタイムゾーン](#query-week-month-year-day-timezone-origin-rollup)を確認 |

<a id="query-syntax-rollup"></a>

## 明示的な ROLLUP クエリ {#explicit-rollup-queries}

```text
rollup(time_unit, period, basetime_column [, origin])
```

| 引数 | 意味と範囲 |
|---|---|
| time_unit | SECOND/SEC、MINUTE/MIN、HOUR、DAY、WEEK、MONTH、YEAR。大文字・小文字は区別しない |
| period | 正の整数リテラル。列名やパラメーターのプレースホルダーは不可 |
| basetime_column | 元の時間軸 TAG の BASETIME 列 |
| origin | 省略時はタイムゾーンのオフセットを反映した既定の基準点。明示時は単位別の制約を確認 |

戻り値は DATETIME のバケットです。保存済み集計の最小間隔より細かい結果は復元できません。適用可能な ROLLUP がない場合は、生データのスキャンへ自動的に切り替わらず、エラーになります。
元データの集計が必要なら、DATE_TRUNC/DATE_BIN + GROUP BY のクエリを別途作成してください。

## 準備と基本クエリ {#preparation-and-basic-queries}

```sql
CREATE TAG TABLE ch6_query (
    name VARCHAR(32) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE,
    quality INTEGER
);
CREATE ROLLUP ch6_query_sec ON ch6_query(value) INTERVAL 1 SEC;
INSERT INTO ch6_query VALUES ('TEMP_01', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 10.0, 1);
INSERT INTO ch6_query VALUES ('TEMP_01', TO_DATE('2026-01-01 00:00:30', 'YYYY-MM-DD HH24:MI:SS'), 20.0, 1);
INSERT INTO ch6_query VALUES ('TEMP_01', TO_DATE('2026-01-01 00:01:00', 'YYYY-MM-DD HH24:MI:SS'), 30.0, 1);
INSERT INTO ch6_query VALUES ('TEMP_02', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 100.0, 1);
EXEC TABLE_FLUSH(ch6_query);
ALTER ROLLUP ch6_query_sec FORCE;

SELECT name, rollup('min', 1, time) AS bucket,
       COUNT(value), SUM(value), MIN(value), MAX(value), AVG(value)
  FROM ch6_query
 WHERE time >= TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS')
   AND time < TO_DATE('2026-01-01 00:02:00', 'YYYY-MM-DD HH24:MI:SS')
 GROUP BY name, bucket ORDER BY name, bucket;
```

TEMP_01 の 00:00 は COUNT=2、SUM=30、AVG=15、00:01 は 1、30、30 です。TEMP_02 の 00:00 は 1、100、100 です。
SELECT で name を返す場合は、GROUP BY にも name を指定します。name を省略すると複数タグをまとめた集計になるため、単位の異なるセンサーを混在させないでください。

<a id="rollup-pick"></a>

## 候補選択とヒント {#candidate-selection-and-hints}

1. ROLLUP_TABLE ヒントがある場合は、その候補の互換性を検査します。
2. 自動選択では、集計列・JSON パス・モードと要求間隔に合う候補を探します。
3. 条件なしの候補を先に探し、なければ条件付き候補を含めて検索します。
4. 以下のソート定義・NULL に関する優先規則を適用した後、適用可能な最大の間隔を選びます。同じ間隔では先に登録された候補を維持します。

通常か拡張かだけで「通常が常に優先される」と断定しないでください。条件付き ROLLUP しかない場合はフィルタリング済みデータが自動選択され得るため、結果が表すサンプル集合を確認します。
特定の集計を必ず使用する必要がある場合は、ヒントを明示してください。

複合キーの FIRST/LAST（8.5 系では 8.5.13 から、8.7 系では 8.7.3 から対応）は、保存されたキーのリストと方向が一致する候補だけを使います。
従来の時刻だけの EXT では不十分です。両方を使える通常の集計では、同じ WHERE 条件の区分内で、値列が NULL を許可する場合に並べ替え定義のない候補を優先します。
NOT NULL が確認できれば同等に扱い、COUNT(*) だけでは NOT NULL と推定しません。その後、最も大きい有効な周期を選択します。切り替え時は NULL バケットの違いで SUM や COUNT も変わることがあるため、一緒に検算してください。
[選択規則](/ja/dbms/tables/rollup/extension-rollup/#ordered-rollup-selection)を確認してください。

複合 FIRST/LAST は EXTENSION であるだけでなく、キー・方向も一致する必要があります。存在するが不一致の ROLLUP_TABLE 対象は`ERR-02813` （`Token = ROLLUP ordering mismatch, Unit = 0`）、存在しない対象は`ERR-02025`です。
先行する ROLLUP 検証のエラーが優先される場合もあります。

```sql
SELECT /*+ ROLLUP_TABLE(ch6_query_sec) */
       rollup('min', 1, time) AS bucket, AVG(value)
  FROM ch6_query WHERE name = 'TEMP_01'
 GROUP BY bucket ORDER BY bucket;
```

### 保存した ROLLUP の間隔と照会時のバケット {#stored-rollup-intervals-and-query-buckets}

現在の候補間隔検査では、SEC 要求を period 秒、MIN 要求を period 分として計算します。HOUR および DAY/WEEK/MONTH/YEAR 要求は、候補選択段階で period 時間を基準に検査し、選択した統計を要求されたカレンダー・時間バケットへ再集計します。

したがって、`rollup('day', 1, time)`のために 24 HOUR ROLLUP を作成すれば自動的に使用できるとは考えないでください。
この要求では 1 時間の基準に合う HOUR/MIN/SEC 候補を検討します。作成時の INTERVAL と結果バケットの意味を区別し、実際の実行計画を確認してください。

## 集計関数とサンプル {#aggregate-functions-and-samples}

通常の数値 ROLLUP は MIN、MAX、SUM、COUNT、AVG、SUMSQ をサポートします。ROLLUP クエリの FIRST/LAST には EXTENSION が必要です。
Custom の結果は通常の TAG に保存されるため、[Custom の再集計](/ja/dbms/tables/rollup/custom-rollup/)の合計・件数の規則を使用します。
JSON ドキュメント全体の集計における COUNT は、[JSON の節](/ja/dbms/tables/rollup/json-summarized-rollup/)で別途説明します。

<a id="query-sumsq-stddev-rollup"></a>

<a id="sumsq-variance-and-standard-deviation-ref"></a>

### SUMSQ と分散・標準偏差 {#sumsq-variance-and-standard-deviation}

ROLLUP クエリは STDDEV、STDDEV_POP、VARIANCE、VAR_POP に直接対応していません。`rollup()` クエリでこれらの関数を使うと `ERR-02816: Only rollup column with aggregate function can be referenced in ROLLUP SELECT query.` が発生します。
区間ごとの分散や標準偏差は加算して再集計できないためです。2 区間の標準偏差を平均しても、全区間の標準偏差にはなりません。

ROLLUP には値の二乗和 SUMSQ が COUNT、SUM とともに保存されます。3 つとも加算できるため、保存間隔より大きなバケットにまとめ直して、照会時に分散と標準偏差を計算できます。
通常の ROLLUP と EXTENSION ROLLUP はどちらも SUMSQ を含みます。

| 値 | 計算式 |
|---|---|
| 母分散 | `SUMSQ/N - (SUM/N)^2` |
| 母標準偏差 | 母分散の平方根 |
| 不偏分散 | `(SUMSQ - SUM^2/N) / (N-1)` |
| 標本標準偏差 | 不偏分散の平方根 |

N は`COUNT(value)`であり、NULL を除いた有効値の個数です。

ROLLUP のクエリブロックにはサポートされる集計だけを置き、分散と標準偏差はインラインビューの外で計算します。COUNT、SUM、SUMSQ を一度だけ読み取り、派生計算を分離するため、計算式を変更しても ROLLUP クエリ部分はそのまま使用できます。

```sql
SELECT bucket, n, s, sq,
       sq/n - POWER(s/n, 2)       AS var_pop,
       SQRT(sq/n - POWER(s/n, 2)) AS stddev_pop
  FROM (
      SELECT rollup('min', 1, time) AS bucket,
             COUNT(value)           AS n,
             SUM(value)             AS s,
             SUMSQ(value)           AS sq
        FROM ch6_query WHERE name = 'TEMP_01'
       GROUP BY bucket
  ) t
 ORDER BY bucket;
```

00:00 バケットには 10 と 20 があるため、n=2、s=30、sq=500 で、母分散は 25、母標準偏差は 5 です。00:01 バケットは値が 1 つなので母分散と母標準偏差はどちらも 0 です。

不偏分散の分母は `N-1` なので、先に値が 1 つのバケットを判別する必要があります。この判定もインラインビューの外側で行います。`ELSE NULL` を明示すると `ERR-02042` が発生するため、`ELSE` は省略します。

```sql
SELECT bucket, n,
       CASE WHEN n > 1
            THEN (sq - POWER(s, 2)/n) / (n - 1)
            END AS var_samp
  FROM (
      SELECT rollup('min', 1, time) AS bucket,
             COUNT(value)           AS n,
             SUM(value)             AS s,
             SUMSQ(value)           AS sq
        FROM ch6_query WHERE name = 'TEMP_01'
       GROUP BY bucket
  ) t
 ORDER BY bucket;
```

00:00 バケットの不偏分散は 50、値が 1 つの 00:01 バケットは NULL です。値が 1 つの区間を結果から除くにはインラインビューの外側で `WHERE n > 1` を使います。
元テーブルの `VARIANCE` と `STDDEV` は同じ区間で NULL ではなく 0 を返すので、両方の結果を使う場合は表示方法をそろえます。

| 区間 | 標本数 | 母分散 | 母標準偏差 | 上記 CASE 式による不偏分散 |
|---|---:|---:|---:|---:|
| 00:00 | 2 | 25 | 5 | 50 |
| 00:01 | 1 | 0 | 0 | NULL |

上の母分散と母標準偏差を元データの `VAR_POP`、`STDDEV_POP` と照合してください。`VARIANCE` や `STDDEV` と比較する場合は、標本が 1 つの区間の表示方法もそろえます。
平均が大きくばらつきが小さいほど、どちらの計算式でも有効桁数が減る場合があります。たとえば値が 100000 付近で小数部だけ変動すると、`SUMSQ/N` と `(SUM/N)^2` がほぼ同じ大きさになり、差を取ると桁落ちが生じます。
浮動小数点誤差で分散が小さな負数になると `SQRT` の結果も有効ではありません。精度が重要な区間では元テーブルの `STDDEV`、`VAR_POP` の結果と比較して使える範囲を確認します。

<a id="query-week-month-year-day-timezone-origin-rollup"></a>

## 暦単位と origin {#calendar-units-and-origin}

同じ準備データを使用し、月単位の結果と月曜日を基準にした週単位を確認します。

```sql
SELECT rollup('month', 1, time, '2000-01-01 00:00:00') AS bucket,
       SUM(value), COUNT(value), AVG(value)
  FROM ch6_query WHERE name = 'TEMP_01'
 GROUP BY bucket ORDER BY bucket;

SELECT rollup('week', 1, time, '1970-01-05 00:00:00') AS bucket, AVG(value)
  FROM ch6_query WHERE name = 'TEMP_01'
 GROUP BY bucket ORDER BY bucket;
```

| クエリの単位 | 区間の開始 | 確認する結果 |
|---|---|---|
| 月 | 2026 年 1 月 1 日 | 合計 60、有効件数 3、平均 20 |
| 週 | 2025 年 12 月 29 日 | 平均 20 |

週単位の結果が前年になるのは、月曜日を区間の開始日にしたためです。2026 年 1 月 1 日はその月曜日に始まる週に含まれます。月と年の origin はタイムゾーンの解釈後に月の 1 日である必要があり、結果は対応する月の境界の午前 0 時です。
任意の日付や時刻オフセットで月次業務の開始時刻をずらす機能ではありません。日や週など固定間隔の origin と、月や年の暦による計算を区別してください。

文字列の意味は接続タイムゾーンと併せて確認してください。DST が自動的に業務カレンダーに合うと考えず、境界前後の元データの DATE_BIN 集計と比較してください。
保存済み集計を分割する必要がある origin や検索境界では、元データと同じ結果を期待できるか検証します。

## クリーンアップ {#clean-up}

```sql
DROP ROLLUP ch6_query_sec;
DROP TABLE ch6_query;
```
