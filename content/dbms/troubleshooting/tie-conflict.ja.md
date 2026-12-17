---
type: docs
title: '19.8 時系列 SQL の同順位エラーを解決する'
weight: 180
toc: true
---

{{< dbms_since "v9.0.0" >}}

Machbase 9.0 Standard Edition では、同じキーと時刻の観測から1行を選べない場合や、ウィンドウ内の行順が決まらない場合に `ERR-02391`
が発生します。メッセージの演算名を確認し、順序を一意に決めるキーを指定します。

```text
[ERR-02391: E_TIE_CONFLICT: LATEST ON found multiple rows with the same key and timestamp. Specify TIE FIRST BY or TIE LAST BY with a unique ordering key.]
```

| 演算 | 対処 |
|---|---|
| [LATEST ON](../../time-series-sql/latest/#example-9), [ASOF](../../time-series-sql/joins/asof/#example-9), [LT](../../time-series-sql/joins/lt/#example-9), [NEAREST](../../time-series-sql/joins/nearest/#example-9), [HORIZON](../../time-series-sql/joins/horizon/) | `TIE FIRST BY` / `TIE LAST BY` |
| [INTERPOLATE](../../time-series-sql/joins/interpolate/) | 完全一致または補間の各端点を確認 |
| [WINDOW JOIN](../../time-series-sql/joins/window/) | `INCLUDE PREVAILING TIE LAST BY r.SEQ` |
| [SPLICE](../../time-series-sql/joins/splice/#splice-tie) | `TIE LEFT FIRST BY l.ID` / `TIE RIGHT LAST BY r.ID` |
| [ROWS](../../time-series-sql/rows/#example-7) | `OVER` 内の `ORDER BY` に一意なキーを追加 |

[同順位の実習ファイル](/assets/dbms-9.0/time-series-sql/tie-conflict/samples.zip) ·
[01-setup.sql](/assets/dbms-9.0/time-series-sql/tie-conflict/01-setup.sql) ·
[02-errors.sql](/assets/dbms-9.0/time-series-sql/tie-conflict/02-errors.sql) ·
[期待結果](/assets/dbms-9.0/time-series-sql/tie-conflict/expected.json)

## 同じ時刻の観測値で再現する {#reproduce}

Standard エディションで専用の接続を使用し、以下のテーブル名が未使用であることを確認してください。SQL は 1 文ずつ実行します。イベントは 21 秒時点で発生し、観測値は 18 秒時点に
2 件、22 秒時点に 1 件あります。

秒数は `FROM_TIMESTAMP(1798729200000000000)` を基準にした相対時刻です。引数の単位はエポックからのナノ秒です。

| ID | 時刻（秒） | VALUE | SEQ |
|---:|---:|---:|---:|
| 301 | 18 | 324 | 1 |
| 302 | 18 | 325 | 2 |
| 303 | 22 | 484 | 3 |

```text
 ID     18 s             21 s             22 s
301     324                │
302     325                │
303                        │              484
```

18 秒に ID 301（SEQ 1）と ID 302（SEQ 2）が記録されています。02 の3件のエラーは想定どおりです。

```sql
CREATE TAG TABLE T4724_EVENT(NAME VARCHAR(40) PRIMARY KEY,TIME DATETIME BASETIME,VALUE DOUBLE SUMMARIZED,ID INTEGER);
INSERT INTO T4724_EVENT VALUES('edu27_main',FROM_TIMESTAMP(1798729221000000000),2,2);
CREATE LOG TABLE T4724_TIES(ID INTEGER,K INTEGER,TIME DATETIME,VALUE DOUBLE,SEQ INTEGER,NAME VARCHAR(40));
INSERT INTO T4724_TIES VALUES(301,1,FROM_TIMESTAMP(1798729218000000000),324,1,'edu27_main');
INSERT INTO T4724_TIES VALUES(302,1,FROM_TIMESTAMP(1798729218000000000),325,2,'edu27_main');
INSERT INTO T4724_TIES VALUES(303,1,FROM_TIMESTAMP(1798729222000000000),484,3,'edu27_main');
EXEC TABLE_FLUSH(T4724_EVENT);
EXEC TABLE_FLUSH(T4724_TIES);
```

次の 3 文はそれぞれ ERR-02391 を返します。エラーの後も同じ接続で次の文を実行してください。LATEST と NEAREST の入力は 20 秒未満に限定しています。INTERPOLATE
では左端の 18 秒時点で候補が重複します。ポリシーを省略すると `TIE ERROR` と同じ動作になります。

```sql
SELECT l.ID FROM T4724_TIES l TIMESTAMP(TIME)
WHERE l.TIME<FROM_TIMESTAMP(1798729220000000000)
LATEST ON TIME PARTITION BY K;

SELECT r.VALUE FROM T4724_EVENT e
NEAREST JOIN (SELECT * FROM T4724_TIES
WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME)
ON e.NAME=r.NAME
WHERE e.ID=2;

SELECT r.VALUE FROM T4724_EVENT e
INTERPOLATE JOIN T4724_TIES r TIMESTAMP(TIME)
ON e.NAME=r.NAME COLUMNS(r.VALUE) MAX GAP 10s
WHERE e.ID=2;
```

## 行順を一意に決める {#resolve}

最大の連番を選ぶには `TIE LAST BY`、最小の連番を選ぶには `TIE FIRST BY` を使います。次の例の LAST を FIRST に置き換えて結果を比較できます。

[03-first.sql](/assets/dbms-9.0/time-series-sql/tie-conflict/03-first.sql) ·
[04-last.sql](/assets/dbms-9.0/time-series-sql/tie-conflict/04-last.sql)

```sql
SELECT l.ID FROM T4724_TIES l TIMESTAMP(TIME)
WHERE l.TIME<FROM_TIMESTAMP(1798729220000000000)
LATEST ON TIME PARTITION BY K TIE LAST BY l.SEQ;

SELECT r.VALUE FROM T4724_EVENT e
NEAREST JOIN (SELECT * FROM T4724_TIES
              WHERE TIME<FROM_TIMESTAMP(1798729220000000000)) r TIMESTAMP(TIME)
ON e.NAME=r.NAME TIE LAST BY r.SEQ
WHERE e.ID=2;

SELECT r.VALUE FROM T4724_EVENT e
INTERPOLATE JOIN T4724_TIES r TIMESTAMP(TIME)
ON e.NAME=r.NAME COLUMNS(r.VALUE) MAX GAP 10s TIE LAST BY (r.SEQ, r.ID)
WHERE e.ID=2;
```

| SQL | TIE FIRST | TIE LAST |
|---|---:|---:|
| LATEST ON · ID | 301 | 302 |
| NEAREST JOIN · VALUE | 324 | 325 |
| INTERPOLATE JOIN · VALUE | 444 | 444.25 |

21 秒は 2 つの観測時刻の間の 3/4 の位置にあります。LAST の補間値は `325 + (484 - 325) × 3/4 = 444.25` です。

FIRST の場合は `324 + (484 - 324) × 3/4 = 444` です。

## トラブルシューティング {#tie-policies}

- **ソートキーの重複** — `TIE LAST BY (r.SEQ, r.ID)` のように補助キーを追加し、同じ時刻のすべての候補を区別します。キーの指定漏れや NULL による `E_TIE_ORDER_REQUIRED` は別のエラーです。NULL を含まないキーを使ってください。
- **ASOF・LT・NEAREST・HORIZON** — 選択した時刻で条件を満たす行に順序を指定します。
- **INTERPOLATE JOIN** — 基準時刻に完全に一致する観測が複数ある場合は、その時刻で順序を決めます。完全一致がない場合は両端を個別に検査します。`left endpoint` は基準時刻以前、`right endpoint` は基準時刻より後の観測を示します。`TIE LAST BY r.SEQ` を指定しても SEQ が重複する場合は、ID などの補助キーを追加してください。
- **WINDOW JOIN** — `INCLUDE PREVAILING TIE LAST BY r.SEQ` はウィンドウ開始前の観測を 1 行選びます。ウィンドウ内で時刻が同じ行はそれぞれ集計されます。
- **SPLICE JOIN** — 同じ時刻の行を組み合わせる場合や、直前の観測値を引き継ぐ場合に順序の指定が必要になることがあります。メッセージに示された側に `TIE LEFT FIRST BY l.ID` または `TIE RIGHT LAST BY r.ID` を指定します。必要に応じて両方を指定できます。
- **ROWS** — `OVER` 内の `ORDER BY` に一意のキーを追加します。外側の ORDER BY は出力順だけを変更します。RANK、DENSE_RANK、RANGE は同順位の行を許容します。

## 行ごとの累積と時刻ごとの累積 {#row-order}

この例では 18 秒時点に 2 行あるため、`SUM(VALUE) OVER (PARTITION BY K ORDER BY TIME)` は ERR-02391
を返します。フレームを省略した累積計算でも行順を一意に決める必要があります。ただし、フレームを省略して `NULLS FIRST` または `NULLS LAST`
を明示すると、ソートキーが同じ行をまとめて計算します。

1 行ずつ累積するには `ROWS` と一意の順序を指定します。同じ時刻の行に同じ累積値を返すには `RANGE` を指定します。次の 2 つのクエリの結果は、ID 301、302、303
の順にそれぞれ **324、649、1133** と **649、649、1133** です。

```sql
SELECT ID, SUM(VALUE) OVER (
    PARTITION BY K ORDER BY TIME, SEQ
    ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
) AS S FROM T4724_TIES ORDER BY ID;

SELECT ID, SUM(VALUE) OVER (
    PARTITION BY K ORDER BY TIME
    RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
) AS S FROM T4724_TIES ORDER BY ID;
```

| ID | ROWS | RANGE |
|---:|---:|---:|
| 301 | 324 | 649 |
| 302 | 649 | 649 |
| 303 | 1133 | 1133 |

[05-rows-range.sql](/assets/dbms-9.0/time-series-sql/tie-conflict/05-rows-range.sql)

## 対象バージョンとアプリケーションの対応 {#compatibility}

| 演算 | 従来の番号 / SQLSTATE | 変更後の番号 / SQLSTATE |
|---|---|---|
| LATEST ON | ERR-02010 / 42601 · `Syntax error: near token (E_TIE_CONFLICT).` | ERR-02391 / 21000 |
| 時系列 JOIN、SPLICE、ROWS | ERR-02037 / 42804 · `Function [E_TIE_CONFLICT] argument data type does not match.` | ERR-02391 / 21000 |

更新済みの SDK ではエラー番号 2391 で判定してください。21000 は単一行サブクエリが複数行を返した場合にも使われます。旧サーバーをサポートする場合に限り、2010 または 2037
とメッセージ中の `E_TIE_CONFLICT` を併せて確認します。実際の構文エラーと型エラーの番号は変わりません。

エラーは実行時にも結果の取得時にも発生する可能性があります。両方の段階で診断を確認してください。

`ALTER SESSION SET DETAILED_ERRORS = ON;` を実行してから、失敗した文を再実行します。元の SQL で式の位置を特定できる場合は
`[MACHDIAG1 SQLSTATE=21000 ...]` に `POSITION` が表示されます。更新済みの SDK は OFF でも同じ SQLSTATE を返します。次のリクエストの前に
SQLCLI の `SQLGetDiagRec`、JDBC の `getSQLState()`、Python の `sqlstate`、Embedded の `MachErrorSQLState()`
で確認します。

インデックスで先読みした行のエラーはその行を要求したときに通知される場合があります。先頭行が正常で2行目が同順位なら、この経路で `LIMIT 1`
が成功することがあります。全件を確認するには最後まで取得してエラーを確認します。

[エラー番号と SDK 別の診断](../../reference/error-codes/#tie-conflict)

[06-diagnostics.sql](/assets/dbms-9.0/time-series-sql/tie-conflict/06-diagnostics.sql) ·
[07-cleanup.sql](/assets/dbms-9.0/time-series-sql/tie-conflict/07-cleanup.sql)

`06-diagnostics.sql` は詳細設定が OFF の専用接続で1文ずつ実行します。エラー直後に診断を取得し、同じ接続で最後の OFF
文を実行します。その後、実習で作成した2テーブルだけを削除します。

```sql
DROP TABLE T4724_TIES;
DROP TABLE T4724_EVENT;
```
