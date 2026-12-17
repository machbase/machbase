---
type: docs
title: '14.1.2 LT JOIN・同時刻を除いた直前状態'
weight: 20
toc: true
aliases:
  - /dbms-9.0/time-series-sql/joins/lt/
---

{{< dbms_since "v9.0.0" >}}

[ASOF JOIN](../asof/)は同時刻の観測も候補にしますが、LTはイベント時刻より**厳密に前**の
観測だけを選びます。「変化の直前の値」が必要なときに使います。10秒に設備が停止し、
同時刻にセンサーが停止状態を記録した場合、ASOFは停止状態を、LTは停止直前の8秒の値を返します。
原因を調べる際はLTが適することがあります。

実習では10秒イベントでASOFが100、LTが8秒の64を選び、30秒も同時刻を飛ばして28秒の784を
選びます。許容差の境界は含みます。未一致や許容差超過では左を保持し右をNULLにします。
重複時刻と入力・結果フィルターの違いは[ASOF](../asof/)と同じです。

記述順と引数制約の全定義は、
[時系列JOIN・TIMESTAMP・TIEの全BNF](../../../reference/sql/syntax/time-series-join-syntax/)を参照してください。

先に[共通の準備と後片付け](../../#실습-준비)を確認します。以下はsetup.sql実行後に使います。

## 例を選ぶ

| 番号 | 目的 | 実行 |
|---|---|---|
| 1 | [共通データで許容差5秒](#example-1) | 正常系 |
| 2 | [同時刻だけを許可する0秒の許容差](#example-2) | 正常系 |
| 3 | [許容差2秒の境界を含む](#example-3) | 正常系 |
| 4 | [許容差を省略する](#example-4) | 正常系 |
| 5 | [最終WHEREで選択結果を絞る](#example-5) | 正常系 |
| 6 | [右入力を先に絞る](#example-6) | 正常系 |
| 7 | [同時刻の候補から論理順序でFIRSTを選ぶ](#example-7) | 正常系 |
| 8 | [同時刻の候補から論理順序でLASTを選ぶ](#example-8) | 正常系 |
| 9 | [既定のTIE ERRORで重複を検出](#example-9) | エラー確認 |
| 10 | [時間軸のないLOG入力を拒否](#example-10) | エラー確認 |

## 1. 共通データで許容差5秒 {#example-1}

同条件の[ASOF例1](../asof/#example-1)と比較してください。10秒では同時刻を使えず8秒の64、
30秒では28秒の784を選びます。同時刻に重ならない21・41・46秒はASOFと同じです。
60秒は最後の50秒との差10秒が許容差を超えるためNULLです。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/lt/01.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/lt/01.json)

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

6行すべてがNULLです。「厳密に前」でありながら差が0の観測は存在しません。
同時刻も使う場合はASOFを指定してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/lt/02.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/lt/02.json)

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

10・30・46秒イベントはそれぞれ2秒前の観測を見つけ、64、784、1936を選びます。
許容差は境界を含みます。直前でも3秒差の21・41秒はNULLです。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/lt/03.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/lt/03.json)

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

過去方向の制限がなくなり、全イベントが値を得ます。60秒も50秒の2500を選びます。
厳密に前という規則は変わらないので、10秒イベントは8秒の64です。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/lt/04.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/lt/04.json)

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

選択後のWHEREで例4の64と324が除外され、4行だけ残ります。適格な古い観測を
探し直さないため、イベント1・2はNULLで残らず結果から消えます。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/lt/05.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/lt/05.json)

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

右サブクエリで候補を絞ると、VALUE>500の観測は24秒以降なので10秒と21秒はNULLです。
例5の4行に対してNULL込みで6行になります。「条件を満たす直前値」にはこちらを、
「直前値が条件を満たす場合だけ」には例5を使います。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/lt/06.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/lt/06.json)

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

18秒グループにSEQ 1の324とSEQ 2の325があるため、21秒で候補時刻を決めた後も
行の順序が必要です。TIE FIRST BY r.SEQは小さいSEQの324を選びます。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/lt/07.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/lt/07.json)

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

同じ18秒グループでTIE LAST BY r.SEQは大きいSEQの325を選びます。基準は
VALUEの大小やINSERT順ではなく指定した順序キーです。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/lt/08.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/lt/08.json)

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

TIEの既定値はERRORです。18秒の2候補から任意に選ばず診断します。
例7・8のようにFIRST/LASTと一意な順序キーを指定します。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/lt/09.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/lt/09.json)

```sql
SELECT r.VALUE FROM TS13_EVENT e LT JOIN (SELECT * FROM TS13_TIES WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME) ON e.NAME=r.NAME WHERE e.ID=2;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

{{< dbms_version_status "changed" "v9.0.0" >}}

```text
[ERR-02391: E_TIE_CONFLICT: LT JOIN found multiple rows with the same key and timestamp. Specify TIE FIRST BY or TIE LAST BY with a unique ordering key.]
```

基準時刻を含めず直前の時刻に複数の観測があります。`TIE LAST BY r.SEQ` で最大の連番を選べます。
[同順位の解消方法](../../../troubleshooting/tie-conflict/#resolve)

<details>
<summary>旧診断 · ERR-02037 / SQLSTATE 42804</summary>

```text
Function [E_TIE_CONFLICT] argument data type does not match.
```

[旧サーバーとの互換性](../../../troubleshooting/tie-conflict/#compatibility)

</details>

## 10. 時間軸のないLOG入力を拒否 {#example-10}

LOGのTS13_TIESはTIME列があっても時間軸を自動選択しません。
LOGや派生クエリはTIMESTAMP(TIME)を宣言します。例7の指定で正常に実行できます。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/lt/10.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/lt/10.json)

```sql
SELECT e.ID,r.VALUE FROM TS13_EVENT e LT JOIN TS13_TIES r ON e.NAME=r.NAME;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```
