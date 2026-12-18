---
type: dbms-v2
title: WINDOW JOIN · イベント前後の集計
weight: 50
toc: true
original: /ja/dbms/time-series-sql/joins/window/
description: 1 件のイベントに複数の測定が対応するとき、区間内の件数と平均を計算します。
---

{{< dbms_since "v9.0.0" >}}

{{< v2-lab "join" "モーターの実測値とイベントの照合 · WINDOW" "window" >}}

同じ 60 秒の時間窓でも、アラームが鳴った時刻によって集計する行数は異なります。グラフで 21 秒と 60 秒を選んでください。`WINDOW JOIN` は左側のアラームごとに右側の実測値の時間範囲を決め、**範囲内の観測をすべて集計** します。

| アラーム | 60 秒の時間窓 | 対象となる観測 | 解釈 |
|---|---|---|---|
| 21 秒 | −39 秒以上 21 秒以下 | 0、4、8、10、12、16、18 秒の 7 件 | 合計 904、平均は約 129.143 |
| 60 秒 | 0 秒以上 60 秒以下 | 0～50 秒の全 18 件 | 0 秒に測定した値 0 も件数に含む |

`RANGE BETWEEN 60s PRECEDING AND CURRENT ROW` は **両端を含みます**。右側の行は同時刻でも 1 行ずつ数えます。右側の測定値や時刻は `AVG(m.VALUE)`、`MAX(m.TIME)` のように集計します。アラームごとに範囲が決まるので、[最初の例](#example-1)では別途 `GROUP BY` を指定していません。

### 行がない場合と値だけがない場合 {#no-rows-a-missing-value-or-a-measured-zero}

| 集計対象 | COUNT(*) | COUNT(m.VALUE) | AVG(m.VALUE) |
|---|---:|---:|---:|
| 観測がない時間窓 | 0 | 0 | NULL |
| 測定値が NULL の観測 1 件 | 1 | 0 | NULL |
| 実際に 0 を測定した観測 1 件 | 1 | 1 | 0 |

時間窓が空なら `SUM` も NULL です。収集が途切れた区間と実際の停止値 0 を区別するには、2 つの COUNT を一緒に表示します。[アラーム前 1 分間の平均](/ja/dbms-v2/cookbook/window/)で 1 件のアラームを確認できます。

## 窓の境界と直前の状態 {#window-boundaries-and-the-prevailing-state}

境界には PRECEDING、CURRENT ROW、FOLLOWING を使います。WINDOW JOIN は UNBOUNDED をサポートしません。NULL 境界は空の窓になり、負の幅は 0 に補正されます。上下限が逆の範囲はエラーです。

既定の `EXCLUDE PREVAILING` では時間窓内の行だけを集計します。`INCLUDE PREVAILING` では、有効な時間窓の **開始時刻にちょうど一致する観測がない場合**、同じキーの直前の状態を 1 行追加します。時間窓内にほかの測定があっても適用されます。

| 時間窓と観測 | 追加する行 | 理由 |
|---|---|---|
| 21 秒のアラーム、19～21 秒の時間窓 | 18 秒 | 時間窓は空で、19 秒の直前に測定あり |
| 10 秒のアラーム、8～10 秒の時間窓 | なし | 8 秒ちょうどに測定あり |
| 10 秒のアラーム、7～10 秒の時間窓 | 4 秒 | 8 秒と 10 秒に測定があっても、7 秒には測定なし |

3 番目のケースで 4 秒の測定を加えると、集計対象は 4、8、10 秒の 3 件です。開始前の状態を加えた平均は、時間窓内の測定だけを使った平均とは意味が変わります。`AVG` は各行を同じ重みで扱います。

直前の状態として選ぶ時刻に複数の行がある場合は、`INCLUDE PREVAILING TIE LAST BY r.SEQ` のように右側の入力の一意な連番で 1 行を決めます。時間窓内の行数はこの規則では減りません。[ERR-02391 と同順位の解消](/ja/dbms-v2/troubleshooting/tie-conflict/#tie-policies)を参照してください。

この節の時間窓は **時間範囲** を基準にします。[ROWS ウィンドウフレーム](/ja/dbms-v2/query/rows/) では行数で範囲を決めます。

句の順序と引数の制約は、[時系列 JOIN、TIMESTAMP、TIE の BNF](/ja/dbms-v2/sql/syntax/time-series-join-syntax/)を参照してください。

[共通の準備と後片付け](/ja/dbms-v2/query/#exercise-setup)を確認し、`setup.sql` を実行してから以下の SQL を試してください。

## 例を選ぶ {#choose-an-example}

| 番号 | 目的 | 実行 |
| --- | --- | --- |
| 1 | [イベントごとに直前 1 分間を集計する](#example-1) | 正常終了 |
| 2 | [時間窓の両端をイベント時刻にそろえる](#example-2) | 正常終了 |
| 3 | [3 秒の時間窓に下限を含める](#example-3) | 正常終了 |
| 4 | [観測のない時間窓を確認する](#example-4) | 正常終了 |
| 5 | [開始時刻の直前の状態を加える](#example-5) | 正常終了 |
| 6 | [4 秒の時間窓に COUNT(expr) を適用](#example-6) | 正常終了 |
| 7 | [WINDOW JOIN で UNBOUNDED が使えない理由](#example-7) | エラーの確認 |
| 8 | [右側の測定値に集計が必要な理由](#example-8) | エラーの確認 |

## 1. イベントごとに直前 1 分間を集計する {#example-1}

60 秒の広い窓なので、多くの観測が含まれます。21 秒のイベントには 0、4、8、10、12、16、18 秒の 7 行が入り、平均は `904 / 7 = 129.1428571` です。イベント時刻が進むにつれ、行数は 4 → 7 → 11 → 14 → 16 → 18 と増えます。窓の始点がデータの開始より前なら、存在する観測だけを集計します。初期区間は標本が少ないため、平均とともに N も確認してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/window/01.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/window/01.json)

```sql
SELECT e.ID AS EVENT_ID,COUNT(*) AS N,AVG(m.VALUE) AS MEAN
FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE BETWEEN 60s PRECEDING AND CURRENT ROW

WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は **6 行** です。

| EVENT_ID | N | MEAN |
| --- | --- | --- |
| 1 | 4 | 45 |
| 2 | 7 | 129.1428571 |
| 3 | 11 | 331.6363636 |
| 4 | 14 | 529.4285714 |
| 5 | 16 | 694.5 |
| 6 | 18 | 884.2222222 |


## 2. 時間窓の両端をイベント時刻にそろえる {#example-2}

`0s PRECEDING` は時間窓の下限と上限が共にイベント時刻となる 1 点だけの範囲です。同時刻の測定がある 10 秒と 30 秒のイベントだけが各 1 行を集計します。ほかの時間窓は空で、`COUNT(*)` は 0、AVG は NULL です。件数が 0 で平均が NULL なら、その時刻に測定がなかったことを示します。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/window/02.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/window/02.json)

```sql
SELECT e.ID AS EVENT_ID,COUNT(*) AS N,AVG(m.VALUE) AS MEAN
FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE BETWEEN 0s PRECEDING AND CURRENT ROW

WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は **6 行** です。

| EVENT_ID | N | MEAN |
| --- | --- | --- |
| 1 | 1 | 100 |
| 2 | 0 | NULL |
| 3 | 1 | 900 |
| 4 | 0 | NULL |
| 5 | 0 | NULL |
| 6 | 0 | NULL |


## 3. 3 秒の時間窓に下限を含める {#example-3}

21 秒のイベントの時間窓は `[18, 21]` です。下限を含むので 18 秒の測定が 1 行入ります。10 秒では `[7, 10]` 内の 8 秒と 10 秒を集計して平均 82、30 秒では `[27, 30]` 内の 28 秒と 30 秒を集計して平均 842 になります。下限が含まれることを 21 秒のイベントで確認できます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/window/03.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/window/03.json)

```sql
SELECT e.ID AS EVENT_ID,COUNT(*) AS N,AVG(m.VALUE) AS MEAN
FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE BETWEEN 3s PRECEDING AND CURRENT ROW

WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は **6 行** です。

| EVENT_ID | N | MEAN |
| --- | --- | --- |
| 1 | 2 | 82 |
| 2 | 1 | 324 |
| 3 | 2 | 842 |
| 4 | 1 | 1444 |
| 5 | 1 | 1936 |
| 6 | 0 | NULL |


## 4. 観測のない時間窓を確認する {#example-4}

窓を 2 秒に縮めると、21 秒の窓は `[19, 21]` になり、18 秒の観測が外れます。21、41、60 秒の窓は空で、`COUNT(*)` は 0、平均は NULL になります。窓幅が収集周期より狭いと、空の窓が増えます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/window/04.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/window/04.json)

```sql
SELECT e.ID AS EVENT_ID,COUNT(*) AS N,AVG(m.VALUE) AS MEAN
FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE BETWEEN 2s PRECEDING AND CURRENT ROW

WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は **6 行** です。

| EVENT_ID | N | MEAN |
| --- | --- | --- |
| 1 | 2 | 82 |
| 2 | 0 | NULL |
| 3 | 2 | 842 |
| 4 | 0 | NULL |
| 5 | 1 | 1936 |
| 6 | 0 | NULL |


## 5. 開始時刻の直前の状態を加える {#example-5}

例 4 と同じ 2 秒の時間窓に `INCLUDE PREVAILING` だけを追加しました。空だった 21 秒の時間窓には下限直前の 18 秒の 324 が、41 秒には 38 秒の 1444 が、60 秒には 50 秒の 2500 が加わり、NULL がなくなります。10、30、46 秒の結果は変わりません。それぞれ下限の 8、28、44 秒にちょうど測定があるためです。追加分は時間窓外の観測なので、区間平均の意味が変わることに注意してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/window/05.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/window/05.json)

```sql
SELECT e.ID AS EVENT_ID,COUNT(*) AS N,AVG(m.VALUE) AS MEAN
FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE BETWEEN 2s PRECEDING AND CURRENT ROW
INCLUDE PREVAILING
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は **6 行** です。

| EVENT_ID | N | MEAN |
| --- | --- | --- |
| 1 | 2 | 82 |
| 2 | 1 | 324 |
| 3 | 2 | 842 |
| 4 | 1 | 1444 |
| 5 | 1 | 1936 |
| 6 | 1 | 2500 |


## 6. 4 秒の時間窓に COUNT(expr) を適用 {#example-6}

4 秒窓では 46 秒の範囲が `[42, 46]` になり、42 秒と 44 秒の 2 行が入ります。平均は `(1764 + 1936) / 2 = 1850` です。例 4 の 2 秒窓では 1 行だけで 1936 でした。窓幅によって標本数も平均も変わるため、N を併せて確認してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/window/06.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/window/06.json)

```sql
SELECT e.ID AS EVENT_ID,COUNT(*) AS N,AVG(m.VALUE) AS MEAN
FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME
RANGE BETWEEN 4s PRECEDING AND CURRENT ROW

WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

結果は **6 行** です。

| EVENT_ID | N | MEAN |
| --- | --- | --- |
| 1 | 2 | 82 |
| 2 | 1 | 324 |
| 3 | 2 | 842 |
| 4 | 1 | 1444 |
| 5 | 2 | 1850 |
| 6 | 0 | NULL |


## 7. WINDOW JOIN で UNBOUNDED が使えない理由 {#example-7}

WINDOW JOIN の境界はイベント時刻を基準とする有限範囲である必要があり、`UNBOUNDED` は使えません。 `60s PRECEDING` のような具体的な期間を指定してください。先頭から累積したい場合は、[ROWS ウィンドウフレーム](/ja/dbms-v2/query/rows/)を使います。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/window/07.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/window/07.json)

```sql
SELECT COUNT(*) FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW;
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2010 - Syntax error: near token (E_WINDOW_UNBOUNDED).
```


## 8. 右側の測定値に集計が必要な理由 {#example-8}

`m.VALUE` を集計せずに取得しようとするとエラーになります。時間窓内には複数の行があり得るため、どの値を表示するかを決められません。`AVG(m.VALUE)` や `MAX(m.VALUE)` のように集計するか、1 行だけ必要なら [ASOF](/ja/dbms-v2/query/joins/asof/) を使ってください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/joins/window/08.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/joins/window/08.json)

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m ON e.NAME=m.NAME RANGE BETWEEN 1s PRECEDING AND CURRENT ROW;
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2010 - Syntax error: near token (E_WINDOW_AGGREGATE).
```
