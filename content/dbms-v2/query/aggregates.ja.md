---
type: dbms-v2
title: 行を選ぶ集計と誤差を補正する合計
weight: 70
toc: true
original: /ja/dbms/time-series-sql/aggregates/
description: 最大値を記録した時刻を調べます。合計の計算で小さな値が失われる場合も確認します。
---

{{< dbms_since "v9.0.0" >}}

アラームの重大度が最も高かった時点の **温度** を調べるには、重大度 `Q` が最大の行を選び、その行の温度 `V` を取り出します。`MAX(V)` で求められるのは、温度自体の最大値です。

| 求める結果 | 使う式 |
|---|---|
| 最高温度 | `MAX(V)` |
| 重大度 Q が最大の行の温度 | [ARG_MAX(V,Q)](/ja/dbms-v2/sql/functions/arg-max/) |
| 時刻順に見て最初の有効な温度 | [FIRST_NOT_NULL(V)](/ja/dbms-v2/sql/functions/first-not-null/) |
| 大きな正の値と負の値が相殺するときに小さな値が失われたかを確認 | [SUM、KSUM、NSUM の比較](#example-7) |

| 関数 | 意味 |
|---|---|
| FIRST_NOT_NULL(value) | 入力順で最初の NULL でない値 |
| LAST_NOT_NULL(value) | 入力順で最後の NULL でない値 |
| ARG_MIN(value,key) | 最小の有効 key を持つ行の value |
| ARG_MAX(value,key) | 最大の有効 key を持つ行の value |
| KSUM(value) | 補正項を使う浮動小数点合計 |
| NSUM(value) | 大小の異なる値の累積を補正する合計 |

FIRST_NOT_NULL と LAST_NOT_NULL の最初・最後は、**時刻ではなく入力順**です。時刻順への自動整列は行わないため、派生問い合わせに ORDER BY を指定して順序を固定してください。順序で結果は変わります（例 1、2）。

ARG_MIN と ARG_MAX には次の規則があります。

- 比較キーが同じ場合、**集計関数が先に受け取った行** が残ります。例 2 のように入力順を変えると、選ばれる行も変わります。
- 選んだ行の値が NULL の場合、**そのまま NULL を返します**。値のある次の候補には進みません。例 1 の `ARG_MAX` で確認できます。

比較キーが NULL または NaN の行は候補から外れます。

結果には、選ばれた値の型が引き継がれます。DECIMAL の精度と小数点以下の桁数、配列の要素も保持されます。入力がなければ結果は NULL です。配列そのものを `ARG_MIN` や `ARG_MAX` の比較キーにすることはできません。

KSUM は Kahan、NSUM は Neumaier アルゴリズムです。入力を DOUBLE に変換し、結果も DOUBLE です。NULL と非有限値を除外し、有効入力がない場合、累積または最終結果が非有限値の場合は NULL を返します。

補正合計も有限精度の浮動小数点計算です。誤差を減らしますが、すべての入力で数学的な正解を保証するわけではありません（例 7）。金額など正確な小数計算が必要なら DECIMAL 型を検討してください。

引数の順序や制約については、[行を選ぶ集計と誤差を補正する合計の構文](/ja/dbms-v2/sql/functions/aggregation/#first_not_null)を参照してください。

`TS13_AGG` の列を温度とアラームの重大度として読むと、次のようになります。

| ID | グループ K | 温度 V | 重大度 Q | 行を選ぶときの注意点 |
|---:|---:|---:|---:|---|
| 1 | 1 | NULL | 4 | 重大度が最大。この時点の温度は未測定 |
| 2 | 1 | 20 | 2 | ID の昇順で最初に現れる重大度 2 の行 |
| 3 | 1 | 30 | 2 | ID の降順で最初に現れる重大度 2 の行 |
| 4 | 1 | 40 | NULL | 温度は記録済み、重大度の比較からは除外 |
| 5 | 2 | NULL | NULL | 値と比較キーが共にない別グループ |

[誤差を補正する合計の例](#example-7)では、同じ準備ファイルで作成した別のテーブル `TS13_SUM` を使います。

[共通の準備と後片付け](/ja/dbms-v2/query/#exercise-setup)を確認し、`setup.sql` を実行してから以下の SQL を試してください。

## 例を選ぶ {#choose-an-example}

| 番号 | 目的 | 実行 |
| --- | --- | --- |
| 1 | [入力順とキーの最小値・最大値で選ぶ](#example-1) | 正常終了 |
| 2 | [入力順を逆にして同順位の選択を比べる](#example-2) | 正常終了 |
| 3 | [入力から NULL 値を除く](#example-3) | 正常終了 |
| 4 | [すべての値とキーが NULL の場合](#example-4) | 正常終了 |
| 5 | [入力がない場合の集計](#example-5) | 正常終了 |
| 6 | [選択した DECIMAL 値の型を保つ](#example-6) | 正常終了 |
| 7 | [大きな値が相殺するときの KSUM と NSUM の比較](#example-7) | 正常終了 |
| 8 | [通常の測定値で合計の誤差補正を比較](#example-8) | 正常終了 |
| 9 | [配列を比較キーに指定できない理由](#example-9) | エラーの確認 |
| 10 | [行を選ぶ集計の引数が足りない場合](#example-10) | エラーの確認 |

## 1. 入力順とキーの最小値・最大値で選ぶ {#example-1}

`ORDER BY ID` で入力順を固定しました。4 つの結果を順に確認しましょう。

- `FIRST_NOT_NULL(V)` は先頭の NULL を飛ばして 20 を返します。
- `LAST_NOT_NULL(V)` は最後の非 NULL 値である 40 を返します。
- `ARG_MIN(V,Q)` は Q が最小の 2 である行を探します。該当する 2 行のうち先に入力された行の V は 20 です。
- `ARG_MAX(V,Q)` は Q が最大の 4 である先頭行を選びます。この行の V が NULL なので、結果も **NULL** です。

ARG_MAX が NULL でも、候補なしとは限りません。選んだ行の値が NULL という場合があり、別の非 NULL 候補に切り替えることはありません。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/aggregates/01.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/aggregates/01.json)

```sql
SELECT FIRST_NOT_NULL(V),LAST_NOT_NULL(V),ARG_MIN(V,Q),ARG_MAX(V,Q) FROM (SELECT ID,K,V,Q,P FROM TS13_AGG  ORDER BY ID) s;
```

結果は **1 行** です。

| FIRST_NOT_NULL(V) | LAST_NOT_NULL(V) | ARG_MIN(V,Q) | ARG_MAX(V,Q) |
| --- | --- | --- | --- |
| 20 | 40 | 20 | NULL |


## 2. 入力順を逆にして同順位の選択を比べる {#example-2}

`ORDER BY ID DESC` で順序を逆にするだけで、3 つの結果が変わります。`FIRST_NOT_NULL` は 40、`LAST_NOT_NULL` は 20 と、例 1 の逆です。`ARG_MIN(V,Q)` も、同順位の 2 行のうちこの順序で先に来る行の V である 30 を返します。

同じデータでも結果が変わるため、ORDER BY で入力順を固定してください。指定しない場合は実行ごとに結果が変わることがあります。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/aggregates/02.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/aggregates/02.json)

```sql
SELECT FIRST_NOT_NULL(V),LAST_NOT_NULL(V),ARG_MIN(V,Q),ARG_MAX(V,Q) FROM (SELECT ID,K,V,Q,P FROM TS13_AGG  ORDER BY ID DESC) s;
```

結果は **1 行** です。

| FIRST_NOT_NULL(V) | LAST_NOT_NULL(V) | ARG_MIN(V,Q) | ARG_MAX(V,Q) |
| --- | --- | --- | --- |
| 40 | 20 | 30 | NULL |


## 3. 入力から NULL 値を除く {#example-3}

`WHERE V IS NOT NULL` で値のない行を先に除きます。例 1 では NULL だった ARG_MAX(V,Q)が 20 になります。Q=4 の行が入力から外れ、残る最大 key が 2 になるためです。「値がある行の中で key が最大の行」を選ぶには、このように先に絞ります。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/aggregates/03.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/aggregates/03.json)

```sql
SELECT FIRST_NOT_NULL(V),LAST_NOT_NULL(V),ARG_MIN(V,Q),ARG_MAX(V,Q) FROM (SELECT ID,K,V,Q,P FROM TS13_AGG WHERE V IS NOT NULL ORDER BY ID) s;
```

結果は **1 行** です。

| FIRST_NOT_NULL(V) | LAST_NOT_NULL(V) | ARG_MIN(V,Q) | ARG_MAX(V,Q) |
| --- | --- | --- | --- |
| 20 | 40 | 20 | 20 |


## 4. すべての値とキーが NULL の場合 {#example-4}

K=2 のグループには 1 行だけあり、V と Q が共に NULL なので結果は 4 つとも NULL です。`FIRST_NOT_NULL` には有効な値がなく、`ARG_MIN` と `ARG_MAX` には有効なキーがありません。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/aggregates/04.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/aggregates/04.json)

```sql
SELECT FIRST_NOT_NULL(V),LAST_NOT_NULL(V),ARG_MIN(V,Q),ARG_MAX(V,Q) FROM (SELECT ID,K,V,Q,P FROM TS13_AGG WHERE K=2 ORDER BY ID) s;
```

結果は **1 行** です。

| FIRST_NOT_NULL(V) | LAST_NOT_NULL(V) | ARG_MIN(V,Q) | ARG_MAX(V,Q) |
| --- | --- | --- | --- |
| NULL | NULL | NULL | NULL |


## 5. 入力がない場合の集計 {#example-5}

`ID<0` で 1 行も残らない場合も、すべて NULL になります。これは例 4 と同じ結果です。入力がなかった場合と、入力はあっても値が NULL だった場合を区別するには、`COUNT(*)` も一緒に取得してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/aggregates/05.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/aggregates/05.json)

```sql
SELECT FIRST_NOT_NULL(V),LAST_NOT_NULL(V),ARG_MIN(V,Q),ARG_MAX(V,Q) FROM (SELECT ID,K,V,Q,P FROM TS13_AGG WHERE ID<0 ORDER BY ID) s;
```

結果は **1 行** です。

| FIRST_NOT_NULL(V) | LAST_NOT_NULL(V) | ARG_MIN(V,Q) | ARG_MAX(V,Q) |
| --- | --- | --- | --- |
| NULL | NULL | NULL | NULL |


## 6. 選択した DECIMAL 値の型を保つ {#example-6}

DECIMAL 列 P に同じ選択集計を適用すると、20.25、40.25、20.25 になります。DOUBLE へ変換せず、**元の型と精度を保持**します。ARRAY のペイロードも同様です。金額を選択する場合にも、元の桁数を保てます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/aggregates/06.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/aggregates/06.json)

```sql
SELECT FIRST_NOT_NULL(P),LAST_NOT_NULL(P),ARG_MIN(P,Q) FROM (SELECT ID,K,V,Q,P FROM TS13_AGG  ORDER BY ID) s;
```

結果は **1 行** です。

| FIRST_NOT_NULL(P) | LAST_NOT_NULL(P) | ARG_MIN(P,Q) |
| --- | --- | --- |
| 20.25 | 40.25 | 20.25 |


## 7. 大きな値が相殺するときの KSUM と NSUM の比較 {#example-7}

入力は `1e16`、`1`、`-1e16` で、数学的な答えは**1**です。DOUBLE では 1e16 に 1 を足しても小さい 1 を表現できず、そこから 1e16 を引くと 0 になります。

| 関数 | 結果 | 説明 |
|---|---|---|
| `SUM` | 0 | 補正せずに加算し 1 を失います。 |
| `KSUM` | 0 | この順序では Kahan 補正でも 1 を復元できません。 |
| `NSUM` | 1 | Neumaier 補正で 1 を復元します。 |

KSUM の誤差が常に SUM より小さいとは限らず、NSUM にも誤差が生じる場合があります。大きさが大幅に異なる値を合計する場合は、このように実際のデータで 3 つの結果を比較してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/aggregates/07.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/aggregates/07.json)

```sql
SELECT SUM(V),KSUM(V),NSUM(V) FROM (SELECT ID,V FROM TS13_SUM ORDER BY ID) s;
```

結果は **1 行** です。

| SUM(V) | KSUM(V) | NSUM(V) |
| --- | --- | --- |
| 0 | 0 | 1 |


## 8. 通常の測定値で合計の誤差補正を比較 {#example-8}

K=1 の V は NULL、20、30、40 で、KSUM も NSUM も 90 です。NULL を除外して加算し、桁の差が大きくなければ結果は同じになります。通常の計測値では、必ずしも補正合計が必要とは限りません。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/aggregates/08.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/aggregates/08.json)

```sql
SELECT KSUM(V),NSUM(V) FROM TS13_AGG WHERE K=1;
```

結果は **1 行** です。

| KSUM(V) | NSUM(V) |
| --- | --- |
| 90 | 90 |


## 9. 配列を比較キーに指定できない理由 {#example-9}

ARRAY はこの比較 key として大小を並べられず、指定すると拒否されます。value には使えても key には使えない点に注意してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/aggregates/09.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/aggregates/09.json)

```sql
SELECT ARG_MIN(V,AR) FROM TS13_RAW;
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2037 - Function [ARG_MIN] argument data type does not match.
```


## 10. 行を選ぶ集計の引数が足りない場合 {#example-10}

`ARG_MAX` には値とキーの 2 つの引数が必要です。引数が 1 つでは選択基準が定まらないため、エラーになります。最大値だけが必要な場合は `MAX` を使います。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/aggregates/10.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/aggregates/10.json)

```sql
SELECT ARG_MAX(V) FROM TS13_AGG;
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2036 - Function [ARG_MAX] has an invalid argument.
```
