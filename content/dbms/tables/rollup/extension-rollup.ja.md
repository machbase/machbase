---
type: dbms
title: EXTENSION ROLLUP と FIRST・LAST
weight: 70
toc: true
description: 区間の最初と最後の値を保存し、測定時刻が同じときは複数のソートキーで順序を決めます。
nextstep: tables/rollup/json-summarized-rollup
aliases:
  - /dbms/tag-rollup-usage/extension-rollup/
  - /dbms/tag-rollup-usage/first-last-rollup/
  - /dbms-9.0/tag-rollup-usage/extension-rollup/
  - /dbms-9.0/tag-rollup-usage/first-last-rollup/
---

{{< dbms_since >}}

9 時台の最初の 1 分間で、どの値で始まりどの値で終わったかを確認します。最高値 105 と最低値 99 だけでは最初の値 100 と最後の値 103 は分かりません。
区間ごとの最初と最後の値を繰り返し照会する場合は `EXTENSION` を選択してください。

- [元データと区間の比較](#extension-open-close)で始値、高値、安値、終値（OHLC）を照合します。
- [同一時刻の複数の測定](#composite-first-last)では追加のソートキーで順序を決めます。
- [候補の選択](#ordered-rollup-selection)では、通常集計と拡張集計の NULL の扱いと並べ替えの定義を確認します。

<a id="rollup-extension"></a>

## EXTENSION と元データの FIRST/LAST の違い {#how-extension-differs-from-first-last-on-the-source}

EXTENSION は ROLLUP に最初・最後の値と関連する時刻情報を追加します。通常の元データの GROUP BY で FIRST/LAST を使うことと、保存済み ROLLUP から FIRST/LAST を取得することは異なります。
後者には、適用可能な拡張 ROLLUP が必要です。

時刻のみの EXTENSION は最初・最後の値と時刻を保存し、ソート付き EXTENSION は候補の補助キーも保存します。MIN、MAX、SUM、COUNT、平方和の SUMSQ は通常の ROLLUP にも保存されます。
SUMSQ から分散と標準偏差を計算する方法は、 [SUMSQ と分散・標準偏差](/ja/dbms/tables/rollup/query-syntax-rollup/#query-sumsq-stddev-rollup)を参照してください。

## 準備と入力 {#preparation-and-ingestion}

```sql
CREATE TAG TABLE ch6_ext (
    code VARCHAR(20) PRIMARY KEY,
    time DATETIME BASETIME,
    price DOUBLE
);
CREATE ROLLUP ch6_ext_first
  ON ch6_ext(price) INTERVAL 1 MIN EXTENSION;
CREATE ROLLUP ch6_ext_plain
  ON ch6_ext(price) INTERVAL 1 MIN;
INSERT INTO ch6_ext VALUES ('AAPL', TO_DATE('2026-01-01 09:00:00', 'YYYY-MM-DD HH24:MI:SS'), 100);
INSERT INTO ch6_ext VALUES ('AAPL', TO_DATE('2026-01-01 09:00:10', 'YYYY-MM-DD HH24:MI:SS'), 105);
INSERT INTO ch6_ext VALUES ('AAPL', TO_DATE('2026-01-01 09:00:20', 'YYYY-MM-DD HH24:MI:SS'), 99);
INSERT INTO ch6_ext VALUES ('AAPL', TO_DATE('2026-01-01 09:00:30', 'YYYY-MM-DD HH24:MI:SS'), 103);
EXEC TABLE_FLUSH(ch6_ext);
ALTER ROLLUP ch6_ext_first FORCE;
ALTER ROLLUP ch6_ext_plain FORCE;
```

<a id="extension-open-close"></a>

## 元データと OHLC の比較 {#compare-ohlc-results-with-the-source-data}

```sql
SELECT DATE_TRUNC('minute', time) AS bucket,
       FIRST(time, price) AS open_price, MAX(price) AS high_price,
       MIN(price) AS low_price, LAST(time, price) AS close_price
  FROM ch6_ext WHERE code = 'AAPL'
 GROUP BY bucket ORDER BY bucket;

SELECT /*+ ROLLUP_TABLE(ch6_ext_first) */
       rollup('min', 1, time) AS bucket,
       FIRST(time, price) AS open_price, MAX(price) AS high_price,
       MIN(price) AS low_price, LAST(time, price) AS close_price
  FROM ch6_ext WHERE code = 'AAPL'
 GROUP BY bucket ORDER BY bucket;
```

両方のクエリとも 09:00 バケットに Open=100、High=105、Low=99、Close=103 を返します。時刻だけで並べる ROLLUP の FIRST と LAST では、第 1 引数に BASETIME、第 2 引数に集計対象列を使います。
同一時刻の行に業務上の順序が必要なら、以下の複合キーの並べ替え定義を使います。

## 通常の候補と拡張候補が共存する場合 {#when-regular-and-extended-candidates-coexist}

通常の ROLLUP が拡張 ROLLUP より無条件に優先されるわけではありません。同じ条件・間隔の候補は、登録順序の影響を受けます。この例では拡張を先に作成していますが、特定候補を使用する必要がある場合は上記のように明示してください。
拡張だけが適用可能な環境では、ヒントなしで選択される場合もあります。

次は意図的に通常の ROLLUP を指定して失敗させる例です。`ERR-02056` で `FIRST` が見つからないと表示されたら、`FIRST` の引数と、指定した ROLLUP の種類を確認してください。
上の `ch6_ext_first` には必要な先頭値の情報がありますが、`ch6_ext_plain` にはありません。

```sql
SELECT /*+ ROLLUP_TABLE(ch6_ext_plain) */
       rollup('min', 1, time) AS bucket, FIRST(time, price)
  FROM ch6_ext WHERE code = 'AAPL'
 GROUP BY bucket;
```

自動階層に拡張が必要なら、別のテーブルの CREATE で`WITH ROLLUP (SEC) EXTENSION`を使用します。FROM で階層を作成する場合も、拡張属性を一致させる必要があります。
Custom OHLCV の再集計は[Custom の例](/ja/dbms/tables/rollup/custom-rollup/)を参照してください。

## クリーンアップ {#clean-up}

```sql
DROP ROLLUP ch6_ext_plain;
DROP ROLLUP ch6_ext_first;
DROP TABLE ch6_ext;
```

<a id="composite-first-last"></a>

## 複合キーの FIRST/LAST と並べ替え付き ROLLUP {#composite-first-last-and-ordered-rollups}

> {{< dbms_since "v8.5.13" >}} {{< dbms_since "v8.7.3" >}} 複合キーの FIRST/LAST とソート付き EXTENSION ROLLUP は、8.5 系では 8.5.13 から、8.7 系では 8.7.3 から対応します。以下のエディション別制約を確認してください。

Standard Edition 8.7.3 以降では明示的な ROWID も補助キーとして使えます。以下の [Standard Edition 専用の ROWID の例](#standard-rowid-key)を確認してください。
Cluster Edition では対応していません。

### サンプルデータ {#example-data}

raw_tab は ROLLUP のない元の TAG で、rollup_tab は並べ替え付き ROLLUP の集計対象の TAG です。同名のオブジェクトがない専用の環境を前提とします。
先頭のキーは時刻で、入力順は業務キーの順序とは異なります。各銘柄の 1 分ごとの開始時刻に、code と time が同じレコードが 3 件ずつあります。

```sql
CREATE TAG TABLE raw_tab (
    code     VARCHAR(20) PRIMARY KEY,
    time     DATETIME BASETIME,
    price    DOUBLE SUMMARIZED,
    seq      INTEGER,
    event_id INTEGER
);

INSERT INTO raw_tab VALUES ('A', TO_DATE('2026-10-22 09:00:00'), 102, 1, 2);
INSERT INTO raw_tab VALUES ('A', TO_DATE('2026-10-22 09:00:50'), 105, 1, 2);
INSERT INTO raw_tab VALUES ('A', TO_DATE('2026-10-22 09:00:00'), 103, 2, 1);
INSERT INTO raw_tab VALUES ('A', TO_DATE('2026-10-22 09:00:00'), 101, 1, 1);
INSERT INTO raw_tab VALUES ('A', TO_DATE('2026-10-22 09:00:50'), 104, 1, 1);

INSERT INTO raw_tab VALUES ('A', TO_DATE('2026-10-22 09:01:00'), 202, 1, 2);
INSERT INTO raw_tab VALUES ('A', TO_DATE('2026-10-22 09:01:50'), 205, 1, 2);
INSERT INTO raw_tab VALUES ('A', TO_DATE('2026-10-22 09:01:00'), 203, 2, 1);
INSERT INTO raw_tab VALUES ('A', TO_DATE('2026-10-22 09:01:00'), 201, 1, 1);
INSERT INTO raw_tab VALUES ('A', TO_DATE('2026-10-22 09:01:50'), 204, 1, 1);

INSERT INTO raw_tab VALUES ('B', TO_DATE('2026-10-22 09:00:00'), 302, 1, 2);
INSERT INTO raw_tab VALUES ('B', TO_DATE('2026-10-22 09:00:50'), 305, 1, 2);
INSERT INTO raw_tab VALUES ('B', TO_DATE('2026-10-22 09:00:00'), 303, 2, 1);
INSERT INTO raw_tab VALUES ('B', TO_DATE('2026-10-22 09:00:00'), 301, 1, 1);
INSERT INTO raw_tab VALUES ('B', TO_DATE('2026-10-22 09:00:50'), 304, 1, 1);

INSERT INTO raw_tab VALUES ('B', TO_DATE('2026-10-22 09:01:00'), 402, 1, 2);
INSERT INTO raw_tab VALUES ('B', TO_DATE('2026-10-22 09:01:50'), 405, 1, 2);
INSERT INTO raw_tab VALUES ('B', TO_DATE('2026-10-22 09:01:00'), 403, 2, 1);
INSERT INTO raw_tab VALUES ('B', TO_DATE('2026-10-22 09:01:00'), 401, 1, 1);
INSERT INTO raw_tab VALUES ('B', TO_DATE('2026-10-22 09:01:50'), 404, 1, 1);

EXEC TABLE_FLUSH(raw_tab);

SELECT COUNT(*) AS row_count FROM raw_tab;
```

### 元データ照会と同順位 {#source-queries-and-ties}

時刻だけで選ぶと、A の 09:00 の FIRST は 101、102、103 のいずれか、LAST は 104、105 のいずれかになります。(time, seq) では FIRST の候補が 101 と 102 に絞られますが、time と seq が同じなので特定の行は保証されません。
次の 3 キーのクエリは event_id まで比較して候補を決めます。

```sql
SELECT code, DATE_TRUNC('minute', time) AS bucket,
       FIRST(time, price) AS first_price,
       LAST(time, price) AS last_price
  FROM raw_tab
 WHERE time >= TO_DATE('2026-10-22 09:00:00')
   AND time <  TO_DATE('2026-10-22 09:02:00')
 GROUP BY code, bucket
 ORDER BY code, bucket;
```

```sql
SELECT code, DATE_TRUNC('minute', time) AS bucket,
       FIRST((time, seq), price) AS first_price,
       LAST((time, seq), price) AS last_price
  FROM raw_tab
 WHERE time >= TO_DATE('2026-10-22 09:00:00')
   AND time <  TO_DATE('2026-10-22 09:02:00')
 GROUP BY code, bucket
 ORDER BY code, bucket;
```

```sql
SELECT code, DATE_TRUNC('minute', time) AS bucket,
       FIRST((time, seq, event_id), price) AS first_price,
       LAST((time, seq, event_id), price) AS last_price
  FROM raw_tab
 WHERE time >= TO_DATE('2026-10-22 09:00:00')
   AND time <  TO_DATE('2026-10-22 09:02:00')
 GROUP BY code, bucket
 ORDER BY code, bucket;
```

| code | bucket | first_price | last_price |
|---|---|---:|---:|
| A | 2026-10-22 09:00:00 | 101 | 105 |
| A | 2026-10-22 09:01:00 | 201 | 205 |
| B | 2026-10-22 09:00:00 | 301 | 305 |
| B | 2026-10-22 09:01:00 | 401 | 405 |

### キー別の方向 {#per-key-direction}

```sql
SELECT code, DATE_TRUNC('minute', time) AS bucket,
       FIRST((time ASC, seq ASC, event_id DESC), price) AS first_price,
       LAST((time ASC, seq ASC, event_id DESC), price) AS last_price
  FROM raw_tab
 WHERE time >= TO_DATE('2026-10-22 09:00:00')
   AND time <  TO_DATE('2026-10-22 09:02:00')
 GROUP BY code, bucket
 ORDER BY code, bucket;
```

event_id のみ DESC にすると、結果は A=102/104、202/204、B=302/304、402/404 になります。

### 並べ替え付き ROLLUP の定義と照会 {#define-and-query-an-ordered-rollup}

rollup_tab に同じデータを格納し、定義と一致するキーで照会します。ROLLUP_TABLE ヒントは、この例で保存済み ROLLUP を明示的に選択します。

```sql
CREATE TAG TABLE rollup_tab (
    code     VARCHAR(20) PRIMARY KEY,
    time     DATETIME BASETIME,
    price    DOUBLE SUMMARIZED,
    seq      INTEGER,
    event_id INTEGER
);

INSERT INTO rollup_tab SELECT * FROM raw_tab;
EXEC TABLE_FLUSH(rollup_tab);

CREATE ROLLUP price_1m_ordered
    ON rollup_tab(price)
    INTERVAL 1 MIN
    EXTENSION ORDER BY time ASC, seq ASC, event_id ASC;

ALTER ROLLUP price_1m_ordered FORCE;
```

```sql
SELECT /*+ ROLLUP_TABLE(price_1m_ordered) */
       code, ROLLUP('min', 1, time) AS bucket,
       FIRST((time, seq, event_id), price) AS first_price,
       LAST((time, seq, event_id), price) AS last_price
  FROM rollup_tab
 WHERE time >= TO_DATE('2026-10-22 09:00:00')
   AND time <  TO_DATE('2026-10-22 09:02:00')
 GROUP BY code, bucket
 ORDER BY code, bucket;
```

結果は上の元データに対する 3 キーの ASC クエリと同じです。DESC のクエリにはその方向で作った別の定義が必要です。

```sql
CREATE ROLLUP price_1m_desc
    ON rollup_tab(price)
    INTERVAL 1 MIN
    EXTENSION ORDER BY time ASC, seq ASC, event_id DESC;

ALTER ROLLUP price_1m_desc FORCE;

SELECT /*+ ROLLUP_TABLE(price_1m_desc) */
       code, ROLLUP('min', 1, time) AS bucket,
       FIRST((time, seq, event_id DESC), price) AS first_price,
       LAST((time, seq, event_id DESC), price) AS last_price
  FROM rollup_tab
 WHERE time >= TO_DATE('2026-10-22 09:00:00')
   AND time <  TO_DATE('2026-10-22 09:02:00')
 GROUP BY code, bucket
 ORDER BY code, bucket;
```

### 上位 ROLLUP {#parent-rollup}

```sql
CREATE ROLLUP price_1h_ordered
    FROM price_1m_ordered
    INTERVAL 1 HOUR EXTENSION;

ALTER ROLLUP price_1h_ordered FORCE;

SELECT /*+ ROLLUP_TABLE(price_1h_ordered) */
       code, ROLLUP('hour', 1, time) AS bucket,
       FIRST((time, seq, event_id), price) AS first_price,
       LAST((time, seq, event_id), price) AS last_price
  FROM rollup_tab
 GROUP BY code, bucket
 ORDER BY code, bucket;
```

上位 ROLLUP は下位のソート定義と元の候補キーを継承します。時間単位の結果は A=101/205、B=301/405 です。

### 定義の一致と変更制約 {#matching-definitions-and-change-restrictions}

- 先頭キーは元の TAG の BASETIME で、補助キーには対応する通常のデータ列を使います。タグ名、メタデータ列、計算式、テーブル名で修飾した列参照は定義に使えません。
- Standard の明示的な公開 ROWID 補助キーは、以下の個別制約に従って使用できます。
- 数値対象のソート付き EXTENSION をサポートします。JSON_PATH/JSON_SUMMARY との組み合わせは非対応です。
- 照会のキー数・列・順序・方向・型は定義と一致する必要があります。存在するが定義が一致しない ROLLUP を`ROLLUP_TABLE`ヒントで指定すると、 `ERR-02813: Invalid ROLLUP expression. (Token = ROLLUP ordering mismatch, Unit = 0)`を返します。ヒント対象が存在しない場合は`ERR-02025`です。先行する ROLLUP 検証のエラーが優先される場合もあります。定義に非対応キーを指定した場合は、`ERR-02813`の`Token = EXTENSION ORDER BY`で区別します。
- 既存の時刻のみの ROLLUP には補助キーがありません。新定義で元データを再集計します。削除済みの元キーは復元できません。
- 保存候補キーによって、通常の WHERE・GROUP BY・出力で元列を利用できる範囲が拡大することはありません。
- 並べ替え付き ROLLUP は、キーごとに全キーのリストを含む内部集計 SQL を生成します。この SQL が内部の長さ上限を超えると、作成時に `ERR-02813`（`Token = ordering query exceeds supported size, Unit = 0`）で拒否されます。キーが多いほど、あるいは列名が長いほど上限に達しやすくなります。たとえば `time` と 9 個の `seq` で構成した 10 キーの定義は拒否されます。同順位を解消するのに必要なキーだけを指定してください。並べ替え定義自体がメタデータの長さ上限を超える場合は `Token = EXTENSION ORDER BY` になります。
- Standard Edition では、参照されるキー列の RENAME が ERR-02686 で拒否されます。STOP 状態のジョブや上位の依存関係にも適用されます。関連する上位と下位の ROLLUP をすべて DROP してから列名を変更し、新しい名前で再作成します。
- 元データ UPDATE 後の自動再集計を追加する機能ではありません。
- Cluster の全 broker・warehouse に、機能をサポートする同一ビルドが必要です。

### 既存 EXT と自動選択 {#ordered-rollup-selection}

両方を使用できる通常の集約では、まず WHERE 条件のない候補を探します。同じ条件区分で値列が NULL を許容する場合、ソート定義のない既存 ROLLUP を優先します。
集約する値列の NOT NULL が確認できる場合、既存・ソート付き候補を同等に扱います。 `COUNT(*)`は値列の NOT NULL を推定せず、既存候補の優先を維持します。
照会周期を割り切れる最大の有効周期を選び、同周期では登録順に従います。複合キー FIRST/LAST は、キーと方向が一致するソート定義のみ使用できます。

時刻のみの EXT とソート付き ROLLUP では NULL バケットの扱いが異なります。NULL 許容の price で、ある分に NULL、10、次の分に 20 が入力された場合、既存 EXT は最初の分を除外して SUM/COUNT(price)が 20/1 になることがあります。
ソート付き ROLLUP はバケットを保持し、30/2 になることがあります。集約一覧・照会周期・ヒント・既存オブジェクトの削除で候補が変わるため、移行時は FIRST/LAST だけでなく SUM/COUNT も照合してください。

従来の`FIRST(time, price)` / `LAST(time, price)`を使う保存 ROLLUP 照会には、適用可能な既存の時刻のみの EXT が必要です。
ソート付き ROLLUP では代用できません。従来照会を維持する場合は既存 EXT も保持してください。ソート付き ROLLUP しかない場合、この照会は `ERR-02685`（`There are no applicable ROLLUP tables.`）を返します。
SUM・COUNT などの通常の集約はソート付き ROLLUP を使用できます。条件付き候補は絞り込んだ入力を集約します。

### 定義の確認と再構築 {#inspect-and-rebuild-definitions}

`V$ROLLUP.EXT_TYPE = 1`だけではソート付き・時刻のみの EXT やソートキーを区別できません。定義を管理できるように CREATE ROLLUP SQL を保存してください。 `WITH ROLLUP ... EXTENSION`は ORDER BY を受け付けず、ソート付きオブジェクトは CREATE ROLLUP で作成します。
FROM の上位階層は ORDER BY 省略時に下位定義を継承します。明示する場合は下位と同じキー・方向でなければなりません。

ROLLUP_REBUILD が任意のソート付きオブジェクトも再集計すると仮定しないでください。対象は別途文書化された自動階層と Custom 経路に限定されます。
元データを補正した後は、依存する上位から下位の順に削除し、保存してある元データからソート階層を再作成して結果を確認してください。削除済みの元キーは復元できません。

### 旧バイナリとロールバック {#ordered-rollup-compatibility}

ソート付き ROLLUP を含む DB を、この機能がない旧バイナリで開く、または MOUNT する運用は非対応です。この機能ではメタバージョンを上げないため、同じメタバージョンの旧バイナリが検査を通過し、ソート付きオブジェクトを既存 EXT として解釈する可能性があります。
戻す場合は機能導入前のバックアップを復元し、対象バージョンの復旧手順に従ってください。ソート付きオブジェクトの DROP だけでは、すべてのカタログ・ファイルの互換性は保証されません。

8.5.13 で並べ替え付き ROLLUP を作成した DB を 8.7 系にアップグレードするときは、8.7.3 以降を使ってください。8.7.0～8.7.2 にはこの機能がなく、上記のように並べ替え付きのオブジェクトを従来の EXT と解釈することがあります。

### Standard Edition で ROWID を補助キーに使用 {#standard-rowid-key}

この任意の例は先ほどの `rollup_tab` を使う Standard Edition 8.7.3 以降向けです。Cluster Edition ではこの節を実行しないでください。
ROWID は `(time, seq, ROWID)` のように 2 番目以降の明示的な補助キーに使えます。集計行自体ではなく、選ばれた元の行の ROWID を保持します。

```sql
CREATE ROLLUP price_1m_rowid
    ON rollup_tab(price)
    INTERVAL 1 MIN EXTENSION ORDER BY time, ROWID;
ALTER ROLLUP price_1m_rowid FORCE;

SELECT code,
       FIRST((time, ROWID), price) AS first_price,
       LAST((time, ROWID), price) AS last_price
  FROM rollup_tab
 GROUP BY code
 ORDER BY code;

SELECT /*+ ROLLUP_TABLE(price_1m_rowid) */
       code, ROLLUP('hour', 1, time) AS bucket,
       FIRST((time, ROWID), price) AS first_price,
       LAST((time, ROWID), price) AS last_price
  FROM rollup_tab
 GROUP BY code, bucket
 ORDER BY code, bucket;

DROP ROLLUP price_1m_rowid;
```

この例の 1 時間分のデータでは、code ごとの FIRST と LAST が元データのクエリと ROLLUP のクエリで一致する必要があります。先の業務上の順番を使った例と同じ価格になる保証はありません。
ROWID は保存された行の識別子で、業務上の順序やテーブル全体の入力順を表しません。バックアップの再ロードやテーブルの再作成後に同じ値や順序が維持される保証はなく、暗黙にソートキーへ追加されることもありません。

既存の ROWID 制限も維持します。ROLLUP 照会の GROUP BY・ORDER BY で ROWID を直接使う、または BITAND で包んで別キーを作ることはできません。
複合 FIRST/LAST の明示的な補助キーに使い、その集約式・別名・SELECT 一覧の位置でソートすることは可能です。Cluster は公開 ROWID キーを拒否します。
この SELECT 形式は`ERR-02056`、定義は `Token = EXTENSION ORDER BY`の`ERR-02813`を返します。

### サンプルオブジェクトの削除 {#delete-example-objects}

```sql
DROP ROLLUP price_1h_ordered;
DROP ROLLUP price_1m_desc;
DROP ROLLUP price_1m_ordered;
DROP TABLE rollup_tab;
DROP TABLE raw_tab;
```
