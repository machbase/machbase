---
type: dbms-v2
title: SAMPLE BY と FILL
weight: 30
toc: true
original: /ja/dbms/time-series-sql/sample/
description: 観測を時間区間に分けて件数と平均を計算し、入力のない区間に何を表示するかを決めます。
---

{{< dbms_since "v9.0.0" >}}

{{< v2-lab "buckets" "同じ 18 件の観測を異なる間隔で集計" >}}

グラフは `TS13_MOTOR` の実測値 18 件を時間区間ごとにまとめます。1 つの区間を **バケット** と呼びます。たとえば 5 秒間隔の最初のバケットは 0 秒以上 5 秒未満です。0 秒の 0 と 4 秒の 16 が入り、平均は 8 です。

| グラフの間隔 | 観測がある区間の数 | 最初の区間の測定時刻 | 最初の区間の平均 |
|---|---:|---|---:|
| 1 秒 | 18 | 0 秒 | 0 |
| 2 秒 | 18 | 0 秒 | 0 |
| 5 秒 | 11 | 0 秒、4 秒 | 8 |
| 10 秒 | 6 | 0 秒、4 秒、8 秒 | 約 26.67 |

`SAMPLE BY` は観測がある区間ごとに統計を計算します。空の区間を表示するには [FILL](/ja/dbms-v2/query/sample/fill/)、区間の開始時刻を決めるには [ALIGN TO](/ja/dbms-v2/query/sample/alignment/) を使います。集計値の代わりに一部の測定点をそのまま残す場合は [SUBSAMPLE](/ja/dbms-v2/query/subsample/) を参照してください。

| 節 | トピック |
|---|---|
| [時間区間ごとの集計](/ja/dbms-v2/query/sample/basic/) | 間隔、集計、系列 |
| [FILL の規則の比較](/ja/dbms-v2/query/sample/fill/) | 直前値、線形補間、定数、NULL |
| [LINEAR と MAX GAP](/ja/dbms-v2/query/sample/linear-gap/) | 補間の上限と実測 NULL |
| [入力範囲と出力範囲](/ja/dbms-v2/query/sample/bounds/) | 元の観測の WHERE と出力の FROM/TO |
| [ALIGN TO とタイムゾーン](/ja/dbms-v2/query/sample/alignment/) | 整列、タイムゾーン、夏時間 |
| [指定時刻のタグ集合の検索](/ja/dbms-v2/query/sample/tag-targets/) | メタデータのタグ集合と目標時刻 |


## 共通データと処理順序 {#common-data-and-processing-order}

[共通の実習準備](/ja/dbms-v2/query/#exercise-setup)で両方のテーブルを作成します。上のグラフはモーターの観測 18 件を使います。下の[基本集計](/ja/dbms-v2/query/sample/basic/)と空の区間を埋める例では、手計算で確かめやすいように `TS13_FILL` の 5 行を使います。

| NAME | 経過秒 | VALUE |
|---|---|---|
| A | 0 | 20 |
| A | 2 | 24 |
| A | 5 | 30 |
| B | 1 | 10 |
| B | 4 | 16 |

{{< v2-path "集計結果を読み解く順序" "WHERE で元の行を絞る" "機器別にバケットを集計" "FILL で空の区間を処理" "ウィンドウ計算" "結果を並べ替え" >}}

`WHERE` で先に除外した観測は `FILL` の根拠には使えません。[入力範囲と出力範囲](/ja/dbms-v2/query/sample/bounds/#example-3)は別々に決めましょう。PREV と LINEAR の期間はそれぞれの FILL 指定の中に書きます。別途有効化する設定は不要です。

## リファレンス {#reference}

句の順序と引数の制約は、[SAMPLE、FILL、ALIGN、EXPECT KEYS の BNF](/ja/dbms-v2/sql/syntax/sample-fill-syntax/)を参照してください。
