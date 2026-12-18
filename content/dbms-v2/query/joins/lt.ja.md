---
type: dbms-v2
title: LT JOIN · 同時刻を除いた直前の値
weight: 20
toc: true
original: /ja/dbms/time-series-sql/joins/lt/
description: 設定変更の直前の状態を調べるときに、変更時刻にすでに新しい設定が反映された値を除外します。
---

{{< dbms_since "v9.0.0" >}}

{{< v2-lab "join" "モーターの実測値とイベントの照合 · LT" "lt" >}}

10 秒を選び、ASOF と LT を切り替えてください。同時刻を含めると 100、除外すると 8 秒の 64 が残ります。

[ASOF JOIN](/ja/dbms-v2/query/joins/asof/) との違いは 1 点です。ASOF はイベントと **同時刻** の測定も候補に含めますが、LT はイベント時刻より **厳密に前** の測定だけを対象にします。

変化の直前の値が必要なときに重要な違いです。設備が 10 秒時点で停止し、その瞬間にセンサーが停止状態を記録した場合、ASOF は停止状態を、LT は停止前の 8 秒の値を返します。同時刻の記録が状態変更の **前** と **後** のどちらを表すかに合わせて選びます。同じ秒の中でも小数秒が異なる場合は、その差を含めて比較します。

実習データの 10 秒のイベントでは、ASOF は 10 秒の 100、LT は 8 秒の 64 を選びます。LT は 30 秒のイベントでも同時刻の測定を飛ばして 28 秒の 784 を選びます。

たとえば `TOLERANCE 2s` で 10 秒のアラームを調べると、検索範囲は **8 秒以上 10 秒未満** です。8 秒は許容差の境界なので含め、10 秒はアラームと同時刻なので除外します。範囲内に測定がなければ左側の行を残し、右側に NULL を返します。同時刻の重複の扱いや入力フィルターと出力フィルターの違いは [ASOF JOIN](/ja/dbms-v2/query/joins/asof/) と共通です。

句の順序と引数の制約は、[時系列JOIN、TIMESTAMP、TIEのBNF](/ja/dbms-v2/sql/syntax/time-series-join-syntax/)を参照してください。

[共通の準備と後片付け](/ja/dbms-v2/query/#exercise-setup)を確認し、`setup.sql` を実行してから以下の SQL を試してください。

## 例を選ぶ {#choose-an-example}

| 番号 | 目的 | 実行 |
| --- | --- | --- |
| 1 | [共通データで許容差5秒](#example-1) | 正常終了 |
| 2 | [同時刻だけを許可する0秒の許容差](#example-2) | 正常終了 |
| 3 | [許容差2秒の境界を含む](#example-3) | 正常終了 |
| 4 | [許容差を省略する](#example-4) | 正常終了 |
| 5 | [最終WHEREで選択結果を絞る](#example-5) | 正常終了 |
| 6 | [右入力を先に絞る](#example-6) | 正常終了 |
| 7 | [同時刻の候補から論理順序でFIRSTを選ぶ](#example-7) | 正常終了 |
| 8 | [同時刻の候補から論理順序でLASTを選ぶ](#example-8) | 正常終了 |
| 9 | [既定のTIE ERRORで重複を検出](#example-9) | エラーの確認 |
| 10 | [時間軸のないLOG入力を拒否](#example-10) | エラーの確認 |

## 1. 共通データで許容差5秒 {#example-1}

同じ条件の [ASOF の例 1](/ja/dbms-v2/query/joins/asof/#example-1) と比較してください。10 秒のイベントでは同時刻の測定を使えず 8 秒の 64 を、30 秒のイベントでは 28 秒の 784 を選びます。同時刻の測定がない 21、41、46 秒では ASOF と同じ結果です。60 秒では 50 秒の測定と 10 秒差があり、許容差を超えるため NULL になります。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/lt/01.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/lt/01.json)

```sql
SELECT e.ID AS EVENT_ID,CAST((TO_TIMESTAMP(e.TIME)-1798729200000000000)/1000000000 AS LONG) AS EVENT_S,
 m.ID AS MOTOR_ID,CAST((TO_TIMESTAMP(m.TIME)-1798729200000000000)/1000000000 AS LONG) AS MOTOR_S,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e LT JOIN TS13_MOTOR m ON e.NAME=m.NAME
TOLERANCE 5s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は**6行**です。

| EVENT_ID | EVENT_S | MOTOR_ID | MOTOR_S | MOTOR_VALUE |
| --- | --- | --- | --- | --- |
| 1 | 10 | 103 | 8 | 64 |
| 2 | 21 | 107 | 18 | 324 |
| 3 | 30 | 110 | 28 | 784 |
| 4 | 41 | 114 | 38 | 1444 |
| 5 | 46 | 116 | 44 | 1936 |
| 6 | 60 | NULL | NULL | NULL |


## 2. 同時刻だけを許可する0秒の許容差 {#example-2}

左側のイベント 6 行はすべて残り、右側の観測 ID と値はすべて NULL です。イベントより厳密に前で、かつ時間差が 0 の測定は存在しません。同時刻の測定を使うには [ASOF の許容差 0 秒](/ja/dbms-v2/query/joins/asof/#example-2)を指定してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/lt/02.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/lt/02.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e LT JOIN TS13_MOTOR m ON e.NAME=m.NAME
TOLERANCE 0s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は**6行**です。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | NULL | NULL |
| 2 | NULL | NULL |
| 3 | NULL | NULL |
| 4 | NULL | NULL |
| 5 | NULL | NULL |
| 6 | NULL | NULL |


## 3. 許容差2秒の境界を含む {#example-3}

許容差の境界は含まれます。10、30、46 秒のイベントはそれぞれ 2 秒前の測定が `TOLERANCE 2s` を満たすため、64、784、1936 を選びます。最も近い過去の測定が 3 秒前の 21 秒と 41 秒では NULL になります。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/lt/03.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/lt/03.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e LT JOIN TS13_MOTOR m ON e.NAME=m.NAME
TOLERANCE 2s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は**6行**です。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 103 | 64 |
| 2 | NULL | NULL |
| 3 | 110 | 784 |
| 4 | NULL | NULL |
| 5 | 116 | 1936 |
| 6 | NULL | NULL |


## 4. 許容差を省略する {#example-4}

`TOLERANCE` を省くと過去にさかのぼる距離の制限がなくなります。この例では全イベントに先行する測定があり、6 件すべてに値が返ります。60 秒のイベントも 50 秒の 2500 を選びます。ただし「厳密に前」という条件は残るので、10 秒では引き続き 8 秒の 64 が選ばれます。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/lt/04.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/lt/04.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e LT JOIN TS13_MOTOR m ON e.NAME=m.NAME

WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は**6行**です。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 103 | 64 |
| 2 | 107 | 324 |
| 3 | 110 | 784 |
| 4 | 114 | 1444 |
| 5 | 116 | 1936 |
| 6 | 118 | 2500 |


## 5. 最終WHEREで選択結果を絞る {#example-5}

最終の WHERE は選択後に適用されます。例 4 でイベント 1 と 2 が選んだ 64 と 324 は `m.VALUE>500` を満たさず、残るのは 4 行です。条件を満たす古い測定を探し直さないため、この 2 件は行ごと結果から消えます。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/lt/05.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/lt/05.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e LT JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE e.NAME='edu27_main' AND m.VALUE>500 ORDER BY e.ID;
```

結果は**4行**です。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 3 | 110 | 784 |
| 4 | 114 | 1444 |
| 5 | 116 | 1936 |
| 6 | 118 | 2500 |


## 6. 右入力を先に絞る {#example-6}

右サブクエリで候補を絞ると、VALUE>500の観測は24秒以降なので10秒と21秒はNULLです。 例5の4行に対してNULL込みで6行になります。「条件を満たす直前値」にはこちらを、 「直前値が条件を満たす場合だけ」には例5を使います。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/lt/06.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/lt/06.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e LT JOIN (
 SELECT NAME,TIME,ID,VALUE FROM TS13_MOTOR WHERE VALUE>500
) m TIMESTAMP(TIME) ON e.NAME=m.NAME
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は**6行**です。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | NULL | NULL |
| 2 | NULL | NULL |
| 3 | 110 | 784 |
| 4 | 114 | 1444 |
| 5 | 116 | 1936 |
| 6 | 118 | 2500 |


## 7. 同時刻の候補から論理順序でFIRSTを選ぶ {#example-7}

`TS13_TIES` の 18 秒には SEQ 1（324）と SEQ 2（325）があります。21 秒のイベントで 18 秒のグループが選ばれると候補が 2 件あるため、順序を決める必要があります。`TIE FIRST BY r.SEQ` は SEQ が小さい方の 324 を選びます。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/lt/07.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/lt/07.json)

```sql
SELECT e.ID AS EVENT_ID,r.VALUE AS READING
FROM TS13_EVENT e LT JOIN (SELECT * FROM TS13_TIES WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME) ON e.NAME=r.NAME
TOLERANCE 5s TIE FIRST BY r.SEQ WHERE e.ID=2;
```

結果は**1行**です。

| EVENT_ID | READING |
| --- | --- |
| 2 | 324 |


## 8. 同時刻の候補から論理順序でLASTを選ぶ {#example-8}

同じ18秒グループでTIE LAST BY r.SEQは大きいSEQの325を選びます。基準は VALUEの大小やINSERT順ではなく指定した順序キーです。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/lt/08.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/lt/08.json)

```sql
SELECT e.ID AS EVENT_ID,r.VALUE AS READING
FROM TS13_EVENT e LT JOIN (SELECT * FROM TS13_TIES WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME) ON e.NAME=r.NAME
TOLERANCE 5s TIE LAST BY r.SEQ WHERE e.ID=2;
```

結果は**1行**です。

| EVENT_ID | READING |
| --- | --- |
| 2 | 325 |


## 9. 既定のTIE ERRORで重複を検出 {#example-9}

TIE を指定しない場合の既定値は `TIE ERROR` です。18 秒に候補が 2 件あるので、任意の行を選ばずエラーを返します。例 7、8 のように FIRST または LAST と一意な順序キーを指定してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/lt/09.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/lt/09.json)

```sql
SELECT r.VALUE FROM TS13_EVENT e LT JOIN (SELECT * FROM TS13_TIES WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME) ON e.NAME=r.NAME WHERE e.ID=2;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

{{< dbms_version_status "changed" "v9.0.0" >}}

```text
[ERR-02391: E_TIE_CONFLICT: LT JOIN found multiple rows with the same key and timestamp. Specify TIE FIRST BY or TIE LAST BY with a unique ordering key.]
```

基準時刻を含めず直前の時刻に複数の観測があります。`TIE LAST BY r.SEQ` で最大の連番を選べます。 [同順位の解消方法](/ja/dbms-v2/troubleshooting/tie-conflict/#resolve)

<details>
<summary>以前の診断 · ERR-02037 / SQLSTATE 42804</summary>

```text
Function [E_TIE_CONFLICT] argument data type does not match.
```

[旧サーバーとの互換性](/ja/dbms-v2/troubleshooting/tie-conflict/#compatibility)

</details>

## 10. 時間軸のないLOG入力を拒否 {#example-10}

LOGのTS13_TIESはTIME列があっても時間軸を自動選択しません。 LOGや派生クエリはTIMESTAMP(TIME)を宣言します。例7の指定で正常に実行できます。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/lt/10.sql) · [全結果JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/lt/10.json)

```sql
SELECT e.ID,r.VALUE FROM TS13_EVENT e LT JOIN TS13_TIES r ON e.NAME=r.NAME;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```
