---
type: docs
title: '13.8 PIVOTで時系列を比較する'
weight: 80
toc: true
aliases:
  - /dbms-8.9/time-series-sql/pivot/
---

{{< dbms_since "v8.9.0" >}}

{{< dbms_since >}} 単一の集約と固定のINリストは8.5系でも利用できます。複数の集約、別名、明示的なGROUP BY、IN (SELECT ...)は8.9系から利用できます。

時系列は通常、タグ名・時刻・値の縦形式で保存します。
複数設備の温度を並べて比較したい場合は、タグごとの**列**が必要です。
PIVOTは縦形式の観測を列に展開します。

例えばK=1の20、24、30とK=2の5、7をSUMで展開すると、K1=74、K2=12の1行になります。
以下はTS13_PIVOTを使います。K=1が3行、K=2が2行で、K=3の行はありません。

列名と順序は次のように決まります。

- INの記述順が結果の列順になります（例5）。
- 集計が1つならINの別名が列名になります（K1）。
- 集計が複数なら `IN別名_集計別名` になります（K1_TOTAL、K1_N。例3）。
- セルには `AVG(V)+1` のように集計結果を使う式も指定できます（例4）。

GROUP BYを省略すると、FORキーと集計引数を除いた**入力の残りの列が自動でグループキー**になります。
派生入力に不要な列が混ざると、意図せずグループが細分化されます。
例1と例7を比較してください。比較軸を明確にするにはGROUP BYを指定します。

空のセルは関数ごとに異なり、COUNTは0、SUMとAVGはNULLです（例1、2）。
グループにデータがないNULLと、OUTER JOINの未一致によるNULLは意味が異なります。

INにSELECTを指定してキー一覧を取得することもできます（例6）。
ただし、**結果の列構成はprepare時に固定**されます。
準備済み文を再実行しても、その間に増えたキーの列は追加されません。新しい列が必要なら再prepareしてください。
動的INは実行のたびに列が増える機能ではなく、キーをコードに列挙せずに済む機能です。
列順はIN SELECTのORDER BYで決め、そのSELECTにバインドは使えません。

同じキーの重複はERR-02385です（例8）。異なるキーが同じ列名になる場合、空のIN一覧、
複数列を返す動的IN（例9）もエラーです。文字列 `'NULL'` とSQL NULLは別のキーです。

構文は[PIVOTのBNF](../../reference/sql/syntax/pivot-syntax/#pivot-bnf)を参照してください。

[共通の準備と後片付け](../#실습-준비)に従い、setup.sqlを実行してから例を試します。

## 例を選ぶ

| 番号 | 目的 | 実行 |
|---|---|---|
| 1 | [静的な系列列と空のセル](#example-1) | 正常系 |
| 2 | [空のセルのCOUNTは0になる](#example-2) | 正常系 |
| 3 | [複数集計と出力列の順序](#example-3) | 正常系 |
| 4 | [集計結果を使うセル式](#example-4) | 正常系 |
| 5 | [INの順序が出力列の順序になる](#example-5) | 正常系 |
| 6 | [prepareで決まる動的IN](#example-6) | 正常系 |
| 7 | [明示GROUP BYだけでグループを作る](#example-7) | 正常系 |
| 8 | [PIVOT値の重複は指定できない](#example-8) | エラー確認 |
| 9 | [動的INは複数列を返せない](#example-9) | エラー確認 |

## 1. 静的な系列列と空のセル {#example-1}

Kの1、2、3をK1、K2、K3に展開します。
K1は `20 + 24 + 30 = 74`、K2は `5 + 7 = 12` です。
K=3の入力はなく、K3はNULLです。
GROUP BYを省略し、派生入力がKとVだけなので、残るグループキーはなく全体が1行になります。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/pivot/01.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/pivot/01.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(SUM(V) FOR K IN (1 AS K1,2 AS K2,3 AS K3));
```

結果は**1行**です。

| K1 | K2 | K3 |
| --- | --- | --- |
| 74 | 12 | NULL |

## 2. 空のセルのCOUNTは0になる {#example-2}

同じ構成で集計をCOUNT(V)に変更します。
例1でNULLだったK3は、ここでは**0**です。
行が0件というCOUNTの答えは0、加える値がないというSUMの答えはNULLです。
空セルの意味を区別するにはCOUNTも取得してください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/pivot/02.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/pivot/02.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(COUNT(V) FOR K IN (1 AS K1,2 AS K2,3 AS K3));
```

結果は**1行**です。

| K1 | K2 | K3 |
| --- | --- | --- |
| 3 | 2 | 0 |

## 3. 複数集計と出力列の順序 {#example-3}

集計が2つなら列名は `IN別名_集計別名` で、
K1_TOTAL、K1_N、K2_TOTAL、K2_N…の順です。
キーごとに集計式の順で列が並びます。
K3はTOTALがNULL、Nが0で、例1と例2の違いを同じ行で確認できます。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/pivot/03.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/pivot/03.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(SUM(V) AS TOTAL,COUNT(V) AS N FOR K IN (1 AS K1,2 AS K2,3 AS K3));
```

結果は**1行**です。

| K1_TOTAL | K1_N | K2_TOTAL | K2_N | K3_TOTAL | K3_N |
| --- | --- | --- | --- | --- | --- |
| 74 | 3 | 12 | 2 | NULL | 0 |

## 4. 集計結果を使うセル式 {#example-4}

`AVG(V)+1` のような式をセルに指定できます。
K1は `74 / 3 + 1 = 25.66666667`、K2は `12 / 2 + 1 = 7` です。
補正値の加算や単位変換に使えます。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/pivot/04.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/pivot/04.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(AVG(V)+1 AS ADJUSTED FOR K IN (1 AS K1,2 AS K2));
```

結果は**1行**です。

| K1_ADJUSTED | K2_ADJUSTED |
| --- | --- |
| 25.66666667 | 7 |

## 5. INの順序が出力列の順序になる {#example-5}

INを `2 AS K2, 1 AS K1` と書くと、出力もK2、K1の順です。
キーの大小や名前順ではなく、指定した順序に従います。
表示したい順序でINを記述してください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/pivot/05.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/pivot/05.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(SUM(V) FOR K IN (2 AS K2,1 AS K1));
```

結果は**1行**です。

| K2 | K1 |
| --- | --- |
| 12 | 74 |

## 6. prepareで決まる動的IN {#example-6}

`IN (SELECT DISTINCT K FROM TS13_PIVOT ORDER BY K)` でキー一覧を取得します。
別名がないため、列名はキー値そのものの1と2です。
この構成はprepare時に固定され、後からK=3のデータを追加しても、同じ準備済み文の再実行だけでは列は増えません。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/pivot/06.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/pivot/06.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(SUM(V) FOR K IN (SELECT DISTINCT K FROM TS13_PIVOT ORDER BY K));
```

結果は**1行**です。

| 1 | 2 |
| --- | --- |
| 74 | 12 |

## 7. 明示GROUP BYだけでグループを作る {#example-7}

GROUP BY IDにより、IDごとに1行になります。
各IDにKは1つなので、1列だけに値が入り、それ以外はNULLです。
ID 1〜3はK1、ID 4〜5はK2に入ります。

この入力ではGROUP BYを省略しても、残ったIDが自動グループキーとなり同じ結果です。
比較表を作るには、例1のように派生入力からIDを除くか、GROUP BYで必要な軸だけを指定してください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/pivot/07.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/pivot/07.json)

```sql
SELECT * FROM (SELECT ID,K,V FROM TS13_PIVOT) PIVOT(SUM(V) FOR K IN(1 AS K1,2 AS K2) GROUP BY ID) ORDER BY ID;
```

結果は**5行**です。

| ID | K1 | K2 |
| --- | --- | --- |
| 1 | 20 | NULL |
| 2 | 24 | NULL |
| 3 | 30 | NULL |
| 4 | NULL | 5 |
| 5 | NULL | 7 |

## 8. PIVOT値の重複は指定できない {#example-8}

`IN(1 AS A, 1 AS B)` は同じキー1が重複し、エラーになります。
別名が違っても、IN一覧のキーは相互に異なる必要があります。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/pivot/08.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/pivot/08.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(SUM(V) FOR K IN(1 AS A,1 AS B));
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2385 - PIVOT IN values must be distinct.
```

## 9. 動的INは複数列を返せない {#example-9}

動的INのSELECTがKとVの2列を返すためエラーになります。
この問い合わせは列を作るキーだけを返すもので、1列である必要があります。
`SELECT DISTINCT K ...` のように記述してください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/pivot/09.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/pivot/09.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(SUM(V) FOR K IN(SELECT K,V FROM TS13_PIVOT));
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2010 - Syntax error: near token (E_PIVOT_SCHEMA_ARITY).
```
