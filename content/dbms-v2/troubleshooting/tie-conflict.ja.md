---
type: dbms-v2
title: "ERR-02391 と同時刻の観測の選び方"
weight: 80
toc: true
description: "キーと時刻が同じ複数の観測からどれを残すかを決め、すべての観測を集計する場合と区別します。"
original: /ja/dbms/troubleshooting/tie-conflict/
---

{{< dbms_since "v9.0.0" >}}

Machbase 9.0 Standard Edition の `ERR-02391` は、同じキーと時刻の観測から 1 件を選べない場合や、ウィンドウ内で行の順序を決められない場合に発生します。最初にエラーメッセージの演算名を確認してください。タグと測定時刻が同じ 2 つの補正値から最終値を選ぶ場合は、記録の連番を使います。連番も同じなら ID を加えます。両方を数える必要がある場合は、1 行だけ選ぶ規則を適用する前に[行ごとの累積と時刻ごとの累積](#row-order)を比較してください。

{{< v2-lab "tie" "同じ時刻に値が 2 つある場合の選択" >}}

```text
[ERR-02391: E_TIE_CONFLICT: LATEST ON found multiple rows with the same key and timestamp. Specify TIE FIRST BY or TIE LAST BY with a unique ordering key.]
```

| 演算 | 対処 |
|---|---|
| [LATEST ON](/ja/dbms-v2/query/latest/#example-9), [ASOF](/ja/dbms-v2/query/joins/asof/#example-9), [LT](/ja/dbms-v2/query/joins/lt/#example-9), [NEAREST](/ja/dbms-v2/query/joins/nearest/#example-9), [HORIZON](/ja/dbms-v2/query/joins/horizon/) | `TIE FIRST BY` / `TIE LAST BY` |
| [INTERPOLATE](/ja/dbms-v2/query/joins/interpolate/) | 完全一致または補間の各端点を確認 |
| [WINDOW JOIN](/ja/dbms-v2/query/joins/window/) | `INCLUDE PREVAILING TIE LAST BY r.SEQ` |
| [SPLICE](/ja/dbms-v2/query/joins/splice/#splice-tie) | `TIE LEFT FIRST BY l.ID` / `TIE RIGHT LAST BY r.ID` |
| [ROWS](/ja/dbms-v2/query/rows/#example-7) | `OVER` 内の `ORDER BY` に一意キーを追加 |

[同順位の実習ファイル](/assets/dbms-v2/ja/9.0/time-series-sql/tie-conflict/samples.zip) · [01-setup.sql](/assets/dbms-9.0/time-series-sql/tie-conflict/01-setup.sql) · [02-errors.sql](/assets/dbms-9.0/time-series-sql/tie-conflict/02-errors.sql) · [期待結果](/assets/dbms-9.0/time-series-sql/tie-conflict/expected.json)

## 同じ時刻の観測値で再現する {#reproduce}

Standard Edition で、例の 2 つのテーブル名が未使用であることを確認します。専用の接続で 1 文ずつ実行します。イベントは 21 秒時点に発生し、観測は 18 秒に 2 件、22 秒に 1 件です。

時刻は `FROM_TIMESTAMP(1798729200000000000)` を基準にした相対秒です。`FROM_TIMESTAMP` の引数はエポックからのナノ秒です。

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

18 秒に `SEQ` が 1 の ID 301 と、2 の ID 302 が記録されています。`02-errors.sql` では 3 件のエラーが発生するはずです。エラーで停止するツールでは各文を別々に実行し、[選択基準を指定した例](#resolve)に進みます。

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

次の 3 文はそれぞれ ERR-02391 を返します。エラーのあとも同じ接続で次の文を実行します。LATEST と NEAREST は入力を 20 秒未満に限定します。INTERPOLATE は左端の 18 秒で競合します。方針を省略すると `TIE ERROR` と同じです。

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

{{< v2-lab "tie" "18 秒の 2 件から代表の観測を選ぶ" >}}

`TIE ERROR` で発生したエラーを確認し、連番に基づいて最初の記録と最後の記録をそれぞれ選びます。SQL の結果で ID とその行の測定値を一緒に照合してください。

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

同じ入力で、`LATEST ON` の例は行 ID を、`NEAREST JOIN` の例は選択した行の値を返します。補間では両端の実測値のうち、同順位がある 18 秒の値だけが変わります。

21 秒は 2 つの観測の間の 3/4 の位置です。LAST の補間値は `325 + (484 - 325) × 3/4 = 444.25` です。

FIRST の場合は `324 + (484 - 324) × 3/4 = 444` です。

## トラブルシューティング {#tie-policies}

- **ソートキーの重複** — `TIE LAST BY (r.SEQ, r.ID)` のように補助キーを追加し、同じ時刻のすべての候補を区別します。キーの指定漏れや NULL による `E_TIE_ORDER_REQUIRED` は別のエラーです。NULL を含まないキーを使ってください。
- **ASOF・LT・NEAREST・HORIZON** — 選択した時刻で条件を満たす行に順序を指定します。
- **INTERPOLATE JOIN** — 基準時刻に完全に一致する観測が複数ある場合は、その時刻で順序を決めます。完全一致がない場合は両端を個別に検査します。`left endpoint` は基準時刻以前、`right endpoint` は基準時刻より後の観測を示します。`TIE LAST BY r.SEQ` を指定しても SEQ が重複する場合は、ID などの補助キーを追加してください。
- **WINDOW JOIN** — `INCLUDE PREVAILING TIE LAST BY r.SEQ` はウィンドウ外から取得する 1 行を選びます。ウィンドウ内の同じ時刻の行は個別に集計します。
- **SPLICE JOIN** — 同じ時刻の行を組み合わせる場合や、直前の観測値を引き継ぐ場合に順序の指定が必要になることがあります。メッセージに示された側に `TIE LEFT FIRST BY l.ID` または `TIE RIGHT LAST BY r.ID` を指定します。必要に応じて両方を指定できます。
- **ROWS** — `OVER` 内の `ORDER BY` に一意キーを追加します。外側の ORDER BY は表示順だけを変えます。RANK、DENSE_RANK、RANGE は同順位を許容します。

## 行ごとの累積と時刻ごとの累積 {#row-order}

上の例で `SUM(VALUE) OVER (PARTITION BY K ORDER BY TIME)` は 18 秒の 2 行を区別できず ERR-02391 を返します。フレームを省略した既定の累積処理でも一意の順序が必要です。ただし、`NULLS FIRST` または `NULLS LAST` を明示した既定の累積では、同じソートキーの行をまとめて計算します。

行単位で累積するには `ROWS` と一意の順序を指定します。同じ時刻の行で同じ累積値を得るには `RANGE` を明示します。以下の 2 クエリの結果は、ID 301、302、303 の順でそれぞれ **324、649、1133** と **649、649、1133** です。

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

更新済みの SDK ではエラー番号 2391 で判定してください。21000 は単一行サブクエリが複数行を返した場合にも使われます。旧サーバーをサポートする場合に限り、2010 または 2037 とメッセージ中の `E_TIE_CONFLICT` を併せて確認します。実際の構文エラーと型エラーの番号は変わりません。

エラーは実行時にも結果の取得時にも発生する可能性があります。両方の段階で診断を確認してください。

`ALTER SESSION SET DETAILED_ERRORS = ON;` を実行して失敗した文を再実行すると、原文位置を特定できた場合だけ `[MACHDIAG1 SQLSTATE=21000 ...]` に `POSITION` が表示されます。詳細診断が OFF でも、更新した SDK は同じ SQLSTATE を返します。次の要求の前に SQLCLI の `SQLGetDiagRec`、JDBC の `getSQLState()`、Python の `sqlstate`、Embedded の `MachErrorSQLState()` で診断を読み取ります。

インデックスから先読みした行のエラーは、その行を要求したときに届く場合があります。1 行目が正常で 2 行目が同順位なら、この経路で `LIMIT 1` は成功する場合があります。結果全体を検査するには、最後の行まで読み取ってエラーを確認してください。

[エラー番号と SDK 別の診断](/ja/dbms-v2/reference/error-codes/#tie-conflict)

[06-diagnostics.sql](/assets/dbms-9.0/time-series-sql/tie-conflict/06-diagnostics.sql) ·
[07-cleanup.sql](/assets/dbms-9.0/time-series-sql/tie-conflict/07-cleanup.sql)

`06-diagnostics.sql` は詳細診断が OFF の専用接続で 1 文ずつ実行してください。各エラーの直後に診断を読み、最後の OFF 文で設定を戻します。最後に実習で自分が作成した 2 テーブルだけを削除してください。

```sql
DROP TABLE T4724_TIES;
DROP TABLE T4724_EVENT;
```
