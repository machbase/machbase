---
type: dbms-v2
title: ASOF JOIN · その時点までの最新の状態
weight: 10
toc: true
original: /ja/dbms/time-series-sql/joins/asof/
description: 同じ機器でアラーム発生時刻までに記録した最後の測定を探します。同時刻を含み、許容時間を超えた測定は除外します。
---

{{< dbms_since "v9.0.0" >}}

{{< v2-lab "join" "モーターの実測値とイベントの照合 · ASOF" "asof" >}}

10 秒、21 秒、60 秒を順に選びます。許容差が 5 秒なら、**アラームの 5 秒前から発生時刻まで** の両端を含む範囲で探します。

| アラーム発生時刻 | 候補を探す範囲 | 範囲内の測定時刻 | 選択 |
|---|---|---|---|
| 10 秒 | 5 秒以上 10 秒以下 | 8 秒、10 秒 | 10 秒の 100 |
| 21 秒 | 16 秒以上 21 秒以下 | 16 秒、18 秒 | 18 秒の 324 |
| 60 秒 | 55 秒以上 60 秒以下 | なし | 右側の列だけが NULL |

アラームとモーターの測定間隔が異なる場合、ASOF は同じ機器の **アラーム発生時刻までの最後の行** を選びます。同時刻の測定も対象です。測定時刻を基準にすると、サーバーに遅れて届いた過去の測定も次のクエリでは候補になります。

`TOLERANCE 5s`は選択観測とイベントの時間差 5 秒以下を許容します。省略すると過去方向の時間差を制限しません。候補がない場合や許容差を超える場合も、左イベントを保持し右を NULL にします。

共通データでは 21 秒のイベントが 18 秒の観測を選びます。22 秒の方が近くても未来なので候補外です。下の例で許容差を変えながら確認してください。

## 重複とフィルターの位置 {#duplicates-and-where-filters-go}

同じキー・時刻に複数候補があると既定の TIE ERROR で失敗します。 `TIE FIRST BY m.SEQ`または`TIE LAST BY m.SEQ`で論理順序を指定します。順序キーが NULL、または最後まで同順位ならエラーです。物理保存順に依存しないでください。

右入力のサブクエリ内 WHERE は候補を絞り、最終 WHERE は選択後の結果を絞ります。最終 WHERE で選択行が落ちても別候補は選び直しません。時間 JOIN を連結しても基準は最初の左行の時刻です。

句の順序と引数の制約は、[時系列 JOIN、TIMESTAMP、TIE の BNF](/ja/dbms-v2/sql/syntax/time-series-join-syntax/)を参照してください。

[共通の準備と後片付け](/ja/dbms-v2/query/#exercise-setup)を確認し、`setup.sql` を実行してから以下の SQL を試してください。

## 例を選ぶ {#choose-an-example}

| 番号 | 目的 | 実行 |
| --- | --- | --- |
| 1 | [許容差を 5 秒にする](#example-1) | 正常終了 |
| 2 | [許容差 0 秒で同時刻だけを選ぶ](#example-2) | 正常終了 |
| 3 | [許容差 2 秒の境界を含める](#example-3) | 正常終了 |
| 4 | [許容差を省略する](#example-4) | 正常終了 |
| 5 | [結合後の結果を WHERE で絞る](#example-5) | 正常終了 |
| 6 | [結合前に右側の入力を絞る](#example-6) | 正常終了 |
| 7 | [同時刻の候補から FIRST で最小の連番を選ぶ](#example-7) | 正常終了 |
| 8 | [同時刻の候補から LAST で最大の連番を選ぶ](#example-8) | 正常終了 |
| 9 | [既定の TIE ERROR で同時刻の重複を検出](#example-9) | エラーの確認 |
| 10 | [LOG 入力の時間軸が未指定の場合](#example-10) | エラーの確認 |

## 1. 許容差を 5 秒にする {#example-1}

`TOLERANCE 5s` ではイベントと同時刻か、最大 5 秒前までの測定を許可します。21 秒のイベントでは 18 秒の 324 を選びます。22 秒の測定は未来なので対象外です。60 秒のイベントで最も新しい測定は 50 秒です。10 秒差で許容差を超えるため NULL になります。右側が NULL でも左側のイベント 6 行はすべて残ります。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/asof/01.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/asof/01.json)

```sql
SELECT e.ID AS EVENT_ID,CAST((TO_TIMESTAMP(e.TIME)-1798729200000000000)/1000000000 AS LONG) AS EVENT_S,
 m.ID AS MOTOR_ID,CAST((TO_TIMESTAMP(m.TIME)-1798729200000000000)/1000000000 AS LONG) AS MOTOR_S,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e ASOF JOIN TS13_MOTOR m ON e.NAME=m.NAME
TOLERANCE 5s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は **6 行** です。

| EVENT_ID | EVENT_S | MOTOR_ID | MOTOR_S | MOTOR_VALUE |
| --- | --- | --- | --- | --- |
| 1 | 10 | 104 | 10 | 100 |
| 2 | 21 | 107 | 18 | 324 |
| 3 | 30 | 111 | 30 | 900 |
| 4 | 41 | 114 | 38 | 1444 |
| 5 | 46 | 116 | 44 | 1936 |
| 6 | 60 | NULL | NULL | NULL |


## 2. 許容差 0 秒で同時刻だけを選ぶ {#example-2}

`TOLERANCE 0s` は同時刻の測定だけを許可します。10 秒と 30 秒のイベントだけが同時刻の観測（ID 104、111）を見つけます。残る 4 行は右側の列が NULL です。許容差を 0 にすると ASOF は時刻が完全に一致する測定に絞られます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/asof/02.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/asof/02.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e ASOF JOIN TS13_MOTOR m ON e.NAME=m.NAME
TOLERANCE 0s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は **6 行** です。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 104 | 100 |
| 2 | NULL | NULL |
| 3 | 111 | 900 |
| 4 | NULL | NULL |
| 5 | NULL | NULL |
| 6 | NULL | NULL |


## 3. 許容差 2 秒の境界を含める {#example-3}

許容差は **境界を含みます**。46 秒のイベントは 44 秒の測定からちょうど 2 秒後なので、`TOLERANCE 2s` を満たして 1936 を選びます。3 秒差の 21 秒と 41 秒のイベントは行が残り、右側の測定列だけが NULL になります。許容差の境界を確認するときの例です。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/asof/03.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/asof/03.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e ASOF JOIN TS13_MOTOR m ON e.NAME=m.NAME
TOLERANCE 2s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は **6 行** です。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 104 | 100 |
| 2 | NULL | NULL |
| 3 | 111 | 900 |
| 4 | NULL | NULL |
| 5 | 116 | 1936 |
| 6 | NULL | NULL |


## 4. 許容差を省略する {#example-4}

TOLERANCE を省くと、過去にさかのぼれる時間に制限がなくなります。例 1 で NULL だった 60 秒のイベントでも、10 秒前の 50 秒の測定（2500）が選ばれます。同じキーでその時点までに測定がなければ NULL のままです。測定が途切れた区間では、かなり前の値が現在の状態に見えることがあります。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/asof/04.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/asof/04.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e ASOF JOIN TS13_MOTOR m ON e.NAME=m.NAME

WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は **6 行** です。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 104 | 100 |
| 2 | 107 | 324 |
| 3 | 111 | 900 |
| 4 | 114 | 1444 |
| 5 | 116 | 1936 |
| 6 | 118 | 2500 |


## 5. 結合後の結果を WHERE で絞る {#example-5}

最終の WHERE は **JOIN が行を選んだ後** に適用されます。例 4 でイベント 1 と 2 が選んだ 100 と 324 は `m.VALUE>500` を満たさず、残るのは 4 行です。条件を満たす古い測定を探し直すことはなく、イベント 1 と 2 は行ごと結果から消えます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/asof/05.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/asof/05.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e ASOF JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE e.NAME='edu27_main' AND m.VALUE>500 ORDER BY e.ID;
```

結果は **4 行** です。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 3 | 111 | 900 |
| 4 | 114 | 1444 |
| 5 | 116 | 1936 |
| 6 | 118 | 2500 |


## 6. 結合前に右側の入力を絞る {#example-6}

同じ VALUE>500 を右サブクエリに置くと、候補集合が変わります。500 を超える観測は 24 秒以降なので 10 秒・ 21 秒のイベントは未一致の NULL です。例 5 は 4 行ですが、こちらは NULL を含めた 6 行です。候補の条件か、選択後の結果条件かを先に決めてください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/asof/06.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/asof/06.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e ASOF JOIN (
 SELECT NAME,TIME,ID,VALUE FROM TS13_MOTOR WHERE VALUE>500
) m TIMESTAMP(TIME) ON e.NAME=m.NAME
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は **6 行** です。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | NULL | NULL |
| 2 | NULL | NULL |
| 3 | 111 | 900 |
| 4 | 114 | 1444 |
| 5 | 116 | 1936 |
| 6 | 118 | 2500 |


## 7. 同時刻の候補から FIRST で最小の連番を選ぶ {#example-7}

`TS13_TIES` には 18 秒の測定が SEQ 1（324）と SEQ 2（325）の 2 件あります。21 秒のイベントでこのグループが選ばれると候補が 2 件あるため、順序を決める必要があります。`TIE FIRST BY r.SEQ` は SEQ が小さい方の 324 を選びます。順序キーは NULL を含まず、グループ内で一意である必要があります。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/asof/07.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/asof/07.json)

```sql
SELECT e.ID AS EVENT_ID,r.VALUE AS READING
FROM TS13_EVENT e ASOF JOIN (SELECT * FROM TS13_TIES WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME) ON e.NAME=r.NAME
TOLERANCE 5s TIE FIRST BY r.SEQ WHERE e.ID=2;
```

結果は **1 行** です。

| EVENT_ID | READING |
| --- | --- |
| 2 | 324 |


## 8. 同時刻の候補から LAST で最大の連番を選ぶ {#example-8}

TIE LAST BY r.SEQ では大きい SEQ の 325 を選びます。基準は VALUE の大小や INSERT 順ではなく、明示した順序キーです。業務上の「後の記録」は、入力側が SEQ で表現する必要があります。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/asof/08.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/asof/08.json)

```sql
SELECT e.ID AS EVENT_ID,r.VALUE AS READING
FROM TS13_EVENT e ASOF JOIN (SELECT * FROM TS13_TIES WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME) ON e.NAME=r.NAME
TOLERANCE 5s TIE LAST BY r.SEQ WHERE e.ID=2;
```

結果は **1 行** です。

| EVENT_ID | READING |
| --- | --- |
| 2 | 325 |


## 9. 既定の TIE ERROR で同時刻の重複を検出 {#example-9}

TIE を省略すると既定の `TIE ERROR` が適用されます。18 秒の候補が 2 件あるため、どちらかを自動で選ぶことなくエラーを返します。例 7、8 のように FIRST または LAST と一意な順序キーを指定してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/asof/09.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/asof/09.json)

```sql
SELECT r.VALUE FROM TS13_EVENT e ASOF JOIN (SELECT * FROM TS13_TIES WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME) ON e.NAME=r.NAME WHERE e.ID=2;
```

この SQL はエラーを確認する例です。次の診断が返ります。

{{< dbms_version_status "changed" "v9.0.0" >}}

```text
[ERR-02391: E_TIE_CONFLICT: ASOF JOIN found multiple rows with the same key and timestamp. Specify TIE FIRST BY or TIE LAST BY with a unique ordering key.]
```

基準時刻以前の選択時刻に複数の観測があります。`TIE FIRST BY r.SEQ` で最小の連番を選べます。 [同順位の解消方法](/ja/dbms-v2/troubleshooting/tie-conflict/#resolve)

<details>
<summary>以前の診断 · ERR-02037 / SQLSTATE 42804</summary>

```text
Function [E_TIE_CONFLICT] argument data type does not match.
```

[旧サーバーとの互換性](/ja/dbms-v2/troubleshooting/tie-conflict/#compatibility)

</details>

## 10. LOG 入力の時間軸が未指定の場合 {#example-10}

TS13_TIES は LOG で、TIME という名前だけでは時間軸になりません。TAG は BASETIME を使いますが、LOG や派生クエリは TIMESTAMP(TIME)で時間軸を宣言します。例 7 のように明示すれば実行できます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/asof/10.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/asof/10.json)

```sql
SELECT e.ID,r.VALUE FROM TS13_EVENT e ASOF JOIN TS13_TIES r ON e.NAME=r.NAME;
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```
