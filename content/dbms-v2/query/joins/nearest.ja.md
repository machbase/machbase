---
type: dbms-v2
title: NEAREST JOIN · 最も近い観測
weight: 30
toc: true
original: /ja/dbms/time-series-sql/joins/nearest/
description: 2 つの収集機器の時計にずれがある場合に、時間差が最も小さい測定を選びます。イベントより後の値が選ばれることもあります。
---

{{< dbms_since "v9.0.0" >}}

{{< v2-lab "join" "モーターの実測値とイベントの照合 · NEAREST" "nearest" >}}

21 秒時点で NEAREST は 22 秒の 484、ASOF は 18 秒の 324 を選びます。原因分析で未来の値を混ぜたくないときは ASOF が適しています。

NEAREST は同じ機器の前後の測定から、**時間差の絶対値** が最小の行を選びます。イベント時点の値を新しく計算することはありません。停止のように値が急変する場面では、1 秒後の測定は時間的に近くても、停止前の状態を表せないことがあります。

- アラーム発生時刻までの最後の値だけが必要な場合は [ASOF](/ja/dbms-v2/query/joins/asof/) を使います。
- アラームと同時刻の測定も除くには [LT](/ja/dbms-v2/query/joins/lt/) を使います。
- 前後を比較するには NEAREST を使います。測定が遅れて届くと、次回のクエリで選ばれる行が変わる場合があります。

時間差が等しい場合は **過去を優先** します（例 6）。これはどの時刻を選ぶかの規則です。同時刻に複数の行がある場合の TIE の規則（例 7、8）とは別です。

`TOLERANCE 5s` は過去と未来の両方向にそれぞれ 5 秒以内を許可します。省略すると時間差の制限なく最も近い測定を選びます。実測値自体が NULL の場合と候補がなかった場合は、[SOURCE と PROVENANCE](/ja/dbms-v2/query/provenance/) の出所情報で区別できます。

句の順序と引数の制約は、[時系列JOIN、TIMESTAMP、TIEのBNF](/ja/dbms-v2/sql/syntax/time-series-join-syntax/)を参照してください。

[共通の準備と後片付け](/ja/dbms-v2/query/#exercise-setup)を確認し、`setup.sql` を実行してから以下の SQL を試してください。

基準時刻の前後1秒に実測があると、`TOLERANCE 1s` では過去の値を選びます。観測間は2秒なので `INTERPOLATE JOIN` の `MAX GAP 1s` では NULL です。 [結果を比較](/ja/dbms-v2/query/joins/interpolate/#nearest-or-interpolate)

## 例を選ぶ {#choose-an-example}

| 番号 | 目的 | 実行 |
| --- | --- | --- |
| 1 | [共通データで許容差5秒](#example-1) | 正常終了 |
| 2 | [同時刻だけを許可する0秒の許容差](#example-2) | 正常終了 |
| 3 | [許容差2秒の境界を含む](#example-3) | 正常終了 |
| 4 | [許容差を省略する](#example-4) | 正常終了 |
| 5 | [最終WHEREで選択結果を絞る](#example-5) | 正常終了 |
| 6 | [同距離では過去の観測を選ぶ](#example-6) | 正常終了 |
| 7 | [同時刻の候補から論理順序でFIRSTを選ぶ](#example-7) | 正常終了 |
| 8 | [同時刻の候補から論理順序でLASTを選ぶ](#example-8) | 正常終了 |
| 9 | [既定のTIE ERRORで重複を検出](#example-9) | エラーの確認 |
| 10 | [時間軸のないLOG入力を拒否](#example-10) | エラーの確認 |

## 1. 共通データで許容差5秒 {#example-1}

[ASOF の例 1](/ja/dbms-v2/query/joins/asof/#example-1) と比べると未来の測定を含める効果が分かります。21 秒のイベントは 18 秒（3 秒前）より近い 22 秒（1 秒後）の 484 を、41 秒のイベントも未来の 42 秒の 1764 を選びます。46 秒では 44 秒と 48 秒がどちらも 2 秒差なので、過去の 44 秒の 1936 を選びます。60 秒では最も近い 50 秒の測定も許容差を超え、NULL になります。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/nearest/01.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/nearest/01.json)

```sql
SELECT e.ID AS EVENT_ID,CAST((TO_TIMESTAMP(e.TIME)-1798729200000000000)/1000000000 AS LONG) AS EVENT_S,
 m.ID AS MOTOR_ID,CAST((TO_TIMESTAMP(m.TIME)-1798729200000000000)/1000000000 AS LONG) AS MOTOR_S,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e NEAREST JOIN TS13_MOTOR m ON e.NAME=m.NAME
TOLERANCE 5s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は**6行**です。

| EVENT_ID | EVENT_S | MOTOR_ID | MOTOR_S | MOTOR_VALUE |
| --- | --- | --- | --- | --- |
| 1 | 10 | 104 | 10 | 100 |
| 2 | 21 | 108 | 22 | 484 |
| 3 | 30 | 111 | 30 | 900 |
| 4 | 41 | 115 | 42 | 1764 |
| 5 | 46 | 116 | 44 | 1936 |
| 6 | 60 | NULL | NULL | NULL |


## 2. 同時刻だけを許可する0秒の許容差 {#example-2}

`TOLERANCE 0s` は時刻が完全に一致する測定だけを許可します。10 秒と 30 秒だけが同時刻の測定を見つけ、残りは NULL になります。NEAREST は同時刻を候補に含むため、LT のようにすべてが NULL にはなりません。[LT の例 2](/ja/dbms-v2/query/joins/lt/#example-2) と比較してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/nearest/02.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/nearest/02.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e NEAREST JOIN TS13_MOTOR m ON e.NAME=m.NAME
TOLERANCE 0s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は**6行**です。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 104 | 100 |
| 2 | NULL | NULL |
| 3 | 111 | 900 |
| 4 | NULL | NULL |
| 5 | NULL | NULL |
| 6 | NULL | NULL |


## 3. 許容差2秒の境界を含む {#example-3}

許容差の境界は含まれます。46 秒では 2 秒前の 44 秒の測定を選びます。21 秒と 41 秒は 1 秒後の測定が 2 秒以内に入ります。60 秒だけは 10 秒差で除外され NULL になります。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/nearest/03.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/nearest/03.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e NEAREST JOIN TS13_MOTOR m ON e.NAME=m.NAME
TOLERANCE 2s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は**6行**です。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 104 | 100 |
| 2 | 108 | 484 |
| 3 | 111 | 900 |
| 4 | 115 | 1764 |
| 5 | 116 | 1936 |
| 6 | NULL | NULL |


## 4. 許容差を省略する {#example-4}

TOLERANCE を省略すると距離の制限がなくなり、すべてのイベントに値が返ります。60 秒でも 10 秒前の 50 秒の 2500 が選ばれます。どれだけ離れていても最も近い測定で埋まるので、距離そのものが重要な分析では許容差を指定してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/nearest/04.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/nearest/04.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e NEAREST JOIN TS13_MOTOR m ON e.NAME=m.NAME

WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は**6行**です。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 104 | 100 |
| 2 | 108 | 484 |
| 3 | 111 | 900 |
| 4 | 115 | 1764 |
| 5 | 116 | 1936 |
| 6 | 118 | 2500 |


## 5. 最終WHEREで選択結果を絞る {#example-5}

最後の WHERE は選択後に適用されます。例 4 でイベント 1 と 2 が選んだ 100 と 484 が `m.VALUE>500` で除外され、4 行だけ残ります。条件を満たす別の候補を探し直さないため、この 2 件は行ごと結果から消えます。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/nearest/05.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/nearest/05.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e NEAREST JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE e.NAME='edu27_main' AND m.VALUE>500 ORDER BY e.ID;
```

結果は**4行**です。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 3 | 111 | 900 |
| 4 | 115 | 1764 |
| 5 | 116 | 1936 |
| 6 | 118 | 2500 |


## 6. 同距離では過去の観測を選ぶ {#example-6}

46 秒のイベントだけを取得して同じ距離の候補をどう扱うか確認します。過去の 44 秒と未来の 48 秒はどちらも 2 秒差で、過去の 44 秒の 1936 が選ばれます。44 秒と 48 秒は別の時刻なので、同じ距離という理由だけで `TIE ERROR` が発生することはありません。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/nearest/06.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/nearest/06.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE FROM TS13_EVENT e NEAREST JOIN TS13_MOTOR m ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=5 ORDER BY e.ID;
```

結果は**1行**です。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 5 | 116 | 1936 |


## 7. 同時刻の候補から論理順序でFIRSTを選ぶ {#example-7}

`TS13_TIES` の 18 秒には SEQ 1（324）と SEQ 2（325）があります。次の右側のサブクエリは、時刻を 20 秒未満に絞り、22 秒の測定を先に除きます。すると 21 秒のアラームに最も近い候補時刻は 18 秒です。その時刻に 2 行あるので順序を指定します。フィルターを外すと、より近い 22 秒が先に選ばれ、18 秒の重複は比較されません。`TIE FIRST BY r.SEQ` は SEQ が小さい 324 を選択します。最も近い時刻を決める処理と、その時刻で 1 行を選ぶ処理は別の段階です。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/nearest/07.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/nearest/07.json)

```sql
SELECT e.ID AS EVENT_ID,r.VALUE AS READING
FROM TS13_EVENT e NEAREST JOIN (SELECT * FROM TS13_TIES WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME) ON e.NAME=r.NAME
TOLERANCE 5s TIE FIRST BY r.SEQ WHERE e.ID=2;
```

結果は**1行**です。

| EVENT_ID | READING |
| --- | --- |
| 2 | 324 |


## 8. 同時刻の候補から論理順序でLASTを選ぶ {#example-8}

同じ18秒グループでTIE LAST BY r.SEQは大きいSEQの325を選びます。基準は VALUEの大小やINSERT順ではなく指定した順序キーです。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/nearest/08.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/nearest/08.json)

```sql
SELECT e.ID AS EVENT_ID,r.VALUE AS READING
FROM TS13_EVENT e NEAREST JOIN (SELECT * FROM TS13_TIES WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME) ON e.NAME=r.NAME
TOLERANCE 5s TIE LAST BY r.SEQ WHERE e.ID=2;
```

結果は**1行**です。

| EVENT_ID | READING |
| --- | --- |
| 2 | 325 |


## 9. 既定のTIE ERRORで重複を検出 {#example-9}

TIE を指定しない場合の既定値は `TIE ERROR` です。18 秒に候補が 2 件あるので、任意の行を選ばずエラーを返します。例 7、8 のように FIRST または LAST と一意な順序キーを指定してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/nearest/09.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/nearest/09.json)

```sql
SELECT r.VALUE FROM TS13_EVENT e NEAREST JOIN (SELECT * FROM TS13_TIES WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME) ON e.NAME=r.NAME WHERE e.ID=2;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

{{< dbms_version_status "changed" "v9.0.0" >}}

```text
[ERR-02391: E_TIE_CONFLICT: NEAREST JOIN found multiple rows with the same key and timestamp. Specify TIE FIRST BY or TIE LAST BY with a unique ordering key.]
```

過去と未来が同じ距離なら過去を優先します。選ばれた時刻に複数の観測がある場合は `TIE LAST BY r.SEQ` などで 1 行を選びます。[同順位の解消方法](/ja/dbms-v2/troubleshooting/tie-conflict/#resolve)

<details>
<summary>以前の診断 · ERR-02037 / SQLSTATE 42804</summary>

```text
Function [E_TIE_CONFLICT] argument data type does not match.
```

[旧サーバーとの互換性](/ja/dbms-v2/troubleshooting/tie-conflict/#compatibility)

</details>

## 10. 時間軸のないLOG入力を拒否 {#example-10}

LOGのTS13_TIESはTIME列があっても時間軸を自動選択しません。 LOGや派生クエリはTIMESTAMP(TIME)を宣言します。例7の指定で正常に実行できます。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/nearest/10.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/nearest/10.json)

```sql
SELECT e.ID,r.VALUE FROM TS13_EVENT e NEAREST JOIN TS13_TIES r ON e.NAME=r.NAME;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```
