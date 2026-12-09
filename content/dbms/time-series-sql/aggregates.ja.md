---
type: docs
title: '13.7 選択集計と補正合計'
weight: 70
toc: true
aliases:
  - /dbms-8.9/time-series-sql/aggregates/
---

{{< dbms_since "v8.9.0" >}}

この節では2つの問題を扱います。

1つは、**ある基準で選んだ行の別の列**を取得する場合です。
MAX(VALUE)は最大値を返しますが、その値を持つ設備名は返しません。
`ARG_MAX(設備, VALUE)` なら、返す値と選択基準を分けて指定できます。

もう1つは、大きな値と小さな値が混在する合計です。
浮動小数点の加算は桁の差が大きいと小さな値を失います。
KSUMとNSUMは失われる部分を補正項に集めて誤差を抑えます。

| 関数 | 意味 |
|---|---|
| FIRST_NOT_NULL(value) | 入力順で最初のNULLでない値 |
| LAST_NOT_NULL(value) | 入力順で最後のNULLでない値 |
| ARG_MIN(value,key) | 最小の有効keyを持つ行のvalue |
| ARG_MAX(value,key) | 最大の有効keyを持つ行のvalue |
| KSUM(value) | 補正項を使う浮動小数点合計 |
| NSUM(value) | 大小の異なる値の累積を補正する合計 |

FIRST_NOT_NULLとLAST_NOT_NULLの最初・最後は、**時刻ではなく入力順**です。
時刻順への自動整列は行わないため、派生問い合わせにORDER BYを指定して順序を固定してください。
順序で結果は変わります（例1、2）。

ARG_MINとARG_MAXには次の規則があります。

- keyが同じ場合は、先に入力された行を保持します。
- 選んだ行のvalueがNULLなら、そのままNULLを返します。値のある次の候補には進みません（例1）。

keyがNULLまたはNaNの行は候補から除外します。
結果はvalueの型、DECIMALの精度とスケール、ARRAYペイロードを保ちます。空入力はNULLです。
ARRAYはARG_MIN/ARG_MAXの比較keyには使えません。

KSUMはKahan、NSUMはNeumaierアルゴリズムです。入力をDOUBLEに変換し、結果もDOUBLEです。
NULLと非有限値を除外し、有効入力がない場合、累積または最終結果が非有限値の場合はNULLを返します。

補正合計も有限精度の浮動小数点計算です。
誤差を減らしますが、すべての入力で数学的な正解を保証するわけではありません（例7）。
金額など正確な小数計算が必要ならDECIMAL型を検討してください。

構文は[選択集計と補正合計の関数リファレンス](../../reference/sql/functions/aggregation/#first_not_null)を参照してください。
TS13_AGGのK=1のVは入力順にNULL、20、30、40、Qは4、2、2、NULLです。
K=2の1行はVもQもNULLです。

[共通の準備と後片付け](../#실습-준비)に従い、setup.sqlを実行してから例を試します。

## 例を選ぶ

| 番号 | 目的 | 実行 |
|---|---|---|
| 1 | [入力順と極値キーで選ぶ](#example-1) | 正常系 |
| 2 | [入力順を逆にして同順位の選択を比較する](#example-2) | 正常系 |
| 3 | [NULLのvalueを入力から明示的に除く](#example-3) | 正常系 |
| 4 | [valueとkeyがすべてNULLの場合](#example-4) | 正常系 |
| 5 | [入力がない集計](#example-5) | 正常系 |
| 6 | [DECIMALペイロードの型を保つ](#example-6) | 正常系 |
| 7 | [大きな値の相殺でKSUMとNSUMを比較する](#example-7) | 正常系 |
| 8 | [通常の有効な観測を補正合計する](#example-8) | 正常系 |
| 9 | [ARRAYは選択keyに使えない](#example-9) | エラー確認 |
| 10 | [選択集計の引数数が一致しない](#example-10) | エラー確認 |

## 1. 入力順と極値キーで選ぶ {#example-1}

ORDER BY IDで順序を固定しています。

- FIRST_NOT_NULL(V)は最初のNULLを飛ばし20を返します。
- LAST_NOT_NULL(V)は最後の非NULL値40です。
- ARG_MIN(V,Q)は最小Q=2の2行から先の行を選び、V=20を返します。
- ARG_MAX(V,Q)は最大Q=4の先頭行を選びます。そのVはNULLなので、結果も**NULL**です。

ARG_MAXがNULLでも、候補なしとは限りません。
選んだ行の値がNULLという場合があり、別の非NULL候補に切り替えることはありません。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/aggregates/01.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/aggregates/01.json)

```sql
SELECT FIRST_NOT_NULL(V),LAST_NOT_NULL(V),ARG_MIN(V,Q),ARG_MAX(V,Q) FROM (SELECT ID,K,V,Q,P FROM TS13_AGG  ORDER BY ID) s;
```

結果は**1行**です。

| FIRST_NOT_NULL(V) | LAST_NOT_NULL(V) | ARG_MIN(V,Q) | ARG_MAX(V,Q) |
| --- | --- | --- | --- |
| 20 | 40 | 20 | NULL |

## 2. 入力順を逆にして同順位の選択を比較する {#example-2}

ORDER BY ID DESCに変えるだけで3つの結果が変わります。
FIRST_NOT_NULLは40、LAST_NOT_NULLは20と逆転します。
ARG_MIN(V,Q)も、同じQ=2のうち、この順序で先に現れる行のV=30を返します。

同じデータでも結果が変わるため、ORDER BYで入力順を固定してください。
指定しない場合は実行ごとに結果が変わることがあります。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/aggregates/02.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/aggregates/02.json)

```sql
SELECT FIRST_NOT_NULL(V),LAST_NOT_NULL(V),ARG_MIN(V,Q),ARG_MAX(V,Q) FROM (SELECT ID,K,V,Q,P FROM TS13_AGG  ORDER BY ID DESC) s;
```

結果は**1行**です。

| FIRST_NOT_NULL(V) | LAST_NOT_NULL(V) | ARG_MIN(V,Q) | ARG_MAX(V,Q) |
| --- | --- | --- | --- |
| 40 | 20 | 30 | NULL |

## 3. NULLのvalueを入力から明示的に除く {#example-3}

`WHERE V IS NOT NULL` で値のない行を先に除きます。
例1ではNULLだったARG_MAX(V,Q)が20になります。
Q=4の行が入力から外れ、残る最大keyが2になるためです。
「値がある行の中でkeyが最大の行」を選ぶには、このように先に絞ります。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/aggregates/03.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/aggregates/03.json)

```sql
SELECT FIRST_NOT_NULL(V),LAST_NOT_NULL(V),ARG_MIN(V,Q),ARG_MAX(V,Q) FROM (SELECT ID,K,V,Q,P FROM TS13_AGG WHERE V IS NOT NULL ORDER BY ID) s;
```

結果は**1行**です。

| FIRST_NOT_NULL(V) | LAST_NOT_NULL(V) | ARG_MIN(V,Q) | ARG_MAX(V,Q) |
| --- | --- | --- | --- |
| 20 | 40 | 20 | 20 |

## 4. valueとkeyがすべてNULLの場合 {#example-4}

K=2の1行はVもQもNULLで、4つの結果はすべてNULLです。
FIRST_NOT_NULLには非NULL値がなく、ARG_MINとARG_MAXには有効keyがありません。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/aggregates/04.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/aggregates/04.json)

```sql
SELECT FIRST_NOT_NULL(V),LAST_NOT_NULL(V),ARG_MIN(V,Q),ARG_MAX(V,Q) FROM (SELECT ID,K,V,Q,P FROM TS13_AGG WHERE K=2 ORDER BY ID) s;
```

結果は**1行**です。

| FIRST_NOT_NULL(V) | LAST_NOT_NULL(V) | ARG_MIN(V,Q) | ARG_MAX(V,Q) |
| --- | --- | --- | --- |
| NULL | NULL | NULL | NULL |

## 5. 入力がない集計 {#example-5}

ID<0で入力を0行にすると、同じくすべてNULLです。
例4と同じ結果なので、NULLだけでは入力なしとNULL入力を区別できません。
区別する必要がある場合はCOUNT(*)も取得してください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/aggregates/05.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/aggregates/05.json)

```sql
SELECT FIRST_NOT_NULL(V),LAST_NOT_NULL(V),ARG_MIN(V,Q),ARG_MAX(V,Q) FROM (SELECT ID,K,V,Q,P FROM TS13_AGG WHERE ID<0 ORDER BY ID) s;
```

結果は**1行**です。

| FIRST_NOT_NULL(V) | LAST_NOT_NULL(V) | ARG_MIN(V,Q) | ARG_MAX(V,Q) |
| --- | --- | --- | --- |
| NULL | NULL | NULL | NULL |

## 6. DECIMALペイロードの型を保つ {#example-6}

DECIMAL列Pに同じ選択集計を適用すると、20.25、40.25、20.25になります。
DOUBLEへ変換せず、**元の型と精度を保持**します。ARRAYのペイロードも同様です。
金額を選択する場合にも、元の桁数を保てます。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/aggregates/06.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/aggregates/06.json)

```sql
SELECT FIRST_NOT_NULL(P),LAST_NOT_NULL(P),ARG_MIN(P,Q) FROM (SELECT ID,K,V,Q,P FROM TS13_AGG  ORDER BY ID) s;
```

結果は**1行**です。

| FIRST_NOT_NULL(P) | LAST_NOT_NULL(P) | ARG_MIN(P,Q) |
| --- | --- | --- |
| 20.25 | 40.25 | 20.25 |

## 7. 大きな値の相殺でKSUMとNSUMを比較する {#example-7}

入力は `1e16`、`1`、`-1e16` で、数学的な答えは**1**です。
DOUBLEでは1e16に1を足しても小さい1を表現できず、そこから1e16を引くと0になります。

| 関数 | 結果 | 説明 |
|---|---|---|
| SUM | 0 | 補正せずに加算し1を失います。 |
| KSUM | 0 | この順序ではKahan補正でも1を復元できません。 |
| NSUM | 1 | Neumaier補正で1を復元します。 |

KSUMが常にSUMより優れるわけではなく、NSUMも常に正確とは限りません。
桁の差が大きい合計では、実データで3つを比較してください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/aggregates/07.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/aggregates/07.json)

```sql
SELECT SUM(V),KSUM(V),NSUM(V) FROM (SELECT ID,V FROM TS13_SUM ORDER BY ID) s;
```

結果は**1行**です。

| SUM(V) | KSUM(V) | NSUM(V) |
| --- | --- | --- |
| 0 | 0 | 1 |

## 8. 通常の有効な観測を補正合計する {#example-8}

K=1のVはNULL、20、30、40で、KSUMもNSUMも90です。
NULLを除外して加算し、桁の差が大きくなければ結果は同じになります。
通常の計測値では、必ずしも補正合計が必要とは限りません。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/aggregates/08.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/aggregates/08.json)

```sql
SELECT KSUM(V),NSUM(V) FROM TS13_AGG WHERE K=1;
```

結果は**1行**です。

| KSUM(V) | NSUM(V) |
| --- | --- |
| 90 | 90 |

## 9. ARRAYは選択keyに使えない {#example-9}

ARRAYはこの比較keyとして大小を並べられず、指定すると拒否されます。
valueには使えてもkeyには使えない点に注意してください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/aggregates/09.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/aggregates/09.json)

```sql
SELECT ARG_MIN(V,AR) FROM TS13_RAW;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2037 - Function [ARG_MIN] argument data type does not match.
```

## 10. 選択集計の引数数が一致しない {#example-10}

ARG_MAXにはvalueとkeyの2引数が必要です。
1引数では選択基準がないため拒否されます。単なる最大値が必要ならMAXを使ってください。

[SQLをダウンロード](/assets/dbms-8.9/time-series-sql/aggregates/10.sql) · [全結果JSON](/assets/dbms-8.9/time-series-sql/aggregates/10.json)

```sql
SELECT ARG_MAX(V) FROM TS13_AGG;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2036 - Function [ARG_MAX] has an invalid argument.
```
