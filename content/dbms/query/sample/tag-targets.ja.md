---
type: dbms
title: 指定時刻の全設備の状態表示
weight: 60
toc: true
description: 指定時刻に実測値のない設備も画面に残るように、表示対象の一覧を先に作成します。
aliases:
  - /dbms/time-series-sql/sample/tag-targets/
  - /dbms-9.0/time-series-sql/sample/tag-targets/
---

{{< dbms-path "設備の状態画面" "登録済みタグ" "対象時刻を設定" "時系列 JOIN" "未一致は NULL" >}}

{{< dbms_since "v9.0.0" >}}

アラーム発生時の全設備の状態を並べて表示するには、**先に登録済みタグを取得** してください。測定履歴から始めると、その時刻にデータがない機器が一覧から抜けることがあります。

1. `METADATA` から表示するタグを選びます。例 1～6 の `WHERE NAME='edu27_main'` は 1 台の動きを確認するための条件です。全台を表示するにはこの条件を外し、対象一覧を確認します。
2. タグごとに対象時刻を DATETIME で作り、`TIMESTAMP(TARGET_TIME)` で指定します。
3. この一覧を結合の左側に置きます。右側に該当する測定がなくても名前と対象時刻は残ります。
4. 最終の `WHERE` で右側に値がある行だけを要求すると未受信の機器が除かれます。まず左側のタグ数と結果の行数を比較してください。

表示する内容に応じて JOIN を選びます。

| 必要な値 | 使用する機能 |
|---|---|
| 指定時刻までに得られた最後の実測値 | [ASOF JOIN](/ja/dbms/query/joins/asof/) と許容差 |
| 実測値のうち時刻が最も近いもの | [NEAREST JOIN](/ja/dbms/query/joins/nearest/) + `TOLERANCE` |
| 前後の測定から計算した推定値 | [INTERPOLATE JOIN](/ja/dbms/query/joins/interpolate/) + `COLUMNS`, `MAX GAP` |

すべてのタグに同じ対象時刻を設定することも、タグごとに異なる DATETIME を用意することもできます。

派生入力の対象列は `TIMESTAMP(TARGET_TIME)` で **明示的に宣言** します（例 7）。列の型は DATETIME にしてください（例 8）。`'2027-01-01'` などの文字列はセッション設定で解釈が異なるので、`FROM_TIMESTAMP` で DATETIME を作って出力します。

共通実習の `TS13_MOTOR` には 2 秒または 4 秒間隔で観測 18 件が入っています。値は経過秒数の二乗で、10 秒は 100、18 秒は 324、22 秒は 484、44 秒は 1936、48 秒は 2304、50 秒は 2500 です。

1 時点の実測値または補間値は[時系列 JOIN](/ja/dbms/sql/syntax/time-series-join-syntax/)で取得します。複数の時点にわたって区間平均を埋めるには、[SAMPLE と EXPECT KEYS](/ja/dbms/sql/syntax/sample-fill-syntax/) を参照してください。

[共通の準備と後片付け](/ja/dbms/query/#exercise-setup)を確認し、`setup.sql` を実行してから以下の SQL を試してください。

## 例を選ぶ {#choose-an-example}

| 番号 | 目的 | 実行 |
| --- | --- | --- |
| 1 | [指定時刻に最も近い実測値をタグごとに探す](#example-1) | 正常終了 |
| 2 | [時間差が等しい場合に過去の測定を選ぶ](#example-2) | 正常終了 |
| 3 | [許容差を超えてもタグの行を残す](#example-3) | 正常終了 |
| 4 | [時刻が一致する測定だけを選ぶ](#example-4) | 正常終了 |
| 5 | [同時刻の測定がなければ NULL を返す](#example-5) | 正常終了 |
| 6 | [対象時刻の値をタグごとに補間する](#example-6) | 正常終了 |
| 7 | [対象時刻の TIMESTAMP 宣言を省略した場合](#example-7) | エラーの確認 |
| 8 | [文字列を時間軸に指定した場合のエラー](#example-8) | エラーの確認 |

## 1. 指定時刻に最も近い実測値をタグごとに探す {#example-1}

21 秒の目標時刻に最も近い実測を探します。過去の 18 秒は 3 秒差、未来の 22 秒は 1 秒差なので、22 秒の 484 を選びます。METADATA から作ったタグ一覧を左に置くため、結果はタグの件数だけ返ります。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/tag-targets/01.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/tag-targets/01.json)

```sql
SELECT t.NAME,t.TARGET_TIME,m.VALUE AS MOTOR_VALUE
FROM (
 SELECT NAME,FROM_TIMESTAMP(1798729221000000000) AS TARGET_TIME FROM TS13_MOTOR METADATA
 WHERE NAME='edu27_main'
) t TIMESTAMP(TARGET_TIME)
NEAREST JOIN TS13_MOTOR m ON t.NAME=m.NAME TOLERANCE 5s;
```

結果は **1 行** です。

| NAME | TARGET_TIME | MOTOR_VALUE |
| --- | --- | --- |
| edu27_main | 2027-01-01 00:00:21 | 484 |


## 2. 時間差が等しい場合に過去の測定を選ぶ {#example-2}

46 秒の目標時刻から 44 秒と 48 秒は、どちらも 2 秒差です。NEAREST は同距離なら過去を選ぶので、44 秒の 1936 になります。候補が同距離の場合は、この規則に従って選択されます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/tag-targets/02.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/tag-targets/02.json)

```sql
SELECT t.NAME,t.TARGET_TIME,m.VALUE AS MOTOR_VALUE
FROM (
 SELECT NAME,FROM_TIMESTAMP(1798729246000000000) AS TARGET_TIME FROM TS13_MOTOR METADATA
 WHERE NAME='edu27_main'
) t TIMESTAMP(TARGET_TIME)
NEAREST JOIN TS13_MOTOR m ON t.NAME=m.NAME TOLERANCE 5s;
```

結果は **1 行** です。

| NAME | TARGET_TIME | MOTOR_VALUE |
| --- | --- | --- |
| edu27_main | 2027-01-01 00:00:46 | 1936 |


## 3. 許容差を超えてもタグの行を残す {#example-3}

60 秒に最も近い観測は 50 秒ですが、10 秒差で `TOLERANCE 5s` を超えます。値は NULL でも、**タグ行は消えません**。画面上の設備を残し、値だけを「データなし」と表示できます。許容差を広げると 10 秒前の値が現在値に見えるため、用途によっては NULL にする方が適切です。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/tag-targets/03.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/tag-targets/03.json)

```sql
SELECT t.NAME,t.TARGET_TIME,m.VALUE AS MOTOR_VALUE
FROM (
 SELECT NAME,FROM_TIMESTAMP(1798729260000000000) AS TARGET_TIME FROM TS13_MOTOR METADATA
 WHERE NAME='edu27_main'
) t TIMESTAMP(TARGET_TIME)
NEAREST JOIN TS13_MOTOR m ON t.NAME=m.NAME TOLERANCE 5s;
```

結果は **1 行** です。

| NAME | TARGET_TIME | MOTOR_VALUE |
| --- | --- | --- |
| edu27_main | 2027-01-01 00:01:00 | NULL |


## 4. 時刻が一致する測定だけを選ぶ {#example-4}

`TOLERANCE 0s` は対象時刻と完全に一致する測定だけを許可します。10 秒には実測値があるので 100 を返します。時刻が一致した実測値だけを採用する場合に使います。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/tag-targets/04.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/tag-targets/04.json)

```sql
SELECT t.NAME,t.TARGET_TIME,m.VALUE AS MOTOR_VALUE
FROM (
 SELECT NAME,FROM_TIMESTAMP(1798729210000000000) AS TARGET_TIME FROM TS13_MOTOR METADATA
 WHERE NAME='edu27_main'
) t TIMESTAMP(TARGET_TIME)
NEAREST JOIN TS13_MOTOR m ON t.NAME=m.NAME TOLERANCE 0s;
```

結果は **1 行** です。

| NAME | TARGET_TIME | MOTOR_VALUE |
| --- | --- | --- |
| edu27_main | 2027-01-01 00:00:10 | 100 |


## 5. 同時刻の測定がなければ NULL を返す {#example-5}

同じ `TOLERANCE 0s` で 21 秒を指定すると、その時刻に測定がないため NULL です。例 1 では同じ 21 秒で 484 を返しました。違うのは許容差だけです。どちらも実測値を使います。対象時刻と異なる時刻の測定も表示するかどうかを許容差で決めます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/tag-targets/05.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/tag-targets/05.json)

```sql
SELECT t.NAME,t.TARGET_TIME,m.VALUE AS MOTOR_VALUE
FROM (
 SELECT NAME,FROM_TIMESTAMP(1798729221000000000) AS TARGET_TIME FROM TS13_MOTOR METADATA
 WHERE NAME='edu27_main'
) t TIMESTAMP(TARGET_TIME)
NEAREST JOIN TS13_MOTOR m ON t.NAME=m.NAME TOLERANCE 0s;
```

結果は **1 行** です。

| NAME | TARGET_TIME | MOTOR_VALUE |
| --- | --- | --- |
| edu27_main | 2027-01-01 00:00:21 | NULL |


## 6. 対象時刻の値をタグごとに補間する {#example-6}

同じ 21 秒を INTERPOLATE JOIN で取得すると 444 です。18 秒の 324 と 22 秒の 484 を結ぶ直線上の 21 秒を計算します。例 1 の 484 は実測、この 444 は計算値です。

補間するのは**元の観測の間**です。SAMPLE バケットの平均を補間する[LINEAR](/ja/dbms/query/sample/linear-gap/)とは別の処理です。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/tag-targets/06.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/tag-targets/06.json)

```sql
SELECT t.NAME,m.VALUE AS INTERPOLATED_VALUE
FROM (SELECT NAME,FROM_TIMESTAMP(1798729221000000000) AS TARGET_TIME FROM TS13_MOTOR METADATA
 WHERE NAME='edu27_main') t TIMESTAMP(TARGET_TIME)
INTERPOLATE JOIN TS13_MOTOR m ON t.NAME=m.NAME COLUMNS(m.VALUE) MAX GAP 4s;
```

結果は **1 行** です。

| NAME | INTERPOLATED_VALUE |
| --- | --- |
| edu27_main | 444 |


## 7. 対象時刻の TIMESTAMP 宣言を省略した場合 {#example-7}

派生入力に TARGET_TIME という DATETIME 列があっても、TIMESTAMP()の宣言がなければエラーになります。列名から時間軸を推測しないためです。 `t TIMESTAMP(TARGET_TIME)` のように、基準時刻に使う列を明示してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/tag-targets/07.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/tag-targets/07.json)

```sql
SELECT t.NAME FROM (SELECT NAME,FROM_TIMESTAMP(1798729221000000000) AS TARGET_TIME FROM TS13_MOTOR METADATA) t NEAREST JOIN TS13_MOTOR m ON t.NAME=m.NAME;
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```


## 8. 文字列を時間軸に指定した場合のエラー {#example-8}

`'2027-01-01'` は文字列なので時間軸に使えません。文字列はセッションの日付形式やタイムゾーン設定によって解釈が変わります。FROM_TIMESTAMP または TO_DATE で DATETIME を作って公開してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/tag-targets/08.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/tag-targets/08.json)

```sql
SELECT t.NAME FROM (SELECT NAME,'2027-01-01' AS TARGET_TIME FROM TS13_MOTOR METADATA) t TIMESTAMP(TARGET_TIME) NEAREST JOIN TS13_MOTOR m ON t.NAME=m.NAME;
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```
