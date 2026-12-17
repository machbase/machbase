---
type: docs
title: 'ウィンドウ関数 / OVER'
weight: 80
toc: true
aliases:
  - /dbms-9.0/reference/sql/syntax/window-function-over-syntax/
---

{{< dbms_since >}}

Machbaseの`LAG()`と`LEAD()`は、照会結果の各行から前後の行の値を参照します。
例えばセンサーごとの測定値を時刻順に並べ、直前値との差を計算できます。
GROUP BY集約のように、複数の行を1行にまとめることはありません。

## 構文

```sql
LAG(value_expression, offset) OVER (
    [PARTITION BY partition_expression]
    [ORDER BY order_expression]
)

LEAD(value_expression, offset) OVER (
    [PARTITION BY partition_expression]
    [ORDER BY order_expression]
)
```

| 要素 | 説明 |
|---|---|
| `value_expression` | 前後の行から取得する値 |
| `offset` | 現在行からの行数。1以上の整数 |
| PARTITION BY | 比較する行をグループに分ける式リスト。省略すると全体が1グループ |
| ORDER BY | グループ内の比較順序を定める式リスト |

OVERは必須ですが、括弧内のPARTITION BYとORDER BYは省略できます。時刻順で比較する
場合は`ORDER BY time`のように基準を明示します。同じソート値の行同士は、この式だけでは
順序を区別できません。出力順も必要ならSELECTの末尾にもORDER BYを指定します。

<a id="他のdbmsのウィンドウ構文との違い"></a>

### TEXT でパーティションを分ける {#text-partition}

{{< dbms_since "v9.0.0" >}}

Machbase 9.0 Standard Edition では `PARTITION BY` に TEXT 列や TEXT
を返す式を直接指定できます。長さと全バイトを比較するので、末尾の1文字だけが異なるトピックも区別します。Cluster Edition は `OVER` に対応していません。

[実習ファイル一式](/assets/dbms-9.0/time-series-sql/text-partition/samples.zip) ·
[01-basic.sql](/assets/dbms-9.0/time-series-sql/text-partition/01-basic.sql) ·
[02-cast-comparison.sql](/assets/dbms-9.0/time-series-sql/text-partition/02-cast-comparison.sql)

#### 同じトピックの直前の行を探す

2つのトピックの行を交互に記録します。未使用のテーブル名を使い、比較が終わるまでテーブルを残してください。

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

`abcdA` は ID 1 と 3、`abcdB` は 2 と 4 です。各トピックの先頭行は直前の行がないため NULL になります。3行目は同じトピックの1行目を参照します。

#### パーティションと並び順を区別する

| 指定箇所 | TEXT | 用途 |
|---|---|---|
| `PARTITION BY topic` | 可 | トピック別に行をまとめます。 |
| `OVER (ORDER BY topic)` | 不可 | ウィンドウ内の TEXT ソートは `ERR-02353` になります。 |
| `ORDER BY topic, id` | 可 | SELECT の最後で表示順を決めます。 |

```sql
SELECT id, topic,
       LAG(id, 1) OVER (PARTITION BY topic ORDER BY id) AS prev_id
FROM DOC_TOPIC
ORDER BY topic, id;
```

内側の `ORDER BY id` が直前の行を決めます。表示順が 1、3、2、4 に変わっても、各 ID の `prev_id` は変わりません。

#### VARCHAR 変換と旧バージョンでの使い方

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

右の3列は各条件の `prev_id` です。`VARCHAR(4)` にすると両方が `abcd` になります。SQL は成功しますが、2行目が別トピックの1行目を参照します。

TEXT キーを使えない旧バージョンではトピック別の一意な ID を使います。VARCHAR
に変換する場合は日本語などのマルチバイト文字を含め、全キーが指定した**バイト数**に収まることを確認してください。

```sql
DROP TABLE DOC_TOPIC;
```

<details>
<summary>旧バージョンの例 · 全トピックが80バイト以内の場合</summary>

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

#### 装置とトピックの組み合わせで分ける

複合キーは全項目が一致する行をまとめます。TEXT は先頭にも末尾にも指定できます。3行目のトピックには前後に空白があり、5行目と9行目は空白1文字です。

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

右の2列は各クエリの `p` です。`PARTITION BY topic, device_id` と順序を変えてもグループは同じです。`TRIM(topic)` では3行目と1行目が同じグループになります。

装置 ID が同じなら NULL のトピック同士もまとまります。空白を除いた空文字列は NULL と区別されます。文字列内の NUL より後のバイトも比較します。

```sql
DROP TABLE DOC_DEVICE;
```

[04-composite.sql](/assets/dbms-9.0/time-series-sql/text-partition/04-composite.sql) ·
[08-errors.sql](/assets/dbms-9.0/time-series-sql/text-partition/08-errors.sql)

#### 対応していないキーを確認する

`08-errors.sql` は別に1文ずつ実行します。ウィンドウ内のソートキーではどの位置にも TEXT を使えません。BINARY と JSON はパーティションキーに使えません。4つの
SELECT はそれぞれ `ERR-02353` を返します。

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

## 対応するウィンドウ関数

<a id="이동-참조-함수"></a>

| 関数 | 説明 |
|---|---|
| `LAG(value,n)` | 同じグループで現在行のn行前の値 |
| `LEAD(value,n)` | 同じグループで現在行のn行後の値 |

参照行がなければNULLです。offsetは時間間隔ではなく行数です。測定間隔が不規則なら、
直前行が1秒前や1分前の測定値とは限りません。

<a id="순위-함수"></a>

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

A では2行が同率1位です。次の行は `RANK` では3位、`DENSE_RANK` では2位です。

```sql
DROP TABLE DOC_RANK;
```

[05-window-functions.sql](/assets/dbms-9.0/time-series-sql/text-partition/05-window-functions.sql)

<a id="집계-윈도우-함수"></a>

### OVERとROWSの全BNF {#rows-bnf}

{{< dbms_since "v9.0.0" >}}

Standard Editionでは、対応する集約関数呼び出しの後にOVERを記述できます。
εは省略を表します。expressionとaggregate_callは通常の式と対応する集約呼び出しで、
COUNT(*)も含みます。

```bnf
<window_aggregate> ::= <aggregate_call> "OVER" "("
                       <partition_opt> <order_opt> <rows_opt> ")"
<partition_opt> ::= ε | "PARTITION" "BY" <expression_list>
<order_opt> ::= ε | "ORDER" "BY" <sort_list>
<expression_list> ::= <expression> | <expression_list> "," <expression>
<sort_list> ::= <sort_item> | <sort_list> "," <sort_item>
<sort_item> ::= <expression> <direction_opt>
<direction_opt> ::= ε | "ASC" | "DESC"
<rows_opt> ::= ε | "ROWS" <frame_bound>
             | "ROWS" "BETWEEN" <frame_bound> "AND" <frame_bound>
<frame_bound> ::= "UNBOUNDED" "PRECEDING"
                | <row_count> "PRECEDING"
                | "CURRENT" "ROW"
                | <row_count> "FOLLOWING"
                | "UNBOUNDED" "FOLLOWING"
<row_count> ::= <nonnegative_integer_constant_expression> | <integer_bind>
```

- 両端を含みます。幅は0以上の整数文定数または整数bindです。NULL、負数、非整数、
  行に依存する幅はエラーです。パーティション境界で切り、他の装置の行は含めません。
- 開始にUNBOUNDED FOLLOWING、終了にUNBOUNDED PRECEDINGは指定できません。逆順もエラーです。
- ROWS 2 PRECEDINGはROWS BETWEEN 2 PRECEDING AND CURRENT ROWと同じです。
- ROWS フレームのソートキーの組み合わせは、パーティション内で一意にします。外側SELECTの
  ソートを追加しても内部の同順位は解消できず、E_TIE_CONFLICTになります。
- ROWS省略時は、ORDER BYがあれば先頭から現在行まで、なければ全パーティションを集計します。
  ORDER BYなしでフレームを明示する場合は、全パーティションかCURRENT ROW単独に限ります。
- 空のフレームではCOUNTが0です。SUMやAVGなどは、それぞれの空入力規則に従います。
  SAMPLE結果ではFILLで作ったバケットもフレームの論理行です。
- SUM、AVG、MIN、MAX、COUNTと対応する選択集約に使えます。LAG、LEAD、
  SUBSAMPLE KEEPには、各関数の引数とフレームの制約を適用します。

`ROWS` 集計で行順が決まらない場合は `ERR-02391` になります。フレーム省略時の累積集計も一意な順序が必要ですが、`NULLS FIRST` または `NULLS LAST`
を明示した場合は同順位の行をまとめます。`RANK`、`DENSE_RANK`、`RANGE` は同順位を許容します。
[同順位の解消方法](../../../../troubleshooting/tie-conflict/#row-order)

[TEXT トピック別の移動合計と平均](../../../../time-series-sql/rows/#topic-rows)

### 集約ウィンドウ関数とROWSフレーム

{{< dbms_since "v9.0.0" >}}

Standard Editionでは、SUM、AVG、MIN、MAX、COUNTなどにOVERとROWSフレームを使えます。
PARTITION BYとORDER BYには複数のキーとソート方向を指定できます。
ROWS フレーム内のソートキーは行を一意に区別する必要があり、同時刻の行には補助キーを加えます。

```sql
SUM(value) OVER (
    PARTITION BY name ORDER BY time, id
    ROWS BETWEEN 2 PRECEDING AND CURRENT ROW
)
```

同じnameの現在行と前2行を加算します。フレームはパーティション境界で切られます。
UNBOUNDED PRECEDING、CURRENT ROW、N PRECEDING/FOLLOWING、UNBOUNDED FOLLOWINGを、
フレーム位置に応じて指定します。Nは0以上の整数です。
全データと移動・累積集計の結果は[14.6 ROWS](../../../../time-series-sql/rows/)を、
時間範囲の集約は[WINDOW JOIN](../../../../time-series-sql/joins/window/)を参照してください。

行番号の`ROWNUM()`と連続区間番号の`SERIESNUM()`は、
[ウィンドウ／系列関数](../../functions/series/)で説明します。

## 例

<a id="lag--lead-前後の値の比較"></a>

### LAG / LEADで前後の値を比較する

#### SELECT の結果式でウィンドウ関数を使う {#window-expressions}

{{< dbms_since "v9.0.0" >}}

Machbase 9.0 Standard Edition では通常の SELECT リストの式で `LAG` と `LEAD`
の結果を直接使えます。現在の温度から直前の温度を引くと変化量が分かり、`ABS` を使うと変化の大きさが分かります。

未使用のテーブル名を選び、以下の SQL または実習ファイルのどちらかを一度だけ実行します。01 で作成したテーブルを 02〜07 とエラー確認用の 09 で使い、10 で削除します。08 と 11
は独立した実習です。

[ウィンドウ式の実習ファイル](/assets/dbms-9.0/time-series-sql/window-expression/samples.zip) ·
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

##### 前後の値から変化量を求める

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

2つの結果を時刻順で比べます。`delta` は現在値から直前の値を、`next_delta` は次の値から現在値を引いた結果です。

| name | time | value | delta | distance | next_delta |
|---|---|---:|---:|---:|---:|
| TEMP-01 | 2024-01-02 00:00:00 | 100 | NULL | NULL | 10 |
| TEMP-01 | 2024-01-03 00:00:00 | 110 | 10 | 10 | 10 |
| TEMP-01 | 2024-01-04 00:00:00 | 120 | 10 | 10 | NULL |

先頭行には直前の値がなく、最終行には次の値がありません。110 から 105 に下がると `delta` は −5、`distance` は 5 です。同時刻の測定が複数ある場合はウィンドウ内の
`ORDER BY` に ID などの[一意なキー](../../../../troubleshooting/tie-conflict/#row-order)を追加します。

##### スカラー関数と型変換 {#window-scalar}

```sql
SELECT name, time, value,
       ABS(LAG(value, 1) OVER (PARTITION BY name ORDER BY time)) AS prev_abs,
       ROUND(-LAG(value, 1) OVER (PARTITION BY name ORDER BY time) * 1.5, 1) AS scaled,
       CAST(LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS DOUBLE) AS prev_cast
FROM DOC_LAG_SENSOR
ORDER BY name, time;
```

2行目の直前の値は 100 で、絶対値は 100 です。符号を反転して 1.5 倍し、小数第1位まで丸めると −150 です。`CAST` で結果の型も変換できます。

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

##### 複数のウィンドウ結果を1つの式で使う {#window-combine}

```sql
SELECT name, time, value,
       LAG(value, 1) OVER (PARTITION BY name ORDER BY time)
       + LEAD(value, 1) OVER (PARTITION BY name ORDER BY time) AS neighbor_sum
FROM DOC_LAG_SENSOR
ORDER BY name, time;
```

前後の値がそろう2行目だけが `100 + 120 = 220` です。ほかの行では片方が NULL のため合計も NULL です。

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
です。[移動平均との差](../../../../time-series-sql/rows/#window-deviation)も計算できます。

| 使用箇所 | 使い方 |
|---|---|
| `SELECT` | 独立したウィンドウ結果を組み合わせられます。 |
| `WHERE`、`JOIN ON`、`GROUP BY`、`HAVING` | 直接呼び出せません。先にサブクエリーで計算します。 |
| 最終 `ORDER BY` | 別名または出力順番号を使います。直接呼び出すと `ERR-02351` です。 |
| ウィンドウの引数、分割キー、整列キー | 別のウィンドウを入れ子にできません。 |
| 通常の集約関数の引数 | `SUM(LAG(...) OVER (...))` は `ERR-02239` です。外側の SELECT で集計します。 |

[09-errors.sql](/assets/dbms-9.0/time-series-sql/window-expression/09-errors.sql)

#### 計算対象と表示対象の行 {#window-output}

[06-filter.sql](/assets/dbms-9.0/time-series-sql/window-expression/06-filter.sql)

同じクエリの `WHERE` で1月2日を除くと3日の変化量は NULL です。2日を含めて計算し、外側で絞り込むと変化量は 10 になります。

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
`ORDER BY time` は維持します。[集計範囲と表示範囲](../../../../time-series-sql/rows/#filter-scope)

#### 旧バージョンで同じ結果を得る {#window-compatible}

旧バージョンでは直接式が `ERR-02351` になる場合があります。サブクエリーで直前の値を求め、外側の SELECT で計算すると同じ `delta` と `distance` が得られます。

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

サブクエリの `PARTITION BY name` でセンサーごとに行を分け、`ORDER BY time` で測定順を決めます。
外側のクエリでは現在の値から `prev_value` を引きます。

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

先頭行には直前の測定値がないため、`prev_value` と `delta` はともに NULL です。2行目の差は `110 - 100 = 10` です。
最終行には次の測定値がないため、`next_value` は NULL です。

内側の `WHERE` で除外した行は比較対象に含まれません。表示する先頭行の差も求める場合は、
直前の測定値を含むように内側の時間範囲を広げ、外側のクエリで表示期間を絞ります。

実習後にサンプルテーブルを削除します。

[10-cleanup.sql](/assets/dbms-9.0/time-series-sql/window-expression/10-cleanup.sql)

```sql
DROP TABLE DOC_LAG_SENSOR;
```

<a id="순위-함수-1"></a>
<a id="이동-평균"></a>
<a id="누적-합계"></a>

<a id="集計結果の前の値との比較"></a>

### MQTT トピック別の変化量を求める {#mqtt-lag}

2つの生産ラインから温度が交互に届きます。`topic` でラインを区別し、`seq` 順で直前の温度を取得します。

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

直接計算した `diff` は順に NULL、NULL、2、5 です。次のサブクエリーの例では直前の値も表示します。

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

### 集計結果を直前の値と比較する

タグ別の時間区間を集計した後、集計値同士の変化を比較できます。次は時間単位の
ROLLUPを照会できる`sensor_tag`を前提にしています。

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

区間ごとの平均と直前区間の平均を比較するクエリです。移動平均や累積合計の計算ではありません。
データがない区間は自動補完しません。

## 性能上の注意

### 全体件数と累積和 {#window-aggregate}

{{< dbms_since "v9.0.0" >}}

全体の行数を求めるには `COUNT(*) OVER ()`、センサーごとの行数を求めるには
`COUNT(*) OVER (PARTITION BY sensor)` を使います。フレームを省略したまま
ウィンドウ内に `ORDER BY` を追加すると、現在行までの累積件数に変わります。
出力だけを並べ替える場合は SELECT 文の末尾に `ORDER BY` を指定します。

| 目的 | ウィンドウ関数 |
|---|---|
| センサー別合計 | `SUM(v) OVER (PARTITION BY sensor)` |
| センサー別累積和 | `SUM(v) OVER (PARTITION BY sensor ORDER BY tick, id)` |
| 現在行と直前行の合計 | `SUM(v) OVER (PARTITION BY sensor ORDER BY tick, id ROWS 1 PRECEDING)` |

Machbase 9.0 Standard Edition では集約関数とフレームの組み合わせにより計算方法が変わります。

| 集計とフレーム | 計算方法 |
|---|---|
| パーティション全体の `COUNT(*)`、`COUNT(expr)` | パーティションごとに一度だけ数えます。`COUNT(expr)` は NULL を除きます。 |
| `UNBOUNDED PRECEDING` から `CURRENT ROW` までの数値の `SUM` | 新たにフレームに入った値だけを加算します。既定の累積フレームにも適用されます。 |
| 移動フレーム | 出力行ごとにフレームを読み直します。`ROWS 99 PRECEDING` では現在行を含めて最大 100 行を読みます。 |

`COUNT(DISTINCT expr)` や `WITH PROVENANCE` ではフレームを再走査する場合があります。JSON 値の SUM には上記の数値型の累積計算は適用されません。

### センサー別の測定件数と累積和を比べる {#sensor-counts}

[ウィンドウ集計の実習ファイル](/assets/dbms-9.0/time-series-sql/window-aggregate/samples.zip) ·
[01-setup.sql](/assets/dbms-9.0/time-series-sql/window-aggregate/01-setup.sql) ·
[04-rows-range.sql](/assets/dbms-9.0/time-series-sql/window-aggregate/04-rows-range.sql) ·
[07-cleanup.sql](/assets/dbms-9.0/time-series-sql/window-aggregate/07-cleanup.sql)

次の例では全 6 行を `TEXT` 型のキー である `sensor` で分割します。
センサーごとに行数と NULL 以外の測定値の数を求め、行ごとの累積和と測定時刻ごとの
累積和を比較します。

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

センサー A の行 2 と行 3 は `tick` が同じです。`ROWS` では `id` で順序を
決めるため、行 2 の累積和は 12 です。`RANGE` では同じ時刻の測定値を両方とも
含めるため、どちらの行でも累積和は 15 です。センサー B では集計をやり直し、
最初の NULL 以外の値が現れるまで累積和は NULL になります。

A の4行のうち1行は測定値が NULL です。`n_rows` は 4、`n_values` は 3 です。4行目では加算する値がないため累積和は 15 のままです。

```sql
DROP TABLE DOC_WIN4718;
```

[集計範囲と表示範囲](../../../../time-series-sql/rows/#filter-scope) ·
[ウィンドウ関数の処理時間を確認する](../../../../performance-tuning/performance-query-tuning/#window-timing)

### ソートとメモリ使用量

長い TEXT キーは同じ値が繰り返されても行ごとに保持します。パーティションが少なくても、行数やキー長が増えると `MAX_QPX_MEM` を超えることがあります。
[メモリ使用量を抑える](../../../../performance-tuning/performance-query-tuning/#text-window-memory)

ウィンドウ計算にはグループ分割、ソート、前後の値を保持する処理が必要です。時間範囲と
タグ条件で対象行を減らし、長期傾向の比較は集計結果に適用すると処理行数を減らせます。

LAG/LEADはSELECTの結果式で使います。WHERE、HAVING、GROUP BY、ORDER BY、
JOINのONに直接呼び出さないでください。計算値で絞り込む場合は、インラインビューの
結果列を外側SELECTで参照します。

## 関連ドキュメント

- [ウィンドウ／系列関数](../../functions/series/) — ROWNUM()とSERIESNUM()
- [PIVOT](../pivot-syntax/) — 行を列に変換
- [SERIES BY](../series-syntax/) — 連続区間の抽出

## NULL を末尾に置く

{{< dbms_since "v9.0.0" >}}

優先度がない行は2番になります。OVER 内の並べ替えは順位を決めます。表示順を保証するには外側にも ORDER BY を指定します。

```sql
SELECT id, ROW_NUMBER() OVER (ORDER BY priority NULLS LAST, id) AS rn
FROM (SELECT 1 AS id, 10 AS priority UNION ALL SELECT 2, CAST(NULL AS INTEGER)) s;
```

## NULL の同順位とフレーム {#peers90}

{{< dbms_since "v9.0.0" >}} Standard Edition

[並べ替えの例](../select-syntax/#order90)を使用します。ウィンドウは 3、5、2、1、4 の順で計算し、結果は id 順に表示します。

```sql
SELECT id, ROW_NUMBER() OVER (ORDER BY v NULLS LAST, id) AS rn
FROM MB90_Q45S ORDER BY id;
SELECT id, RANK() OVER (ORDER BY v NULLS LAST) AS r,
       DENSE_RANK() OVER (ORDER BY v NULLS LAST) AS d
FROM MB90_Q45S ORDER BY id;
```

id 1 と 4 はともに NULL です。補助キーで行番号は 4 と 5 に分かれます。v だけで順位を決めると RANK と DENSE_RANK は両方とも 4 です。

```sql
SELECT id, LAG(id) OVER (ORDER BY v NULLS LAST, id) AS p,
       LEAD(id) OVER (ORDER BY v NULLS LAST, id) AS n
FROM MB90_Q45S ORDER BY id;
SELECT id, FIRST_VALUE(id) OVER (ORDER BY v NULLS LAST, id) AS f,
       LAST_VALUE(id) OVER (ORDER BY v NULLS LAST, id) AS l
FROM MB90_Q45S ORDER BY id;
```

LAG と LEAD は既定で1行移動します。id 3 の前と id 4 の後は NULL です。FIRST_VALUE は 3、LAST_VALUE は現在のフレーム末尾の id です。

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
