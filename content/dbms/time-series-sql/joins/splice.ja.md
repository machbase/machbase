---
type: docs
title: '14.1.8 SPLICE JOIN: 両側の観測の変化時点を並べる'
weight: 80
toc: true
aliases:
  - /dbms-9.0/time-series-sql/joins/splice/
---

{{< dbms_since "v9.0.0" >}}

Machbase 9.0 Standard Edition の SPLICE JOIN
は、キーごとに両入力の観測時刻を合わせた時間軸を作ります。どちらかに新しい観測があるたびに、反対側の直近の値と実際の観測時刻も表示します。

同じキーと時刻で左右に1件ずつ観測がある場合は1行にまとめます。片側に複数ある場合は[同時刻の観測](#splice-tie)を参照してください。

このため、**同じeventが複数行に繰り返し現れます**。
21秒のイベントはmotorが22、24、28秒で変化するたびに再登場します（例3）。
左の行数と結果行数が一致しない点に注意してください。

実習データではmotorの観測時刻が18個、eventが6個あります。
10秒と30秒は両側に存在して1行にまとまるので、時刻の和集合は `18 + 4 = 22` 行です（例1）。

motorは0秒からありますが、最初のeventは10秒です。
0、4、8秒の行ではevent側がNULLになります（例5）。
この3行を除くと19行になります（例2）。**19行はフィルター後の件数であり、SPLICEの固定件数ではありません。**

句の順序と引数の制約は、[時系列JOIN、TIMESTAMP、TIEのBNF](../../../reference/sql/syntax/time-series-join-syntax/)
を参照してください。[共通の準備と後片付け](../../#실습-준비)に従い、setup.sql を実行してから例 1〜8 を試します。

[同じ装置の2つのセンサーを結合する](#single-key) · [同一キーに観測が集中する場合](#key-cost) · [時間範囲と直前の観測](#splice-range)

## 例を選ぶ

| 番号 | 目的 | 実行 |
|---|---|---|
| 1 | [全変化時点の22行を取得する](#example-1) | 正常系 |
| 2 | [eventがある区間の19行を取得する](#example-2) | 正常系 |
| 3 | [21秒のイベントが持ち越される区間を確認する](#example-3) | 正常系 |
| 4 | [右側がない変化時点を確認する](#example-4) | 正常系 |
| 5 | [最初のeventより前のmotorを確認する](#example-5) | 正常系 |
| 6 | [最後のイベントと直前のmotor状態を確認する](#example-6) | 正常系 |
| 7 | [ONキーに不等号は使えない](#example-7) | エラー確認 |
| 8 | [明示的な時間軸のない入力は使えない](#example-8) | エラー確認 |

## 1. 全変化時点の22行を取得する {#example-1}

フィルターを付けず、時刻の和集合全体を取得します。
先頭3行は最初のevent（10秒）より前のmotor観測で、EVENT_IDはNULLです。
event 1（10秒）はmotor 104、105、106、107と対応して4行に現れます。
10秒のevent発生後にmotorが12、16、18秒でさらに3回変化するためです。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/splice/01.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/splice/01.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.NAME=m.NAME
 ORDER BY CASE WHEN e.ID IS NULL THEN 0 ELSE e.ID END,m.ID;
```

結果は**22行**です。先頭8行を示します。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| NULL | 101 | 0 |
| NULL | 102 | 16 |
| NULL | 103 | 64 |
| 1 | 104 | 100 |
| 1 | 105 | 144 |
| 1 | 106 | 256 |
| 1 | 107 | 324 |
| 2 | 107 | 324 |

## 2. eventがある区間の19行を取得する {#example-2}

`e.ID IS NOT NULL` により、eventのない先頭3行を除くと19行になります。
「イベントが一度でも発生した後」の区間を調べる場合に使います。
両側の全区間を確認するなら、例1のようにフィルターなしで取得してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/splice/02.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/splice/02.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE e.ID IS NOT NULL ORDER BY CASE WHEN e.ID IS NULL THEN 0 ELSE e.ID END,m.ID;
```

結果は**19行**です。先頭8行を示します。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 1 | 104 | 100 |
| 1 | 105 | 144 |
| 1 | 106 | 256 |
| 1 | 107 | 324 |
| 2 | 107 | 324 |
| 2 | 108 | 484 |
| 2 | 109 | 576 |
| 2 | 110 | 784 |

## 3. 21秒のイベントが持ち越される区間を確認する {#example-3}

event 2（21秒）だけを取得すると4行になります。
21秒ではmotorの直前の状態、18秒の324が付き、その後motorが22、24、28秒で変わるたびに
**同じevent 2が再び現れます**。
結果のevent行数を発生件数として数えると重複して過大になります。
発生件数は元のテーブルを直接集計してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/splice/03.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/splice/03.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE e.ID=2 ORDER BY CASE WHEN e.ID IS NULL THEN 0 ELSE e.ID END,m.ID;
```

結果は**4行**です。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 2 | 107 | 324 |
| 2 | 108 | 484 |
| 2 | 109 | 576 |
| 2 | 110 | 784 |

## 4. 右側がない変化時点を確認する {#example-4}

`m.ID IS NULL` の行は0行です。
motorは0秒から記録され、すべてのevent時刻ですでに直前の状態が存在するためです。
片側の記録が遅く始まる場合は、その前の区間がNULLになります（例5）。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/splice/04.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/splice/04.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE m.ID IS NULL ORDER BY CASE WHEN e.ID IS NULL THEN 0 ELSE e.ID END,m.ID;
```

結果は**0行**です。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |

## 5. 最初のeventより前のmotorを確認する {#example-5}

`e.ID IS NULL` で取得すると、motorだけがある0、4、8秒の3行が返ります。
SPLICEは両側の時刻を合わせるため、片側だけが存在する区間も残します。
この3行は「まだイベントがなかった」ことを示しています。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/splice/05.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/splice/05.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE e.ID IS NULL ORDER BY CASE WHEN e.ID IS NULL THEN 0 ELSE e.ID END,m.ID;
```

結果は**3行**です。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| NULL | 101 | 0 |
| NULL | 102 | 16 |
| NULL | 103 | 64 |

## 6. 最後のイベントと直前のmotor状態を確認する {#example-6}

event 6（60秒）は1行だけです。60秒以降にmotorの観測がないためです。
値は最後のmotor観測、50秒の2500を保持しています。
10秒前の値が現在の状態として見えるので、時間軸の末尾ではmotor側の時刻も取得し、
状態がどれだけ古いかを確認してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/splice/06.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/splice/06.json)

```sql
SELECT e.ID AS EVENT_ID,m.ID AS MOTOR_ID,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.NAME=m.NAME
WHERE e.ID=6 ORDER BY CASE WHEN e.ID IS NULL THEN 0 ELSE e.ID END,m.ID;
```

結果は**1行**です。

| EVENT_ID | MOTOR_ID | MOTOR_VALUE |
| --- | --- | --- |
| 6 | 118 | 2500 |

## 7. ONキーに不等号は使えない {#example-7}

`ON e.VALUE>m.VALUE` のような不等号条件は拒否されます。
SPLICEのONは、どの系列同士を組み合わせるかを決める等価比較である必要があります。
値の条件で候補を絞る場合は、右入力サブクエリーのWHEREに記述してください。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/splice/07.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/splice/07.json)

```sql
SELECT e.ID FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m ON e.VALUE>m.VALUE;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2010 - Syntax error: near token (E_JOIN_ON_OP).
```

## 8. 明示的な時間軸のない入力は使えない {#example-8}

TS13_LとTS13_RはLOGテーブルで、時間軸が自動では決まりません。
両側に `TIMESTAMP(TIME)` を指定してください。
SPLICEは両入力の時刻を合わせるため、片側だけの指定では足りません。

[SQLをダウンロード](/assets/dbms-9.0/time-series-sql/joins/splice/08.sql) · [全結果JSON](/assets/dbms-9.0/time-series-sql/joins/splice/08.json)

```sql
SELECT l.ID FROM TS13_L l SPLICE JOIN TS13_R r ON l.K=r.K;
```

このSQLはエラーを確認する例です。実際の診断は次のとおりです。

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```

## 同じ装置の2つのセンサーを結合する {#single-key}

[SPLICE 実習ファイル](/assets/dbms-9.0/time-series-sql/splice-key/samples.zip) ·
[01-setup.sql](/assets/dbms-9.0/time-series-sql/splice-key/01-setup.sql) ·
[02-single-key.sql](/assets/dbms-9.0/time-series-sql/splice-key/02-single-key.sql) ·
[05-cleanup.sql](/assets/dbms-9.0/time-series-sql/splice-key/05-cleanup.sql)

例 1〜8 とは独立した実習です。新しい実習用 DB で両テーブル名が未使用か確認します。センサー A と B はどちらも装置 1 を 10 ms 間隔で測定し、B は A より 3 ms
遅れて記録します。

`FROM_TIMESTAMP` に渡す整数の単位はナノ秒です。例えば 10 ms は 10,000,000 ns です。

```sql
CREATE LOG TABLE splice4719_a (k INTEGER, t DATETIME, v INTEGER);
CREATE LOG TABLE splice4719_b (k INTEGER, t DATETIME, v INTEGER);
INSERT INTO splice4719_a VALUES (1, FROM_TIMESTAMP(10000000), 10);
INSERT INTO splice4719_a VALUES (1, FROM_TIMESTAMP(20000000), 20);
INSERT INTO splice4719_b VALUES (1, FROM_TIMESTAMP(13000000), 30);
INSERT INTO splice4719_b VALUES (1, FROM_TIMESTAMP(23000000), 40);
```

● は新しい実測値、括弧内は直前の状態です。最初のイベントではまだ B の測定値がありません。

```text
      10 ms       13 ms       20 ms       23 ms
A      ● 10 ───── (10) ──────  ● 20 ───── (20)
B      NULL        ● 30 ────── (30) ────── ● 40
```

`ON a.k = b.k` で装置を照合し、`TIMESTAMP(t)` で各入力の時間軸を指定します。`event_ns` はこのクエリで両観測のうち新しい時刻をナノ秒で表すために計算した別名です。

```sql
SELECT CASE WHEN b.t IS NULL OR a.t >= b.t THEN TO_TIMESTAMP(a.t)
            ELSE TO_TIMESTAMP(b.t) END AS event_ns,
       TO_TIMESTAMP(a.t) AS a_ns, a.v AS a_val,
       TO_TIMESTAMP(b.t) AS b_ns, b.v AS b_val
FROM splice4719_a a TIMESTAMP(t)
SPLICE JOIN splice4719_b b TIMESTAMP(t) ON a.k = b.k
ORDER BY event_ns;
```

| EVENT_NS | A_NS | A_VAL | B_NS | B_VAL |
| ---: | ---: | ---: | ---: | ---: |
| 10000000 | 10000000 | 10 | NULL | NULL |
| 13000000 | 10000000 | 10 | 13000000 | 30 |
| 20000000 | 20000000 | 20 | 13000000 | 30 |
| 23000000 | 20000000 | 20 | 23000000 | 40 |

20 ms に A は 20 に変わります。B の 30 は 13 ms に測定した値です。`B_NS` は 13,000,000
のままなので観測からの経過時間が分かります。[元の ID と時刻](../../provenance/#splice-sources)

実習後にこの例で作成したテーブルを削除します。

```sql
DROP TABLE splice4719_a;
DROP TABLE splice4719_b;
```

## 同一キーに観測が集中する場合 {#key-cost}

1つの装置に観測が集中する場合は、両テーブルの装置 ID を同じ型にし、`ON a.k = b.k` のように列同士を直接比較します。条件を満たすと Machbase 9.0 Standard
Edition は右側の観測を先にキーごとにまとめ、繰り返し比較する処理を減らします。SQL オプションの追加は不要です。

以下は単一キー最適化の適用条件です。その他の結合条件については
[SPLICE 構文](../../../reference/sql/syntax/time-series-join-syntax/#splice-key)を参照してください。

- 最初の JOIN で同じ型の列1組を `=` で結びます。`ON b.k = a.k` と左右を入れ替えても構いません。
- 両入力で既定のクロックを使います。`TIMESTAMP(t)` は時間軸の列指定なので、既定のクロックと併用できます。

| キーの種類 | 最適化の対象型 |
|---|---|
| 符号付き整数 | `SHORT`, `INTEGER`, `LONG` |
| 符号なし整数 | `USHORT`, `UINTEGER`, `ULONG` |
| 文字列、日時、アドレス | `VARCHAR`、`DATETIME`、`IPV6` |

複合条件、計算式のキー、明示的な SOURCE ID やクロック設定、`WITH PROVENANCE` では通常の比較処理を使います。工場ごとに装置番号が重複する場合は
`ON a.factory_id = b.factory_id AND a.device_id = b.device_id`
のように必要な条件をすべて残します。[性能の確認](../../../performance-tuning/performance-query-tuning/#splice-cost)

SPLICE JOIN の単一キー最適化は左右で同じ型が必要です。[INTERPOLATE JOIN の混合整数キー](../interpolate/#integer-keys)には別の条件があります。

### 一致するキーがない場合と NULL

一方の入力が空、または反対側に同じキーがない場合は、元の各行を残して反対側の列を NULL にします。ハッシュが同じでも実際の値が異なるキーは区別します。

キーまたは時刻が NULL の行は反対側が NULL のまま残り、後続イベントに値を引き継ぎません。キーと時刻が有効で測定値だけが NULL なら、その NULL
が最新の状態として引き継がれることがあります。

## 同時刻に複数の観測がある場合 {#splice-tie}

[04-tie.sql](/assets/dbms-9.0/time-series-sql/splice-key/04-tie.sql) ·
[期待結果](/assets/dbms-9.0/time-series-sql/splice-key/expected.json)

このファイルは専用の2テーブルを作成し、照会後に削除します。10 ns に左の ID は 1、2、右は 101、102、103 です。20 ns に左の ID 10 が追加されます。

| 代表の選択 | 左 ID | 右 ID |
|---|---|---|
| `FIRST` | `TIE LEFT FIRST BY L.ID` → 1 | `TIE RIGHT FIRST BY R.ID` → 101 |
| `LAST` | `TIE LEFT LAST BY L.ID` → 2 | `TIE RIGHT LAST BY R.ID` → 103 |

```sql
SELECT L.ID AS LI, R.ID AS RI
FROM T4373_SPP_L L TIMESTAMP(TM)
SPLICE JOIN T4373_SPP_R R TIMESTAMP(TM)
ON L.K=R.K
TIE LEFT FIRST BY L.ID
TIE RIGHT FIRST BY R.ID;
```

| LI | RI |
| ---: | ---: |
| 1 | 101 |
| 2 | 102 |
| 1 | 103 |
| 10 | 101 |

表は組み合わせを説明するための順序です。表示順が重要なら最後に `ORDER BY` を指定します。

1. 10 ns では左右の ID の昇順で (1, 101)、(2, 102) を組み合わせます。
2. 残った右の 103 には `TIE LEFT FIRST` で選んだ左の 1 を付けます。
3. 20 ns では `TIE RIGHT FIRST` で選んだ右の 101 を引き継ぎます。`TIE RIGHT LAST BY R.ID` なら 103 です。

`LAST` は代表値を選び、組み合わせの順序は変えません。代表値を選ぶ時刻のグループ内で `BY` キーの組は NULL を含まず、一意である必要があります。既定の `ERROR`
は、必要な代表値が一意に決まらない場合に発生します。

`ERR-02391` の `left input` または `right input` で対象を確認します。`TIE LEFT FIRST BY L.ID` や
`TIE RIGHT LAST BY R.ID` を指定します。両側で必要なら両方を使います。
[同順位の解消方法](../../../troubleshooting/tie-conflict/#tie-policies)

## 照会の開始時刻と直前の観測 {#splice-range}

[2つのセンサーの例](#single-key)で 20 ms 以降を表示するとします。全履歴を結合してイベント時刻で絞ると、20 ms の A は 20、B は 30 です。両入力で 20 ms
より前を先に除くと B の 13 ms の観測が消え、20 ms で B が NULL になります。

最終 `WHERE` は結合結果に適用されます。`b.t` を 20 ms 以上に制限すると、20 ms の行も `b.t` が 13 ms のため除外されます。`OR b.t IS NULL`
を追加しても範囲外の実時刻 13 ms
は条件を満たしません。[範囲探索の確認](../../../performance-tuning/performance-query-tuning/#splice-plan)
