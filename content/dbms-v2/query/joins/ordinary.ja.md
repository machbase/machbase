---
type: dbms-v2
title: 通常の JOIN · キーが一致する行の結合
weight: 70
toc: true
original: /ja/dbms/time-series-sql/joins/ordinary/
description: 1 台の設備に複数のアラームと作業記録があるとき、通常の JOIN が作る組み合わせを確認します。
---

{{< dbms_since "v9.0.0" >}}

{{< dbms_since >}} この章の実習には 9.0 Standard Edition を使います。通常の JOIN 構文は 8.5 系列でも使用できます。

1 台の設備の作業記録が 2 件あり、両方を表示する場合は通常の JOIN が適しています。`ON` 条件を満たす **すべての組み合わせ** が結果になります。アラームが鳴った時点の最後の測定 1 件だけを取得するには [ASOF JOIN](/ja/dbms-v2/query/joins/asof/) を使います。

| 左のアラーム 6 件と右の測定 18 件を同じ機器名で結合 | 結果 | 理由 |
|---|---:|---|
| 通常の INNER JOIN、`ON e.NAME=m.NAME` | 108 行 | 各アラームに同じ機器の測定 18 件が結び付く |
| ASOF JOIN、同名かつ許容差 5 秒 | 6 行 | アラームごとに 1 行。60 秒のアラームでは右側だけが NULL |
| [HORIZON JOIN](/ja/dbms-v2/query/joins/horizon/#example-1)、アラームごとに 3 時点 | 18 行 | 6 件のアラームにそれぞれ 3 時点 |
| [SPLICE JOIN](/ja/dbms-v2/query/joins/splice/#example-1) | 22 行 | 双方に記録がある 2 つの時刻ではそれぞれ 1 行に統合 |

INNER は一致した組み合わせのみ、LEFT は左の未一致行も、RIGHT は右の未一致行も残します。共通データでは全行の NAME が同じで、いずれも 108 行になり違いが見えません。そこで次の別データを使います。

違いを見るために、別のデータ TS13_L と TS13_R を使います。

| テーブル | 内容 |
|---|---|
| TS13_L | ID 1(K=A), 2(K=B), 3(K=NULL) |
| TS13_R | ID 101(K=A, V=5), 102(K=A, V=6), 103(K=C, V=7), 104(K=NULL, V=8) |

A は両側、B は左側だけ、C は右側だけにあります。NULL のキーは両側に 1 件ずつあります。

この節のポイントは、条件を `ON` に置くか `WHERE` に置くかで結果が変わることです。

| 位置 | 効果 |
|---|---|
| ON に条件を追加 | 組み合わせの**候補**を減らします。保持側の未一致行は残ります。 |
| WHERE に条件を追加 | **結合後の結果** で条件が真の行だけが残ります。NULL の列にどのような条件を指定するかで、未一致の行を残すかどうかが変わります。 |

LEFT JOIN の後で、右側の列が NULL でないことを WHERE で要求すると、NULL 補完行が消え、実質的に INNER JOIN と同じ結果になります（例 7）。LEFT JOIN なのに左行が消える場合は、ここを確認してください。

**NULL キー同士は一致しません。** 通常の等価比較で `NULL = NULL` は真にならず、両側の NULL キー行はそれぞれ未一致のままです。

句の順序と引数の制約は、[時系列 JOIN、TIMESTAMP、TIE の BNF](/ja/dbms-v2/sql/syntax/time-series-join-syntax/)を参照してください。

[共通の準備と後片付け](/ja/dbms-v2/query/#exercise-setup)を確認し、`setup.sql` を実行してから以下の SQL を試してください。

### 3 つ以上のテーブルを結合する {#join-three-or-more-tables}

Machbase 9.0 Standard Edition の[複数の INNER JOIN](/ja/dbms-v2/sql/syntax/select-syntax/#multi-inner-join)では複数の前の入力の列を使って新しいテーブルを結合できます。[範囲の自己結合](/ja/dbms-v2/sql/syntax/select-syntax/#inner-self-range)は区間内の該当行をすべて返します。

時系列 JOIN は種類に応じて直前の観測の選択、補間、双方のイベント時刻の結合を行います。時間条件と `TIE` の規則は[時系列 JOIN 構文](/ja/dbms-v2/sql/syntax/time-series-join-syntax/)を参照してください。

## 例を選ぶ {#choose-an-example}

| 番号 | 目的 | 実行 |
| --- | --- | --- |
| 1 | [INNER JOIN の組み合わせと未一致の行](#example-1) | 正常終了 |
| 2 | [INNER JOIN の ON で候補を絞る](#example-2) | 正常終了 |
| 3 | [この INNER JOIN で ID の NULL チェックが結果を変えない理由](#example-3) | 正常終了 |
| 4 | [共通データの INNER JOIN で 108 行になる理由](#example-4) | 正常終了 |
| 5 | [LEFT JOIN の組み合わせと未一致の行](#example-5) | 正常終了 |
| 6 | [LEFT JOIN の ON で候補を絞る](#example-6) | 正常終了 |
| 7 | [LEFT JOIN の後の WHERE で未一致の行を除く](#example-7) | 正常終了 |
| 8 | [共通データの LEFT JOIN で 108 行になる理由](#example-8) | 正常終了 |
| 9 | [RIGHT JOIN の組み合わせと未一致の行](#example-9) | 正常終了 |
| 10 | [RIGHT JOIN の ON で候補を絞る](#example-10) | 正常終了 |
| 11 | [RIGHT JOIN の後の WHERE で未一致の行を除く](#example-11) | 正常終了 |
| 12 | [共通データの RIGHT JOIN で 108 行になる理由](#example-12) | 正常終了 |

## 1. INNER JOIN の組み合わせと未一致の行 {#example-1}

K=A の左側の ID 1 は、右側の ID 101 と 102 の **両方** に一致し、2 行になります。この結合には一方だけを選ぶ基準がありません。時間順で最後の 1 行が必要なら、時間軸を指定して ASOF を検討してください。

左側の ID 2（K=B）は相手がなく、INNER JOIN の結果には入りません。ID 3（K=NULL）も右側の NULL キーに一致せず除外されます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/ordinary/01.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/ordinary/01.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l INNER JOIN TS13_R r ON l.K=r.K ORDER BY l.ID,r.ID;
```

結果は **2 行** です。

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |


## 2. INNER JOIN の ON で候補を絞る {#example-2}

ON に `r.V>5` を加えると、V=5 の ID 101 が候補から外れて 1 行になります。INNER には未一致行を保持する側がないため、条件を ON と WHERE のどちらに置いても結果は同じです。LEFT と RIGHT では違いが出ます（例 6、10）。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/ordinary/02.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/ordinary/02.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l INNER JOIN TS13_R r ON l.K=r.K AND r.V>5 ORDER BY l.ID,r.ID;
```

結果は **1 行** です。

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 102 |


## 3. この INNER JOIN で ID の NULL チェックが結果を変えない理由 {#example-3}

INNER JOIN はもともと NULL 補完行を作らないため、WHERE で両側の ID が NULL でないことを要求しても例 1 と同じです。この条件が結果を変えるのは LEFT と RIGHT です（例 7、11）。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/ordinary/03.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/ordinary/03.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l INNER JOIN TS13_R r ON l.K=r.K WHERE l.ID IS NOT NULL AND r.ID IS NOT NULL ORDER BY l.ID,r.ID;
```

結果は **2 行** です。

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |


## 4. 共通データの INNER JOIN で 108 行になる理由 {#example-4}

共通データを `ON e.NAME=m.NAME` だけで結合すると 108 行になります。イベント 6 行と motor の 18 行は NAME がすべて同じで、`6 × 18` の組み合わせがすべて生成されるためです。

同じデータで [ASOF の例 1](/ja/dbms-v2/query/joins/asof/#example-1) は 6 行です。アラームごとに右側の測定を 1 件選ぶか、右側が NULL の行を 1 行返します。時刻条件を付けずキーだけで結合すると、同じキーの行数の積だけ組み合わせが生じます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/ordinary/04.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/ordinary/04.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID FROM TS13_EVENT e INNER JOIN TS13_MOTOR m ON e.NAME=m.NAME WHERE e.NAME='edu27_main' ORDER BY e.ID,m.ID;
```

結果は **108 行** です。先頭 8 行を示します。

| EVENT_ID | MOTOR_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |
| 1 | 103 |
| 1 | 104 |
| 1 | 105 |
| 1 | 106 |
| 1 | 107 |
| 1 | 108 |


## 5. LEFT JOIN の組み合わせと未一致の行 {#example-5}

LEFT JOIN は左側の未一致の行も残すので、計 4 行になります。ID 1 は 101 と 102 に対応する 2 行に展開され、ID 2 と ID 3 は右側が NULL で埋まります。ID 3（K=NULL）は右側の NULL キーと一致していないことを確認してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/ordinary/05.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/ordinary/05.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l LEFT JOIN TS13_R r ON l.K=r.K ORDER BY l.ID,r.ID;
```

結果は **4 行** です。

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |
| 2 | NULL |
| 3 | NULL |


## 6. LEFT JOIN の ON で候補を絞る {#example-6}

ON に `r.V>5` を加えると 101 は候補から外れますが、**3 行が残ります**。ID 1 は 102 だけに一致し、ID 2 と ID 3 は NULL 補完行として維持されます。ON の条件は候補を絞るだけで、左行を消さないためです。「条件を満たす右行があれば付け、なければ空にする」という処理です。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/ordinary/06.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/ordinary/06.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l LEFT JOIN TS13_R r ON l.K=r.K AND r.V>5 ORDER BY l.ID,r.ID;
```

結果は **3 行** です。

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 102 |
| 2 | NULL |
| 3 | NULL |


## 7. LEFT JOIN の後の WHERE で未一致の行を除く {#example-7}

[例 5](#example-5) の LEFT JOIN の後で両方の ID がある行だけを選びます。左側の 2 番と 3 番は未一致で `r.ID` が NULL なので除外されます。左側の 1 番と右側の 101、102 番の組み合わせが 2 行残ります。

ここでは [例 6](#example-6) の `r.V>5` 条件を指定していないため、値が 5 の 101 番も含まれます。LEFT JOIN で左側の行が消えた場合は、最終の `WHERE` 条件を先に確認してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/ordinary/07.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/ordinary/07.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l LEFT JOIN TS13_R r ON l.K=r.K WHERE l.ID IS NOT NULL AND r.ID IS NOT NULL ORDER BY l.ID,r.ID;
```

結果は **2 行** です。

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |


## 8. 共通データの LEFT JOIN で 108 行になる理由 {#example-8}

共通データではすべてのイベントに対応先があり、LEFT も INNER と同じ 108 行になります。未一致がなければ、LEFT と INNER の違いは現れません。違いを確かめるには TS13_L、TS13_R のように未一致を含むデータを使います。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/ordinary/08.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/ordinary/08.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID FROM TS13_EVENT e LEFT JOIN TS13_MOTOR m ON e.NAME=m.NAME WHERE e.NAME='edu27_main' ORDER BY e.ID,m.ID;
```

結果は **108 行** です。先頭 8 行を示します。

| EVENT_ID | MOTOR_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |
| 1 | 103 |
| 1 | 104 |
| 1 | 105 |
| 1 | 106 |
| 1 | 107 |
| 1 | 108 |


## 9. RIGHT JOIN の組み合わせと未一致の行 {#example-9}

RIGHT JOIN は右の未一致行を保持するため 4 行になります。K=C の ID 103 と K=NULL の ID 104 は、左側が NULL の行として残ります。例 5 の LEFT と比較すると、保持する側が入れ替わっていることが分かります。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/ordinary/09.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/ordinary/09.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l RIGHT JOIN TS13_R r ON l.K=r.K ORDER BY l.ID,r.ID;
```

結果は **4 行** です。

| LEFT_ID | RIGHT_ID |
| --- | --- |
| NULL | 103 |
| NULL | 104 |
| 1 | 101 |
| 1 | 102 |


## 10. RIGHT JOIN の ON で候補を絞る {#example-10}

ON に `r.V>5` を加えても、**行数は 4 行のまま**ですが、内容が変わります。V=5 の ID 101 は条件を満たさず対応先を失います。それでも RIGHT が保持する側なので、左が NULL の行として残ります。

保持側自身の値を ON で制限すると、行は減らず対応関係だけが失われます。右の行数を減らしたい場合は、WHERE または入力サブクエリで絞ってください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/ordinary/10.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/ordinary/10.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l RIGHT JOIN TS13_R r ON l.K=r.K AND r.V>5 ORDER BY l.ID,r.ID;
```

結果は **4 行** です。

| LEFT_ID | RIGHT_ID |
| --- | --- |
| NULL | 101 |
| NULL | 103 |
| NULL | 104 |
| 1 | 102 |


## 11. RIGHT JOIN の後の WHERE で未一致の行を除く {#example-11}

[例 9](#example-9) の RIGHT JOIN に、両方の ID が存在することを求める `WHERE` 条件を追加しました。左側の ID が NULL の 103、104 番は除外され、101、102 番が残ります。[例 10](#example-10) では `ON` の `r.V>5` で候補を絞ったため、101 番自体は右側に残りました。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/ordinary/11.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/ordinary/11.json)

```sql
SELECT l.ID AS LEFT_ID,r.ID AS RIGHT_ID FROM TS13_L l RIGHT JOIN TS13_R r ON l.K=r.K WHERE l.ID IS NOT NULL AND r.ID IS NOT NULL ORDER BY l.ID,r.ID;
```

結果は **2 行** です。

| LEFT_ID | RIGHT_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |


## 12. 共通データの RIGHT JOIN で 108 行になる理由 {#example-12}

共通データでは RIGHT も 108 行で、INNER、LEFT と同じです。これらの違いは未一致行がある場合に現れます。

時系列データをキーだけで結合すると、どの通常の結合でも同じキーの組み合わせは両側の行数の積になります。特定の時点の値が 1 件必要なら [ASOF](/ja/dbms-v2/query/joins/asof/)、[LT](/ja/dbms-v2/query/joins/lt/)、[NEAREST](/ja/dbms-v2/query/joins/nearest/) を、区間の集計には [WINDOW](/ja/dbms-v2/query/joins/window/) を使用します。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/ordinary/12.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/ordinary/12.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID FROM TS13_EVENT e RIGHT JOIN TS13_MOTOR m ON e.NAME=m.NAME WHERE e.NAME='edu27_main' ORDER BY e.ID,m.ID;
```

結果は **108 行** です。先頭 8 行を示します。

| EVENT_ID | MOTOR_ID |
| --- | --- |
| 1 | 101 |
| 1 | 102 |
| 1 | 103 |
| 1 | 104 |
| 1 | 105 |
| 1 | 106 |
| 1 | 107 |
| 1 | 108 |
