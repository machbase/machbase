---
type: dbms
title: ウィンドウ関数と OVER・ROWS・RANGE
weight: 80
toc: true
description: 測定行を保ったまま直前値、装置別の順位、累積和を求めます。同順位や欠損値による結果の違いも比較します。
aliases:
  - /dbms/reference/sql/syntax/window-function-over-syntax/
  - /dbms-9.0/reference/sql/syntax/window-function-over-syntax/
---

{{< dbms_since >}}

各測定行をそのまま残し、直前値との差や装置別の合計を同じ行に表示するには `OVER` を使います。以下の実習は Standard Edition を基準にしています。

| 表示したい値 | 計算方法 |
|---|---|
| 直前の測定値との差 | [LAG を引いて変化量を計算](#window-expressions) |
| MQTT トピック別の直前の温度 | [TEXT で装置を区別](#text-partition)してから[温度差を比較](#mqtt-lag) |
| 同順位の次の番号 | [RANK と DENSE_RANK を比較](#topic-ranks) |
| 現在行と直前の 2 行の平均 | [ROWS 2 PRECEDING](#rows-bnf) |
| 測定値がない行も含めた件数 | [COUNT(*) と COUNT(値) を比較](#sensor-counts) |
| 同一時刻の 2 行をまとめて累積 | [RANGE と ROWS の違い](#peers90) |

## 構文 {#syntax}

{{< sql_syntax name="over" >}}

{{< sql_syntax name="rows" >}}

```text
LAG(value_expression [, offset]) OVER (
    [PARTITION BY partition_expression [, ...]]
    [ORDER BY sort_key [, ...]]
)

LEAD(value_expression [, offset]) OVER (
    [PARTITION BY partition_expression [, ...]]
    [ORDER BY sort_key [, ...]]
)
```

| 要素 | 説明 |
|------|------|
| `value_expression` | 前後の行から取得する値 |
| `offset` | 現在行からの行数。9.0 では省略時は 1、指定する場合は 1 以上の整数 |
| `PARTITION BY` | 比較対象の行をグループに分ける式のリスト。省略時は結果全体を 1 グループとして扱う |
| `ORDER BY` | グループ内の比較順序を定める式リスト |

`OVER` は必須ですが、括弧内の `PARTITION BY` と `ORDER BY` は省略できます。時刻順で比較する場合は `ORDER BY time` のように基準を明示します。同じソート値の行同士は、この式だけでは順序を区別できません。出力順も必要なら SELECT の末尾にも ORDER BY を指定します。

### 3 回の測定で変化量を確認する {#check-changes-over-three-readings}

{{< dbms_since "v9.0.0" >}}

空の実習用 DB に以下の 3 行を入力します。`LAG(val)` と `LAG(val,1)` はどちらも 1 行前の値を返すので、同じ文で直前値の表示と変化量の計算ができます。

```sql
CREATE LOG TABLE V2QRC_W(id INTEGER, val DOUBLE);
INSERT INTO V2QRC_W VALUES (1, 10);
INSERT INTO V2QRC_W VALUES (2, 12);
INSERT INTO V2QRC_W VALUES (3, 11);

SELECT id, val,
       LAG(val,1) OVER (ORDER BY id) AS prev_val,
       val - LAG(val,1) OVER (ORDER BY id) AS delta
FROM V2QRC_W ORDER BY id;
```

| ID | VAL | PREV_VAL | DELTA |
|---:|---:|---:|---:|
| 1 | 10 | NULL | NULL |
| 2 | 12 | 10 | 2 |
| 3 | 11 | 12 | −1 |

最初の行は直前の行がないため NULL です。2 行目と 3 行目の符号で、値が上がったか下がったかが分かります。`LAG(val,0)` や、第 3 引数で既定値を渡す `LAG(val,1,0)` は `ERR-02036` で拒否されます。確認後はこの実習専用の `V2QRC_W` を削除します。以降の例ではこのテーブルは不要です。

<a id="text-partition-ref"></a>

### TEXT でパーティションを分ける {#text-partition}

{{< dbms_since "v9.0.0" >}}

Machbase 9.0 Standard Edition では `PARTITION BY` に TEXT 列または TEXT を返す式を直接指定できます。値の長さと全バイトを比較するため、末尾の 1 文字だけが異なるトピックも区別できます。Cluster Edition は `OVER` に対応していません。

[実習ファイル一式](/assets/dbms/ja/9.0/time-series-sql/text-partition/samples.zip) ·
[01-basic.sql](/assets/dbms-9.0/time-series-sql/text-partition/01-basic.sql) ·
[02-cast-comparison.sql](/assets/dbms-9.0/time-series-sql/text-partition/02-cast-comparison.sql)

#### 同じトピックの直前の行を探す {#find-the-preceding-row-in-each-topic}

2 つのトピックの測定値を交互に記録しています。以下では未使用のテーブル名を選び、比較を終えるまでテーブルを残しておいてください。

```sql
CREATE LOG TABLE DOC_TOPIC (id INTEGER, topic TEXT);
INSERT INTO DOC_TOPIC VALUES (1, 'abcdA');
INSERT INTO DOC_TOPIC VALUES (2, 'abcdB');
INSERT INTO DOC_TOPIC VALUES (3, 'abcdA');
INSERT INTO DOC_TOPIC VALUES (4, 'abcdB');

SELECT id, topic,
       LAG(id, 1) OVER (PARTITION BY topic ORDER BY id) AS prev_id
FROM DOC_TOPIC
ORDER BY id;
```

| id | topic | prev_id |
|---:|---|---:|
| 1 | abcdA | NULL |
| 2 | abcdB | NULL |
| 3 | abcdA | 1 |
| 4 | abcdB | 2 |

`abcdA` は ID 1 と 3、`abcdB` は 2 と 4 です。各トピックの先頭行は直前の行がないため NULL になります。3 行目は同じトピックの 1 行目を参照します。

#### パーティションと並び順を区別する {#separate-partitioning-from-ordering}

| 指定箇所 | TEXT | 用途 |
|---|---|---|
| `PARTITION BY topic` | O | トピック別に行をまとめます。|
| `OVER (ORDER BY topic)` | X | ウィンドウ内の TEXT ソートは `ERR-02353` になります。|
| `ORDER BY topic, id` | O | SELECT の最後で表示順を決めます。|

```sql
SELECT id, topic,
       LAG(id, 1) OVER (PARTITION BY topic ORDER BY id) AS prev_id
FROM DOC_TOPIC
ORDER BY topic, id;
```

内側の `ORDER BY id` が直前の行を決めます。表示順が 1、3、2、4 に変わっても、各 ID の `prev_id` は変わりません。

#### VARCHAR 変換と旧バージョンでの使い方 {#varchar-casts-and-compatibility-with-earlier-versions}

```sql
SELECT id, topic,
       LAG(id, 1) OVER (PARTITION BY CAST(topic AS VARCHAR(4)) ORDER BY id) AS prev_id
FROM DOC_TOPIC
ORDER BY id;

SELECT id, topic,
       LAG(id, 1) OVER (PARTITION BY CAST(topic AS VARCHAR(5)) ORDER BY id) AS prev_id
FROM DOC_TOPIC
ORDER BY id;
```

| id | topic | TEXT | VARCHAR(4) | VARCHAR(5) |
|---:|---|---:|---:|---:|
| 1 | abcdA | NULL | NULL | NULL |
| 2 | abcdB | NULL | 1 | NULL |
| 3 | abcdA | 1 | 2 | 1 |
| 4 | abcdB | 2 | 3 | 2 |

表の最後の 3 列はそれぞれの `prev_id` です。`VARCHAR(4)` に変換すると 2 つの値がともに `abcd` になります。SQL が成功しても 2 行目が別のトピックの 1 行目を参照します。

TEXT キーを使えない旧バージョンではトピック別の一意な ID を使います。VARCHAR
に変換する場合は日本語などのマルチバイト文字を含め、全キーが指定した**バイト数**に収まることを確認してください。

```sql
DROP TABLE DOC_TOPIC;
```

<details>
<summary>旧バージョンの例（すべてのトピックが 80 バイト以内の場合）</summary>

```sql
CREATE LOG TABLE DOC_TOPIC (id INTEGER, topic TEXT);
INSERT INTO DOC_TOPIC VALUES (1, 'a');
INSERT INTO DOC_TOPIC VALUES (2, 'b');
INSERT INTO DOC_TOPIC VALUES (3, 'a');
INSERT INTO DOC_TOPIC VALUES (4, 'b');
SELECT id, LAG(id, 1) OVER (
    PARTITION BY CAST(topic AS VARCHAR(80)) ORDER BY id
) AS prev_id
FROM DOC_TOPIC ORDER BY id;
DROP TABLE DOC_TOPIC;
```

</details>

#### 装置とトピックの組み合わせで分ける {#partition-by-device-and-topic}

複合キーではすべてのキーが同じ行をまとめます。TEXT は最初のキーにも最後のキーにも使えます。次の例の 3 行目ではトピックの両端に空白があり、5 行目と 9 行目は空白 1 文字です。

```sql
CREATE LOG TABLE DOC_DEVICE (seq INTEGER, device_id INTEGER, topic TEXT);
INSERT INTO DOC_DEVICE VALUES (1, 1, 'temp');
INSERT INTO DOC_DEVICE VALUES (2, 2, 'temp');
INSERT INTO DOC_DEVICE VALUES (3, 1, ' temp ');
INSERT INTO DOC_DEVICE VALUES (4, 1, NULL);
INSERT INTO DOC_DEVICE VALUES (5, 1, ' ');
INSERT INTO DOC_DEVICE VALUES (6, 1, 'temp');
INSERT INTO DOC_DEVICE VALUES (7, 2, 'temp');
INSERT INTO DOC_DEVICE VALUES (8, 1, NULL);
INSERT INTO DOC_DEVICE VALUES (9, 1, ' ');

SELECT seq, device_id, topic,
       LAG(seq, 1) OVER (PARTITION BY device_id, topic ORDER BY seq) AS p
FROM DOC_DEVICE
ORDER BY seq;

SELECT seq, device_id, topic,
       LAG(seq, 1) OVER (PARTITION BY device_id, TRIM(topic) ORDER BY seq) AS p
FROM DOC_DEVICE
ORDER BY seq;
```

| seq | device_id | topic | 元の topic | TRIM(topic) |
|---:|---:|---|---:|---:|
| 1 | 1 | `'temp'` | NULL | NULL |
| 2 | 2 | `'temp'` | NULL | NULL |
| 3 | 1 | `' temp '` | NULL | 1 |
| 4 | 1 | NULL | NULL | NULL |
| 5 | 1 | `' '` | NULL | NULL |
| 6 | 1 | `'temp'` | 1 | 3 |
| 7 | 2 | `'temp'` | 2 | 2 |
| 8 | 1 | NULL | 4 | 4 |
| 9 | 1 | `' '` | 5 | 5 |

最後の 2 列は各クエリの `p` です。`PARTITION BY topic, device_id` とキーの順序を入れ替えても同じグループになります。`TRIM(topic)` を使うと 3 行目は 1 行目と同じグループになります。

装置 ID が同じなら NULL のトピック同士もまとまります。空白を除いた空文字列は NULL と区別されます。文字列内の NUL より後のバイトも比較します。

```sql
DROP TABLE DOC_DEVICE;
```

[04-composite.sql](/assets/dbms-9.0/time-series-sql/text-partition/04-composite.sql) ·
[08-errors.sql](/assets/dbms-9.0/time-series-sql/text-partition/08-errors.sql)

#### 対応していないキーを確認する {#check-unsupported-keys}

`08-errors.sql` は別に 1 文ずつ実行します。ウィンドウ内のソートキー一覧では、どの位置にも TEXT を使えません。BINARY と JSON はパーティションキーに使えません。次の 4 つの SELECT はそれぞれ `ERR-02353` を返します。

```sql
CREATE LOG TABLE DOC_BAD_KEY (id INTEGER, topic TEXT, b BINARY, j JSON);
INSERT INTO DOC_BAD_KEY VALUES (1, 'abcdA', NULL, NULL);

SELECT LAG(id, 1) OVER (ORDER BY topic)
FROM DOC_BAD_KEY;

SELECT LAG(id, 1) OVER (PARTITION BY topic ORDER BY id, topic)
FROM DOC_BAD_KEY;

SELECT LAG(id, 1) OVER (PARTITION BY b ORDER BY id)
FROM DOC_BAD_KEY;

SELECT LAG(id, 1) OVER (PARTITION BY topic, j ORDER BY id)
FROM DOC_BAD_KEY;

DROP TABLE DOC_BAD_KEY;
```

## 対応するウィンドウ関数 {#supported-window-functions}

<a id="topic-ranks-ref"></a>

| 関数 | 説明 |
|------|------|
| `LAG(value [, n])` | 同じグループ内で現在行より n 行前の値 |
| `LEAD(value [, n])` | 同じグループ内で現在行より n 行後の値 |

参照行がなければ NULL です。`offset` は時間間隔ではなく行数です。測定間隔が不規則なら、直前行が 1 秒前や 1 分前の測定値とは限りません。

<a id="topic-ranks-ref-2"></a>

### トピックごとの行番号と順位 {#topic-ranks}

`id` 順で前後の行と行番号を求めます。順位はトピックごとに `reading` 順で求めます。

```sql
CREATE LOG TABLE DOC_RANK (id INTEGER, topic TEXT, reading INTEGER);
INSERT INTO DOC_RANK VALUES (1, 'A', 10);
INSERT INTO DOC_RANK VALUES (2, 'B', 5);
INSERT INTO DOC_RANK VALUES (3, 'A', 10);
INSERT INTO DOC_RANK VALUES (4, 'B', 7);
INSERT INTO DOC_RANK VALUES (5, 'A', 20);

SELECT id, topic, reading,
       LAG(id, 1) OVER (PARTITION BY topic ORDER BY id) AS prev_id,
       LEAD(id, 1) OVER (PARTITION BY topic ORDER BY id) AS next_id,
       ROW_NUMBER() OVER (PARTITION BY topic ORDER BY id) AS rn,
       RANK() OVER (PARTITION BY topic ORDER BY reading) AS rnk,
       DENSE_RANK() OVER (PARTITION BY topic ORDER BY reading) AS dense_rnk
FROM DOC_RANK
ORDER BY id;
```

| id | topic | reading | prev_id | next_id | rn | rnk | dense_rnk |
|---:|---|---:|---:|---:|---:|---:|---:|
| 1 | A | 10 | NULL | 3 | 1 | 1 | 1 |
| 2 | B | 5 | NULL | 4 | 1 | 1 | 1 |
| 3 | A | 10 | 1 | 5 | 2 | 1 | 1 |
| 4 | B | 7 | 2 | NULL | 2 | 2 | 2 |
| 5 | A | 20 | 3 | NULL | 3 | 3 | 2 |

トピック A では 2 行が同率 1 位です。次の行は `RANK` では 3 位、`DENSE_RANK` では 2 位です。

```sql
DROP TABLE DOC_RANK;
```

[05-window-functions.sql](/assets/dbms-9.0/time-series-sql/text-partition/05-window-functions.sql)

<a id="rows-bnf-ref"></a>

### OVER と ROWS の全 BNF {#rows-bnf}

{{< dbms_since "v9.0.0" >}}

Standard Edition では、対応する集約関数呼び出しの後に OVER を記述できます。
εは省略を表します。expression と aggregate_call は通常の式と対応する集約呼び出しで、
COUNT(*) も含みます。

```bnf
<window_aggregate> ::= <aggregate_call> "OVER" "("
                       <partition_opt> <order_opt> <rows_opt> ")"
<partition_opt> ::= ε | "PARTITION" "BY" <expression_list>
<order_opt> ::= ε | "ORDER" "BY" <sort_list>
<expression_list> ::= <expression> | <expression_list> "," <expression>
<sort_list> ::= <sort_item> | <sort_list> "," <sort_item>
<sort_item> ::= <expression> <direction_opt> <null_order_opt>
<direction_opt> ::= ε | "ASC" | "DESC"
<null_order_opt> ::= ε | "NULLS" "FIRST" | "NULLS" "LAST"
<rows_opt> ::= ε | "ROWS" <frame_bound>
             | "ROWS" "BETWEEN" <frame_bound> "AND" <frame_bound>
<frame_bound> ::= "UNBOUNDED" "PRECEDING"
                | <row_count> "PRECEDING"
                | "CURRENT" "ROW"
                | <row_count> "FOLLOWING"
                | "UNBOUNDED" "FOLLOWING"
<row_count> ::= <nonnegative_integer_constant_expression> | <integer_bind>
```

上の構文は `ROWS` のものです。ソート値が等しい行を一緒に含めるには、[`RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`](#peers90)のように境界を指定します。ウィンドウ関数の `RANGE` では `2 PRECEDING` のように距離を数値で指定できません。別の入力から時間単位で行を探す[WINDOW JOIN](/ja/dbms/query/joins/window/)とも区別してください。

- 両端を含みます。幅は 0 以上の整数定数式または整数のバインド値で指定します。NULL、負数、整数以外の値、行に依存する幅はエラーです。フレームはパーティション境界で切れるため、他の装置の行を含みません。
- 開始に UNBOUNDED FOLLOWING、終了に UNBOUNDED PRECEDING は指定できません。逆順もエラーです。
- ROWS 2 PRECEDING は ROWS BETWEEN 2 PRECEDING AND CURRENT ROW と同じです。
- ROWS フレームのソートキーの組み合わせは、パーティション内で行を一意に識別する必要があります。最終 SELECT で並べ替えてもウィンドウ内の同順位は解消されません。同じ時刻の複数行を区別するには、ウィンドウ内に補助キーを指定します。
- ROWS 省略時は、ORDER BY があれば先頭から現在行まで、なければ全パーティションを集計します。
  ORDER BY なしでフレームを明示する場合は、全パーティションか CURRENT ROW 単独に限ります。
- 空のフレームでは COUNT が 0 です。SUM や AVG などは、それぞれの空入力規則に従います。
  SAMPLE 結果では FILL で作ったバケットもフレームの論理行です。
- SUM、AVG、MIN、MAX、COUNT と対応する選択集約で使用します。LAG、LEAD、SUBSAMPLE KEEP の引数とフレームは各関数の対応範囲を確認してください。

`ROWS` 集計で行順が決まらない場合は `ERR-02391` になります。フレーム省略時の累積集計も一意な順序が必要ですが、`NULLS FIRST` または `NULLS LAST`
を明示した場合は同順位の行をまとめます。`RANK`、`DENSE_RANK`、`RANGE` は同順位を許容します。
[同順位の解消方法](/ja/dbms/troubleshooting/tie-conflict/#row-order)

[TEXT トピック別の移動合計と平均](/ja/dbms/query/rows/#topic-rows)

### 集約ウィンドウ関数と ROWS フレーム {#aggregate-window-functions-and-the-rows-frame}

{{< dbms_since "v9.0.0" >}}

Standard Edition では SUM、AVG、MIN、MAX、COUNT などの集約に OVER と ROWS フレームを使用できます。`PARTITION BY` と `ORDER BY` はどちらも複数キーを取ります。並べ替えの方向は `ORDER BY` だけに指定します。ROWS フレームでは ORDER BY の組み合わせで各行を一意に区別し、同じ時刻には補助キーを追加します。

```sql
SUM(value) OVER (
    PARTITION BY name ORDER BY time, id
    ROWS BETWEEN 2 PRECEDING AND CURRENT ROW
)
```

この式は同じ name の現在行と直前の 2 行を合計します。フレームはパーティション境界で切れます。フレームの位置に応じて UNBOUNDED PRECEDING、CURRENT ROW、N PRECEDING または FOLLOWING、UNBOUNDED FOLLOWING を使います。N は 0 以上の整数です。全データと移動・累積集計の結果は[ROWS ウィンドウフレーム](/ja/dbms/query/rows/)を参照してください。時間範囲による集計は[WINDOW JOIN](/ja/dbms/query/joins/window/)で説明します。

行番号の `ROWNUM()` と連続区間番号の `SERIESNUM()` は、
[ウィンドウ／系列関数](/ja/dbms/sql/functions/series/)で説明します。

## 例 {#examples}

### LAG / LEAD で前後の値を比較する {#compare-previous-and-next-values-with-lag-and-lead}

#### SELECT の結果式でウィンドウ関数を使う {#window-expressions}

{{< dbms_since "v9.0.0" >}}

Machbase 9.0 Standard Edition では通常の SELECT リストの式で `LAG` と `LEAD`
の結果を直接使えます。現在の温度から直前の温度を引くと変化量が分かり、`ABS` を使うと変化の大きさが分かります。

未使用のテーブル名を選び、以下の SQL または実習ファイルのどちらかを一度だけ実行します。01 で作成したテーブルを 02～07 とエラー確認用の 09 で使い、10 で削除します。08 と 11
は独立した実習です。

[ウィンドウ式の実習ファイル](/assets/dbms/ja/9.0/time-series-sql/window-expression/samples.zip) ·
[01-setup.sql](/assets/dbms-9.0/time-series-sql/window-expression/01-setup.sql) ·
[02-delta.sql](/assets/dbms-9.0/time-series-sql/window-expression/02-delta.sql) ·
[期待結果](/assets/dbms-9.0/time-series-sql/window-expression/expected.json)

```sql
CREATE TAG TABLE DOC_LAG_SENSOR (
    name  VARCHAR(32) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);

INSERT INTO DOC_LAG_SENSOR VALUES ('TEMP-01', TO_DATE('2024-01-02', 'YYYY-MM-DD'), 100);
INSERT INTO DOC_LAG_SENSOR VALUES ('TEMP-01', TO_DATE('2024-01-03', 'YYYY-MM-DD'), 110);
INSERT INTO DOC_LAG_SENSOR VALUES ('TEMP-01', TO_DATE('2024-01-04', 'YYYY-MM-DD'), 120);
EXEC TABLE_FLUSH(DOC_LAG_SENSOR);
```

##### 前後の値から変化量を求める {#calculate-changes-using-the-previous-and-next-readings}

```sql
SELECT name, time, value,
       value - LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS delta,
       ABS(value - LAG(value, 1) OVER (PARTITION BY name ORDER BY time)) AS distance
FROM DOC_LAG_SENSOR
ORDER BY name, time;

SELECT name, time, value,
       LEAD(value, 1) OVER (PARTITION BY name ORDER BY time) - value AS next_delta
FROM DOC_LAG_SENSOR
ORDER BY name, time;
```

2 つの結果を時刻順に比較します。`delta` は現在値から直前値を引いた値、`next_delta` は次の値から現在値を引いた値です。

| name | time | value | delta | distance | next_delta |
|---|---|---:|---:|---:|---:|
| TEMP-01 | 2024-01-02 00:00:00 | 100 | NULL | NULL | 10 |
| TEMP-01 | 2024-01-03 00:00:00 | 110 | 10 | 10 | 10 |
| TEMP-01 | 2024-01-04 00:00:00 | 120 | 10 | 10 | NULL |

先頭行には直前の値がなく、最終行には次の値がありません。110 から 105 に下がると `delta` は −5、`distance` は 5 です。同時刻の測定が複数ある場合はウィンドウ内の
`ORDER BY` に ID などの[一意なキー](/ja/dbms/troubleshooting/tie-conflict/#row-order)を追加します。

##### スカラー関数と型変換 {#window-scalar}

```sql
SELECT name, time, value,
       ABS(LAG(value, 1) OVER (PARTITION BY name ORDER BY time)) AS prev_abs,
       ROUND(-LAG(value, 1) OVER (PARTITION BY name ORDER BY time) * 1.5, 1) AS scaled,
       CAST(LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS DOUBLE) AS prev_cast
FROM DOC_LAG_SENSOR
ORDER BY name, time;
```

2 行目の直前値は 100 です。絶対値は 100 で、符号を反転して 1.5 倍し、小数第 1 位まで丸めると−150 になります。`CAST` でウィンドウ結果の型を変換することもできます。

##### 比率と変化率 {#window-ratio}

```sql
SELECT name, time, value,
       value / LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS ratio,
       ROUND((value - LAG(value, 1) OVER (PARTITION BY name ORDER BY time))
             / LAG(value, 1) OVER (PARTITION BY name ORDER BY time) * 100, 2) AS change_pct
FROM DOC_LAG_SENSOR
ORDER BY name, time;
```

| value | ratio | change_pct |
|---:|---:|---:|
| 100 | NULL | NULL |
| 110 | 1.1 | 10 |
| 120 | ≈ 1.090909 | 9.09 |

比率は現在値を直前の値で割ります。変化率は差を直前の値で割って 100 を掛けます。直前の値が 0 なら `ERR-02061` になることがあります。次の例は直前の値が 0 または NULL
の場合に変化率を NULL にします。

```sql
SELECT name, time, value,
       CASE WHEN prev_value IS NULL OR prev_value = 0 THEN NULL
            ELSE ROUND((value - prev_value) / prev_value * 100, 2)
       END AS change_pct
FROM (
    SELECT name, time, value,
           LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS prev_value
    FROM DOC_LAG_SENSOR
) q
ORDER BY name, time;
```

##### 1 つの式で複数のウィンドウ結果を使う {#window-combine}

```sql
SELECT name, time, value,
       LAG(value, 1) OVER (PARTITION BY name ORDER BY time)
       + LEAD(value, 1) OVER (PARTITION BY name ORDER BY time) AS neighbor_sum
FROM DOC_LAG_SENSOR
ORDER BY name, time;
```

前の値と次の値の両方がある 2 行目だけ、結果は `100 + 120 = 220` になります。他の行では一方の値が NULL のため合計も NULL です。

[03-scalar.sql](/assets/dbms-9.0/time-series-sql/window-expression/03-scalar.sql) ·
[04-ratio.sql](/assets/dbms-9.0/time-series-sql/window-expression/04-ratio.sql) ·
[05-multiple.sql](/assets/dbms-9.0/time-series-sql/window-expression/05-multiple.sql)

#### ウィンドウ関数を使用できる位置 {#window-expression-scope}

単独で使用できる `LAG`、`LEAD`、`ROW_NUMBER`、`RANK`、`DENSE_RANK`、`NTILE`、`FIRST_VALUE`、`LAST_VALUE`
と集約ウィンドウの結果を四則演算、単項符号、`CAST`、スカラー関数で使えます。各関数の引数やフレームの規則は引き続き適用されます。

```sql
SELECT name, time, value,
       ROW_NUMBER() OVER (PARTITION BY name ORDER BY time) - 1 AS row_index,
       value - FIRST_VALUE(value) OVER (PARTITION BY name ORDER BY time) AS since_first
FROM DOC_LAG_SENSOR
ORDER BY name, time;
```

`row_index` は 0、1、2、先頭値との差 `since_first` は 0、10、20
です。[移動平均との差](/ja/dbms/query/rows/#window-deviation)も計算できます。

| 使用箇所 | ウィンドウ関数の結果の使い方 |
|---|---|
| `SELECT` | 独立したウィンドウ結果を組み合わせられます。|
| `WHERE`, `JOIN ON`, `GROUP BY`, `HAVING` | 直接呼び出せません。先にサブクエリで計算します。|
| 最終 `ORDER BY` | 別名または出力順番号を使います。直接呼び出すと `ERR-02351` です。|
| ウィンドウの引数、分割キー、整列キー | 別のウィンドウを入れ子にできません。|
| 通常の集約関数の引数 | `SUM(LAG(...) OVER (...))` は `ERR-02239` です。外側の SELECT で集計します。|

[09-errors.sql](/assets/dbms-9.0/time-series-sql/window-expression/09-errors.sql)

#### 計算対象と表示対象の行 {#window-output}

[06-filter.sql](/assets/dbms-9.0/time-series-sql/window-expression/06-filter.sql)

1 月 3 日からの結果を表示する場合、同じクエリの `WHERE` で 2 日を除くと 3 日の変化量は NULL になります。2 日も含めて計算し、外側で期間を制限すると変化量は 10 になります。

```sql
SELECT name, time, value,
       value - LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS delta
FROM DOC_LAG_SENSOR
WHERE time >= TO_DATE('2024-01-03', 'YYYY-MM-DD')
ORDER BY name, time;

SELECT name, time, value, delta
FROM (
    SELECT name, time, value,
           value - LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS delta
    FROM DOC_LAG_SENSOR
) q
WHERE time >= TO_DATE('2024-01-03', 'YYYY-MM-DD')
ORDER BY name, time;
```

変化量の大きい順に表示するには、最初の変化量の例で末尾を `ORDER BY delta DESC NULLS LAST, name, time` にします。直前の値を時系列で選ぶため、ウィンドウ内の
`ORDER BY time` は維持します。[集計範囲と表示範囲](/ja/dbms/query/rows/#filter-scope)

#### 旧バージョンで同じ結果を得る {#window-compatible}

ウィンドウ関数の結果を式に直接使えない旧バージョンでは `ERR-02351` が発生する場合があります。その場合に `LAG` と `LEAD` の結果を算術演算に使うには、先にサブクエリでウィンドウ関数の結果を求め、外側の `SELECT` で計算します。次のクエリで上と同じ `delta` と `distance` が得られます。

[07-compatible.sql](/assets/dbms-9.0/time-series-sql/window-expression/07-compatible.sql)

```sql
SELECT name, time, value,
       value - prev_value AS delta, ABS(value - prev_value) AS distance
FROM (
    SELECT name, time, value,
           LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS prev_value
    FROM DOC_LAG_SENSOR
) q
ORDER BY name, time;
```

前後の値を両方表示するには次のように求めます。

サブクエリの `PARTITION BY name` でセンサーごとに行を分け、`ORDER BY time` で測定順を決めます。外側のクエリでは現在の値から `prev_value` を引きます。

```sql
SELECT name, time, value, prev_value, next_value,
       value - prev_value AS delta
FROM (
    SELECT name, time, value,
           LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS prev_value,
           LEAD(value, 1) OVER (PARTITION BY name ORDER BY time) AS next_value
    FROM DOC_LAG_SENSOR
    WHERE name = 'TEMP-01'
      AND time >= TO_DATE('2024-01-01', 'YYYY-MM-DD')
) q
ORDER BY name, time;
```

| name | time | value | prev_value | next_value | delta |
|---|---|---:|---:|---:|---:|
| TEMP-01 | 2024-01-02 00:00:00 | 100 | NULL | 110 | NULL |
| TEMP-01 | 2024-01-03 00:00:00 | 110 | 100 | 120 | 10 |
| TEMP-01 | 2024-01-04 00:00:00 | 120 | 110 | NULL | 10 |

最初の行には前の値がないため `prev_value` と `delta` がどちらも NULL です。2 行目の変化量は `110 - 100 = 10` です。最後の行は次の値がないため `next_value` が NULL です。

内側の `WHERE` で除外した行は比較対象に含まれません。表示する先頭行の差も求める場合は、直前の測定値を含むように内側の時間範囲を広げ、外側のクエリで表示期間を絞ります。

実習後にサンプルテーブルを削除します。

[10-cleanup.sql](/assets/dbms-9.0/time-series-sql/window-expression/10-cleanup.sql)

```sql
DROP TABLE DOC_LAG_SENSOR;
```

<a id="mqtt-lag-ref"></a>
<a id="mqtt-lag-ref-2"></a>
<a id="mqtt-lag-ref-3"></a>

### MQTT トピック別の変化量を求める {#mqtt-lag}

2 つの生産ラインの温度測定値が交互に届きます。`topic` でラインを区別し、`seq` 順で直前の温度を調べます。

```sql
CREATE LOG TABLE DOC_MQTT (seq INTEGER, topic TEXT, reading DOUBLE);
INSERT INTO DOC_MQTT VALUES (1, 'factory/line01/motor/temperature', 25);
INSERT INTO DOC_MQTT VALUES (2, 'factory/line02/motor/temperature', 80);
INSERT INTO DOC_MQTT VALUES (3, 'factory/line01/motor/temperature', 27);
INSERT INTO DOC_MQTT VALUES (4, 'factory/line02/motor/temperature', 85);

SELECT seq, topic, reading,
       LAG(reading, 1) OVER (PARTITION BY topic ORDER BY seq) AS prev_value
FROM DOC_MQTT
ORDER BY seq;
```

[08-mqtt.sql](/assets/dbms-9.0/time-series-sql/window-expression/08-mqtt.sql)

```sql
SELECT seq, topic, reading,
       reading - LAG(reading, 1) OVER (PARTITION BY topic ORDER BY seq) AS diff
FROM DOC_MQTT
ORDER BY seq;
```

直接計算した `diff` は順に NULL、NULL、2、5 です。次のサブクエリの例では直前の値も表示します。

```sql
SELECT seq, topic, reading, prev_value, reading - prev_value AS diff
FROM (
    SELECT seq, topic, reading,
           LAG(reading, 1) OVER (PARTITION BY topic ORDER BY seq) AS prev_value
    FROM DOC_MQTT
) Q
ORDER BY seq;
```

| seq | topic | reading | prev_value | diff |
|---:|---|---:|---:|---:|
| 1 | factory/line01/motor/temperature | 25 | NULL | NULL |
| 2 | factory/line02/motor/temperature | 80 | NULL | NULL |
| 3 | factory/line01/motor/temperature | 27 | 25 | 2 |
| 4 | factory/line02/motor/temperature | 85 | 80 | 5 |

```sql
DROP TABLE DOC_MQTT;
```

[03-mqtt.sql](/assets/dbms-9.0/time-series-sql/text-partition/03-mqtt.sql)

### 集計結果を直前の値と比較する {#compare-previous-aggregate-values}

タグ別の時間区間を集計した後、集計値同士の変化を比較できます。次は時間単位の
ROLLUP を照会できる `sensor_tag` を前提にしています。

```sql
SELECT name, bucket, avg_val,
       LAG(avg_val, 1) OVER (PARTITION BY name ORDER BY bucket) AS prev_avg
  FROM (
      SELECT name,
             rollup('hour', 1, time) AS bucket,
             AVG(value)              AS avg_val
        FROM sensor_tag
       WHERE time BETWEEN TO_DATE('2024-01-01', 'YYYY-MM-DD')
                      AND TO_DATE('2024-07-01', 'YYYY-MM-DD')
       GROUP BY name, bucket
  ) t
 ORDER BY name, bucket;
```

区間ごとの平均と直前区間の平均を比較するクエリです。移動平均や累積合計の計算ではありません。データがない区間は自動補完しません。

<a id="total-counts-running-sums-and-memory-use-ref"></a>

## 総件数、累積和、メモリ使用量 {#total-counts-running-sums-and-memory-use}

### 全体件数と累積和 {#window-aggregate}

{{< dbms_since "v9.0.0" >}}

全体の行数を求めるには `COUNT(*) OVER ()`、センサーごとの行数を求めるには
`COUNT(*) OVER (PARTITION BY sensor)` を使います。フレームを省略したままウィンドウ内に `ORDER BY` を追加すると、現在行までの累積件数に変わります。出力だけを並べ替える場合は SELECT 文の末尾に `ORDER BY` を指定します。

| 目的 | ウィンドウ関数 |
|---|---|
| センサー別合計 | `SUM(v) OVER (PARTITION BY sensor)` |
| センサー別累積和 | `SUM(v) OVER (PARTITION BY sensor ORDER BY tick, id)` |
| 現在行と直前行の合計 | `SUM(v) OVER (PARTITION BY sensor ORDER BY tick, id ROWS 1 PRECEDING)` |

Machbase 9.0 Standard Edition では集約関数とフレームの組み合わせにより計算方法が変わります。

| 集計とフレーム | 計算方法 |
|---|---|
| パーティション全体の `COUNT(*)`、`COUNT(expr)` | パーティションごとに一度だけ数えます。`COUNT(expr)` は NULL を除きます。|
| `UNBOUNDED PRECEDING` から `CURRENT ROW` までの数値の `SUM` | 新たにフレームに入った値だけを加算します。既定の累積フレームにも適用されます。|
| 移動フレームとその他の通常の集約 | 出力行ごとにフレームを読み直します。`ROWS 99 PRECEDING` では現在行を含めて最大 100 行を読みます。|

`COUNT(DISTINCT expr)` や `WITH PROVENANCE` ではフレームを再走査する場合があります。JSON 値の SUM には上記の数値型の累積計算は適用されません。

### センサー別の測定件数と累積和を比べる {#sensor-counts}

[ウィンドウ集計の実習ファイル](/assets/dbms/ja/9.0/time-series-sql/window-aggregate/samples.zip) ·
[01-setup.sql](/assets/dbms-9.0/time-series-sql/window-aggregate/01-setup.sql) ·
[04-rows-range.sql](/assets/dbms-9.0/time-series-sql/window-aggregate/04-rows-range.sql) ·
[07-cleanup.sql](/assets/dbms-9.0/time-series-sql/window-aggregate/07-cleanup.sql)

次の例では全 6 行を `TEXT` 型のキー である `sensor` で分割します。センサーごとに行数と NULL 以外の測定値の数を求め、行ごとの累積和と測定時刻ごとの累積和を比較します。

未使用のテーブル名を選び、以下の SQL を順に実行するか、実習の 01、04、07 を実行します。削除前に 02 と 03 で件数と累積和を個別に確認できます。

```sql
CREATE LOG TABLE DOC_WIN4718 (id INTEGER, sensor TEXT, tick INTEGER, v INTEGER);
INSERT INTO DOC_WIN4718 VALUES (1, 'A', 1, 5);
INSERT INTO DOC_WIN4718 VALUES (2, 'A', 2, 7);
INSERT INTO DOC_WIN4718 VALUES (3, 'A', 2, 3);
INSERT INTO DOC_WIN4718 VALUES (4, 'A', 3, NULL);
INSERT INTO DOC_WIN4718 VALUES (5, 'B', 1, NULL);
INSERT INTO DOC_WIN4718 VALUES (6, 'B', 2, 9);

SELECT id,
       COUNT(*) OVER () AS total_rows,
       COUNT(*) OVER (PARTITION BY sensor) AS n_rows,
       COUNT(v) OVER (PARTITION BY sensor) AS n_values,
       SUM(v) OVER (PARTITION BY sensor ORDER BY tick, id
                    ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS by_row,
       SUM(v) OVER (PARTITION BY sensor ORDER BY tick
                    RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS by_tick
FROM DOC_WIN4718
ORDER BY id;
```

| id | total_rows | n_rows | n_values | by_row | by_tick |
|---:|---:|---:|---:|---:|---:|
| 1 | 6 | 4 | 3 | 5 | 5 |
| 2 | 6 | 4 | 3 | 12 | 15 |
| 3 | 6 | 4 | 3 | 15 | 15 |
| 4 | 6 | 4 | 3 | 15 | 15 |
| 5 | 6 | 2 | 1 | NULL | NULL |
| 6 | 6 | 2 | 1 | 9 | 9 |

センサー A の行 2 と行 3 は `tick` が同じです。`ROWS` では `id` で順序を決めるため、行 2 の累積和は 12 です。`RANGE` では同じ時刻の測定値を両方とも含めるため、どちらの行でも累積和は 15 です。センサー B では集計をやり直し、最初の NULL 以外の値が現れるまで累積和は NULL になります。

A の 4 行のうち 1 行は測定値が NULL です。`n_rows` は 4、`n_values` は 3 です。4 番の行では新しく加算する値がなく、累積和は 15 のままです。

```sql
DROP TABLE DOC_WIN4718;
```

[集計範囲と表示範囲](/ja/dbms/query/rows/#filter-scope) ·
[ウィンドウ関数の処理時間を確認する](/ja/dbms/operations/tuning/performance-query-tuning/#window-timing)

### ソートとメモリ使用量 {#sorting-and-memory-use}

長い TEXT キーは同じ値が繰り返されても行ごとに保持します。パーティションが少なくても、行数やキー長が増えると `MAX_QPX_MEM` を超えることがあります。
[メモリ使用量を抑える](/ja/dbms/operations/tuning/performance-query-tuning/#text-window-memory)

ウィンドウ計算にはグループ分割、ソート、前後の値を保持する処理が必要です。時間範囲とタグ条件で対象行を減らし、長期傾向の比較は集計結果に適用すると処理行数を減らせます。

`LAG`/`LEAD` は SELECT の結果式で使います。`WHERE`、`HAVING`、`GROUP BY`、`ORDER BY`、
JOIN の `ON` に直接呼び出さないでください。計算値で絞り込む場合は、インラインビューの結果列を外側 SELECT で参照します。

## 関連ドキュメント {#related-documentation}

- [ウィンドウ／系列関数](/ja/dbms/sql/functions/series/) — `ROWNUM()` と `SERIESNUM()`
- [PIVOT](/ja/dbms/sql/syntax/pivot-syntax/) — 行を列に変換
- [SERIES BY](/ja/dbms/sql/syntax/series-syntax/) — 連続区間の抽出

## NULL を末尾に置く {#place-nulls-last}

{{< dbms_since "v9.0.0" >}}

優先度がない行は 2 番になります。OVER 内の並べ替えは順位を決めます。表示順を保証するには外側にも ORDER BY を指定します。

```sql
SELECT id, ROW_NUMBER() OVER (ORDER BY priority NULLS LAST, id) AS rn
FROM (SELECT 1 AS id, 10 AS priority UNION ALL SELECT 2, CAST(NULL AS INTEGER)) s;
```

## NULL の同順位とフレーム {#peers90}

{{< dbms_since "v9.0.0" >}} Standard Edition

[並べ替えの例](/ja/dbms/sql/syntax/select-syntax/#order90)を使用します。ウィンドウは 3、5、2、1、4 の順で計算し、結果は id 順に表示します。

```sql
SELECT id, ROW_NUMBER() OVER (ORDER BY v NULLS LAST, id) AS rn
FROM MB90_Q45S ORDER BY id;
SELECT id, RANK() OVER (ORDER BY v NULLS LAST) AS r,
       DENSE_RANK() OVER (ORDER BY v NULLS LAST) AS d
FROM MB90_Q45S ORDER BY id;
```

id 1 と 4 の値はどちらも NULL です。ROW_NUMBER は補助キーに従って 4 と 5 に分けます。v だけを使う RANK と DENSE_RANK はどちらの行にも 4 を付けます。

```sql
SELECT id, LAG(id) OVER (ORDER BY v NULLS LAST, id) AS p,
       LEAD(id) OVER (ORDER BY v NULLS LAST, id) AS n
FROM MB90_Q45S ORDER BY id;
SELECT id, FIRST_VALUE(id) OVER (ORDER BY v NULLS LAST, id) AS f,
       LAST_VALUE(id) OVER (ORDER BY v NULLS LAST, id) AS l
FROM MB90_Q45S ORDER BY id;
```

LAG と LEAD の既定の移動幅は 1 行です。ID 3 には前の行、ID 4 には次の行がありません。FIRST_VALUE は 3、LAST_VALUE は現在のフレームの末尾となる各行の ID です。

```sql
SELECT id, SUM(id) OVER (
    ORDER BY v NULLS LAST
    RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
) AS total FROM MB90_Q45S ORDER BY id;
SELECT id, SUM(id) OVER (
    ORDER BY v NULLS LAST, id
    ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
) AS total FROM MB90_Q45S ORDER BY id;
```

| id | RANGE | ROWS |
|---|---|---|
| 1 | 15 | 11 |
| 2 | 10 | 10 |
| 3 | 3 | 3 |
| 4 | 15 | 15 |
| 5 | 8 | 8 |

RANGE は同じキーの行をまとめて含めます。ROWS は id 1 の時点で id 4 をまだ加算していません。
