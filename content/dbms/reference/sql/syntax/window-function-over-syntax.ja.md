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

### TEXT を分割キーに使う場合 {#text-partition}

LAG と LEAD の PARTITION BY や ORDER BY で可変長のキーを使う場合は VARCHAR を指定します。TEXT の直接指定は `ERR-02353`
になります。次のトピック名はすべて80バイト以内です。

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

各トピックの先頭行は prev_id が NULL
です。3番と4番の直前はそれぞれ1番と2番です。共通の接頭辞を持つキーが切り詰められると別のトピックが同じパーティションに入ります。キー全体が収まる長さを確認するか、一意な識別子を使ってください。

## 対応するウィンドウ関数

<a id="이동-참조-함수"></a>

| 関数 | 説明 |
|---|---|
| `LAG(value,n)` | 同じグループで現在行のn行前の値 |
| `LEAD(value,n)` | 同じグループで現在行のn行後の値 |

参照行がなければNULLです。offsetは時間間隔ではなく行数です。測定間隔が不規則なら、
直前行が1秒前や1分前の測定値とは限りません。

<a id="순위-함수"></a>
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
- OVER内のソートキーの組み合わせは、パーティション内で一意にします。外側SELECTの
  ソートを追加しても内部の同順位は解消できず、E_TIE_CONFLICTになります。
- ROWS省略時は、ORDER BYがあれば先頭から現在行まで、なければ全パーティションを集計します。
  ORDER BYなしでフレームを明示する場合は、全パーティションかCURRENT ROW単独に限ります。
- 空のフレームではCOUNTが0です。SUMやAVGなどは、それぞれの空入力規則に従います。
  SAMPLE結果ではFILLで作ったバケットもフレームの論理行です。
- SUM、AVG、MIN、MAX、COUNTと対応する選択集約に使えます。LAG、LEAD、
  SUBSAMPLE KEEPには、各関数の引数とフレームの制約を適用します。

### 集約ウィンドウ関数とROWSフレーム

{{< dbms_since "v9.0.0" >}}

Standard Editionでは、SUM、AVG、MIN、MAX、COUNTなどにOVERとROWSフレームを使えます。
PARTITION BYとORDER BYには複数のキーとソート方向を指定できます。
ウィンドウ内のソートキーは行を一意に区別する必要があり、同時刻の行には補助キーを加えます。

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

LAG と LEAD の結果を算術演算に使う場合は、まずサブクエリでウィンドウ関数の結果を求め、外側の SELECT で計算します。
同じ SELECT リスト内で `value - LAG(...) OVER (...)` のように直接引き算をすると `ERR-02351` が発生します。

この例では、センサーの前後の測定値を並べ、直前の測定値との差（`delta`）を求めます。
`DOC_LAG_SENSOR` がすでに存在する場合は、例全体で未使用のテーブル名に変更してください。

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

```sql
DROP TABLE DOC_LAG_SENSOR;
```

<a id="순위-함수-1"></a>
<a id="이동-평균"></a>
<a id="누적-합계"></a>

<a id="集計結果の前の値との比較"></a>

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
