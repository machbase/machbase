---
type: dbms-v2
title: PIVOT · 行を比較用の列に展開
weight: 80
toc: true
original: /ja/dbms/time-series-sql/pivot/
description: 同じ時刻の温度と振動が別々の行にある場合、1 行の別々の列に展開します。
---

{{< v2-path "ピボットキーの選択" "各行の基準時刻" "列にする名前" "同じ組み合わせを集計" "結果の列" >}}

レポートの列が決まっている場合は、`IN` リストに名前と順序を指定します。新しいタグに応じて列を変えるには[動的リスト](#example-6)を使い、SQL を再準備して結果の列構成を確認します。

{{< dbms_since "v9.0.0" >}}

{{< dbms_since >}} 単一の集計と固定の IN リストは 8.5 系列でも利用できます。複数の集計、別名、明示的な GROUP BY、IN (SELECT ...) は 9.0 系列から使用できます。

時系列は通常、タグ名・時刻・値の縦形式で保存します。複数設備の温度を並べて比較したい場合は、タグごとの**列**が必要です。PIVOT は縦形式の観測を列に展開します。

```text
縦持ちのデータ                 PIVOT の結果（比較用）
K  V                           K1   K2
1  20                          74   12
1  24       ──PIVOT──▶
1  30
2  5
2  7
```

次の例は `TS13_PIVOT` を使います。K=1 の 3 行の V は 20、24、30、K=2 の 2 行は 5、7 です。K=3 の行はありません。図は時刻列を除き、全期間を合計した例です。時刻ごとに比較するには、内側の SELECT に時刻を残します。機器ごとに測定時刻が異なる場合は、[SAMPLE BY](/ja/dbms-v2/query/sample/) で区間の開始をそろえた結果を使えます。

列名と順序は次のように決まります。

- IN の記述順が結果の列順になります（例 5）。
- 集計が 1 つなら IN の別名が列名になります（`K1`）。
- 集計が複数ある場合は `INの別名_集計の別名` になります（`K1_TOTAL`、`K1_N`）。例 3 を参照してください。
- セルには `AVG(V)+1` のように集計結果を使う式も指定できます（例 4）。

`GROUP BY` を省略すると、FOR キーと集計の引数を除く **すべての入力列が自動的にグループキー** になります。派生クエリに不要な列が 1 つでも残ると、グループが細かく分かれ、意図した比較表になりません。例 1 と例 7 を比較すると違いが分かります。比較の軸を正確に決めるには `GROUP BY` を明示してください。

## 0 と NULL の読み方 {#interpret-zero-and-null}

| 状況 | SUM(V) | COUNT(V) | 解釈 |
|---|---:|---:|---|
| このグループの対象キーに値 0 が 1 件ある | 0 | 1 | 実測値が 0 |
| 対象キーの値がすべて NULL | NULL | 0 | 加算する値なし |
| グループは存在するが対象キーの入力行がない | NULL | 0 | [例 3](#example-3) の K3 |
| 外部結合でピボット結果の行に一致しない | NULL | NULL | 結果の行全体が未一致 |

`COUNT(V)` が数えるのは値が入っている行だけです。NULL だけが入力された場合と、入力が 1 件もなかった場合を区別するには、元の行数も確認してください。

## クエリ結果から列の一覧を作る {#build-the-column-list-from-a-query}

`IN` 内の SELECT でキーの一覧を取得することもできます（[例 6](#example-6)）。ただし、**結果の列構成はステートメントの準備時に確定します**。同じ準備済みステートメントを再実行しても、その間に増えたキーの列は追加されません。

| 手順 | 元データのキー | 準備済みステートメントの結果列 |
|---|---|---|
| 最初の準備 | 1, 2 | 1, 2 |
| キー 3 の追加後に同じステートメントを再実行 | 1, 2, 3 | 1, 2 |
| SQL を再準備 | 1, 2, 3 | 1, 2, 3 |

アプリケーションでは SQL を再準備し、新しい列一覧を読み直してください。保存済みの VIEW に列を増やすには、[ビュー定義を置き換えます](/ja/dbms-v2/sql/syntax/view-syntax/#replace-a-view-definition)。

動的 IN を使うとコードにキーの一覧を書かずに済みます。列を増やすには再準備が必要です。列の順序は IN 内の SELECT の `ORDER BY` で決めます。この SELECT ではバインド変数は使用できません。

同じキーの重複は ERR-02385 です（例 8）。異なるキーが同じ列名になる場合、空の IN 一覧、複数列を返す動的 IN（例 9）もエラーです。文字列 `'NULL'` と SQL NULL は別のキーです。

構文は[PIVOT の BNF](/ja/dbms-v2/sql/syntax/pivot-syntax/#pivot-bnf)を参照してください。

[共通の準備と後片付け](/ja/dbms-v2/query/#exercise-setup)を確認し、`setup.sql` を実行してから以下の SQL を試してください。

## 例を選ぶ {#choose-an-example}

| 番号 | 目的 | 実行 |
| --- | --- | --- |
| 1 | [固定のピボット列と空のセルを確認](#example-1) | 正常終了 |
| 2 | [空のセルで COUNT は 0 を返す](#example-2) | 正常終了 |
| 3 | [複数の集計を使ったときの列順を確認](#example-3) | 正常終了 |
| 4 | [集計結果を使ってセルの値を計算](#example-4) | 正常終了 |
| 5 | [IN で出力列の順序を指定する](#example-5) | 正常終了 |
| 6 | [動的 IN の列が準備時に確定することを確認](#example-6) | 正常終了 |
| 7 | [GROUP BY でグループのキーを明示](#example-7) | 正常終了 |
| 8 | [ピボットキーが重複した場合](#example-8) | エラーの確認 |
| 9 | [動的 IN が複数の列を返す場合](#example-9) | エラーの確認 |

## 1. 固定のピボット列と空のセルを確認 {#example-1}

K の 1、2、3 を K1、K2、K3 に展開します。K1 は `20 + 24 + 30 = 74`、K2 は `5 + 7 = 12` です。K=3 の入力はなく、K3 は NULL です。GROUP BY を省略し、派生入力が K と V だけなので、残るグループキーはなく全体が 1 行になります。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/pivot/01.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/pivot/01.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(SUM(V) FOR K IN (1 AS K1,2 AS K2,3 AS K3));
```

結果は **1 行** です。

| K1 | K2 | K3 |
| --- | --- | --- |
| 74 | 12 | NULL |


## 2. 空のセルで COUNT は 0 を返す {#example-2}

集計だけを `COUNT(V)` に変えました。例 1 で NULL だった K3 はここでは **0** です。`COUNT(V)` の 0 は集計できる値がなかったことを示します。`SUM(V)` が 0 の場合と区別するために、両方を取得してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/pivot/02.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/pivot/02.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(COUNT(V) FOR K IN (1 AS K1,2 AS K2,3 AS K3));
```

結果は **1 行** です。

| K1 | K2 | K3 |
| --- | --- | --- |
| 3 | 2 | 0 |


## 3. 複数の集計を使ったときの列順を確認 {#example-3}

集計が 2 つの場合、列名は `INの別名_集計の別名` となり、`K1_TOTAL`、`K1_N`、`K2_TOTAL`、`K2_N` … の順に並びます。キーごとに集計式の順で列が作られます。K3 の TOTAL は NULL、N は 0 で、例 1 と例 2 の違いを同じ行で確認できます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/pivot/03.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/pivot/03.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(SUM(V) AS TOTAL,COUNT(V) AS N FOR K IN (1 AS K1,2 AS K2,3 AS K3));
```

結果は **1 行** です。

| K1_TOTAL | K1_N | K2_TOTAL | K2_N | K3_TOTAL | K3_N |
| --- | --- | --- | --- | --- | --- |
| 74 | 3 | 12 | 2 | NULL | 0 |


## 4. 集計結果を使ってセルの値を計算 {#example-4}

`AVG(V)+1` のような式をセルに指定できます。K1 は `74 / 3 + 1 = 25.66666667`、K2 は `12 / 2 + 1 = 7` です。補正値の加算や単位変換に使えます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/pivot/04.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/pivot/04.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(AVG(V)+1 AS ADJUSTED FOR K IN (1 AS K1,2 AS K2));
```

結果は **1 行** です。

| K1_ADJUSTED | K2_ADJUSTED |
| --- | --- |
| 25.66666667 | 7 |


## 5. IN で出力列の順序を指定する {#example-5}

IN を `2 AS K2, 1 AS K1` と書くと、出力も K2、K1 の順です。キーの大小や名前順ではなく、指定した順序に従います。表示したい順序で IN を記述してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/pivot/05.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/pivot/05.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(SUM(V) FOR K IN (2 AS K2,1 AS K1));
```

結果は **1 行** です。

| K2 | K1 |
| --- | --- |
| 12 | 74 |


## 6. 動的 IN の列が準備時に確定することを確認 {#example-6}

`IN (SELECT DISTINCT K FROM TS13_PIVOT ORDER BY K)` でキー一覧を取得します。別名がないため、列名はキー値そのものの 1 と 2 です。この構成は prepare 時に固定され、後から K=3 のデータを追加しても、同じ準備済み文の再実行だけでは列は増えません。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/pivot/06.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/pivot/06.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(SUM(V) FOR K IN (SELECT DISTINCT K FROM TS13_PIVOT ORDER BY K));
```

結果は **1 行** です。

| 1 | 2 |
| --- | --- |
| 74 | 12 |


## 7. GROUP BY でグループのキーを明示 {#example-7}

`GROUP BY ID` を指定したので ID ごとに 1 行が返ります。各 ID の K は 1 つだけなので、値が入る列も 1 つで、残りは NULL です。ID 1～3 は K1、ID 4～5 は K2 に値が入ります。

この入力では GROUP BY を省略しても、残った ID が自動グループキーとなり同じ結果です。比較表を作るには、例 1 のように派生入力から ID を除くか、GROUP BY で必要な軸だけを指定してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/pivot/07.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/pivot/07.json)

```sql
SELECT * FROM (SELECT ID,K,V FROM TS13_PIVOT) PIVOT(SUM(V) FOR K IN(1 AS K1,2 AS K2) GROUP BY ID) ORDER BY ID;
```

結果は **5 行** です。

| ID | K1 | K2 |
| --- | --- | --- |
| 1 | 20 | NULL |
| 2 | 24 | NULL |
| 3 | 30 | NULL |
| 4 | NULL | 5 |
| 5 | NULL | 7 |


## 8. ピボットキーが重複した場合 {#example-8}

`IN(1 AS A, 1 AS B)` は同じキー 1 が重複し、エラーになります。別名が違っても、IN 一覧のキーは相互に異なる必要があります。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/pivot/08.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/pivot/08.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(SUM(V) FOR K IN(1 AS A,1 AS B));
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2385 - PIVOT IN values must be distinct.
```


## 9. 動的 IN が複数の列を返す場合 {#example-9}

動的 IN の SELECT が K と V の 2 列を返すためエラーになります。列を作るキーだけを決める検索なので 1 列である必要があります。`SELECT DISTINCT K ...` のようにキーの列だけを返してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/pivot/09.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/pivot/09.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(SUM(V) FOR K IN(SELECT K,V FROM TS13_PIVOT));
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2010 - Syntax error: near token (E_PIVOT_SCHEMA_ARITY).
```
