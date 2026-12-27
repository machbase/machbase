---
type: dbms
title: COMMIT・ROLLBACK と DDL の適用範囲
weight: 90
toc: true
description: 数量変更をまとめて確定または取り消し、SAVEPOINT、文のエラー、DDL 直前の暗黙コミット、TRUNCATE の違いを確認します。
nextstep: tables/transaction/locking-conflict-timeout
aliases:
  - /dbms/rdb-table-usage/transaction/
  - /dbms-9.0/rdb-table-usage/transaction/
---

{{< dbms_since "v8.7.0" >}}

部品の数量を 2 回変更する途中で 2 番目の文が失敗しました。先の変更まで取り消すには同じ接続で `ROLLBACK` を実行します。すでにコミットされた変更は取り消せないので、失敗した文と実行順序を合わせて確認してください。

{{< dbms-path "2 つの数量をまとめて変更" "BEGIN" "2 行を更新" "変更件数を確認" "COMMIT または ROLLBACK" >}}

| 確認する状況 | 実習 |
|---|---|
| 両方の変更を取り消しまたは確定 | 下の `ch8_tx` で 10 と 20 を 7 と 23 に変更 |
| 一部の変更だけ取り消す | [SAVEPOINT](#transaction-savepoints) 以後のテスト変更だけを元に戻す |
| 重複キーエラー | [文の失敗と全体の取り消し](#statement-errors-and-rollback-ref)を区別 |
| 全行削除 | [TRUNCATE のバージョン別の違い](#truncate-and-rollback-ref)を確認 |
| 9.0 で DDL が失敗したのにそれ以前の行が残る | [失敗段階ごとの対応](#ddl-outcome)で先行コミットの有無を確認 |

**Standard Edition** の独立した実習環境を使ってください。9.0 では対象の DDL を実行すると、それ以前の変更が先に確定します。
[DDL 実習](#ddl90)は基本の数量変更の例を終えてから新しい接続で行ってください。

<a id="design-transaction-rdb"></a>

<a id="run-a-transaction-ref"></a>

## トランザクションの実行 {#run-a-transaction}

{{< sql_syntax name="transaction" >}}

1 番の数量から 3 を引き、2 番の数量に 3 を加えます。まず全体を取り消し、その後で同じ変更をやり直して確定します。実習中は接続を切り替えたり、新しいテーブルを作成したりしないでください。

```sql
CREATE TRANSACTION TABLE ch8_tx (
    item_id LONG PRIMARY KEY,
    qty     INTEGER NOT NULL
);
INSERT INTO ch8_tx VALUES (1, 10);
INSERT INTO ch8_tx VALUES (2, 20);

BEGIN;
UPDATE ch8_tx SET qty = qty - 3 WHERE item_id = 1 AND qty >= 3;
UPDATE ch8_tx SET qty = qty + 3 WHERE item_id = 2;
SELECT item_id, qty FROM ch8_tx ORDER BY item_id;
ROLLBACK;

SELECT item_id, qty FROM ch8_tx ORDER BY item_id;
```

トランザクション内では 7 と 23、ROLLBACK 後は 10 と 20 が表示されます。アプリケーションは 2 つの UPDATE がそれぞれ期待した 1 行を処理したことを確認する必要があります。
条件不一致で更新が 0 行でも SQL エラーではないため、DB が業務処理の失敗を自動判断することはできません。

次は同じ変更を確定する通常の実習です。

```sql
BEGIN;
UPDATE ch8_tx SET qty = qty - 3 WHERE item_id = 1 AND qty >= 3;
UPDATE ch8_tx SET qty = qty + 3 WHERE item_id = 2;
COMMIT;
SELECT item_id, qty FROM ch8_tx ORDER BY item_id;
```

確定後の値は 7・23 です。明示的なトランザクションは同じ接続で BEGIN を実行して開始します。明示的なトランザクションがなければ、TRANSACTION の DML は文単位で処理されます。
ドライバーの自動コミット・トランザクション API は別途確認してください。

| 段階 | 1 番の数量 | 2 番の数量 | 確認内容 |
|---|---|---|---|
| 開始 | 10 | 20 | 2 行の合計は 30 |
| 両方の変更直後 | 7 | 23 | 同じ接続では未確定の値を確認可能 |
| `ROLLBACK` 後 | 10 | 20 | 両方の変更をまとめて取り消し |
| 再度変更して `COMMIT` | 7 | 23 | 両方の変更をまとめて確定 |

## セーブポイントまで変更を取り消す {#transaction-savepoints}

{{< dbms_since "v9.0.0" >}}

```bnf
savepoint_stmt ::= 'SAVEPOINT' name
rollback_to_stmt ::= 'ROLLBACK' 'TO' [ 'SAVEPOINT' ] name
release_stmt ::= 'RELEASE' [ 'SAVEPOINT' ] name
```

Standard Edition では、同じ接続で明示的に `BEGIN` を実行してから `SAVEPOINT name` を使います。 `ROLLBACK TO [SAVEPOINT] name` は後続の変更を取り消し、対象のセーブポイントを残して後続のセーブポイントを削除します。 `RELEASE [SAVEPOINT] name` は対象と後続のセーブポイントを解放します。
トランザクションは続きます。同名の場合は最も新しいセーブポイントを使います。それを解放すると以前の同名のセーブポイントを参照できます。 `COMMIT` または全体の `ROLLBACK` ですべてのセーブポイントが消えます。

セーブポイントコマンドの前にカーソルと APPEND を閉じてください。ユーザーセーブポイントが有効な間は DDL が変更前に拒否されます。 `BEGIN`、`COMMIT`、全体の `ROLLBACK` の前にも TRANSACTION APPEND を閉じてください。

```sql
CREATE TRANSACTION TABLE tx_savepoint_lab (id INTEGER PRIMARY KEY, qty INTEGER);
BEGIN;
INSERT INTO tx_savepoint_lab VALUES (1, 10);
SAVEPOINT before_trial;
UPDATE tx_savepoint_lab SET qty = 99 WHERE id = 1;
INSERT INTO tx_savepoint_lab VALUES (2, 20);
ROLLBACK TO SAVEPOINT before_trial;
RELEASE SAVEPOINT before_trial;
COMMIT;
SELECT id, qty FROM tx_savepoint_lab ORDER BY id;
DROP TABLE tx_savepoint_lab;
```

結果は (1, 10) の 1 行です。

セーブポイント前に挿入した行は残り、その後の 99 への変更と 2 番の行の追加だけが取り消されます。`RELEASE SAVEPOINT` はセーブポイントを解放します。
変更を確定するのは最後の `COMMIT` です。

<a id="statement-errors-and-rollback-ref"></a>

## 文のエラーとロールバック {#statement-errors-and-rollback}

最初の実習で作った `ch8_tx` を引き続き使います。開始時の数量が 7 と 23 であることを確認してください。

次はエラー処理を学ぶための流れです。重複 INSERT は意図的に失敗します。SQL 実行ツールがエラーで停止した場合は、必ず同じ接続で ROLLBACK まで実行してください。

```sql
BEGIN;
UPDATE ch8_tx SET qty = 100 WHERE item_id = 1;
```

```sql
-- item_id の重複により失敗
INSERT INTO ch8_tx VALUES (1, 999);
```

```sql
SELECT item_id, qty FROM ch8_tx ORDER BY item_id;
ROLLBACK;
SELECT item_id, qty FROM ch8_tx ORDER BY item_id;
```

最初の検索結果は 100・23、ROLLBACK 後は 7・23 です。通常の制約エラーで失敗した文が取り消されても、先に成功した文はトランザクション内に残ります。
業務全体を取り消すには、アプリケーションが ROLLBACK を選ぶ必要があります。すべてのエラー後に続行できるわけではありません。復旧処理でロールバック専用状態になった場合は、ROLLBACK で終了する必要があります。

### 検索キャンセル後のトランザクション復旧 {#cancel-recovery}

{{< dbms-path "キャンセル後の復旧" "呼び出しの終了確認" "結果を閉じる" "必要なロールバック" "新しいカーソルで再検索" >}}

元の呼び出しが終わるまで接続を維持します。`ERR-03027` は実行のキャンセルです。明示的トランザクション中の読み取りが中断されると、接続が維持されていても復旧が必要な場合があります。

| 診断 | 復旧 |
|---|---|
| `ERR-02365` | カーソルを閉じ、全体または既存のセーブポイントまでロールバック。復旧前は通常の SQL と COMMIT は失敗 |
| `ERR-02366` | 後処理の失敗時は結果を閉じて全体を `ROLLBACK`。繰り返す場合は接続を破棄してログを確認 |
| `ERR-02367` | 無効なカーソルの FETCH を止め、復旧後に SELECT を再実行 |

検索前に `SAVEPOINT BEFORE_ANALYSIS` を作成していれば、`ERR-02365` の後に同じ接続で `ROLLBACK TO SAVEPOINT BEFORE_ANALYSIS` を実行します。それ以前の変更を確認してからコミットを判断します。

<a id="truncate-and-rollback-ref"></a>

## TRUNCATE とロールバック {#truncate-and-rollback}

{{< callout type="warning" >}}
以下のコードは `ch8_tx` の**全行を削除**します。9.0 では `ROLLBACK` 後も空のままです。取り消す必要があれば `DELETE` を使い、トランザクションが終わるまで対象の DDL を実行しないでください。
{{< /callout >}}

```sql
BEGIN;
TRUNCATE TABLE ch8_tx;
SELECT COUNT(*) AS during_truncate FROM ch8_tx;
ROLLBACK;
SELECT COUNT(*) AS after_rollback FROM ch8_tx;
```

{{< dbms_version_status "changed" "v9.0.0" >}}

| サーバー | `TRUNCATE` 直後 | `ROLLBACK` 後 | 理由 |
|---|---|---|---|
| 9.0 | 0 行 | 0 行 | TRANSACTION テーブルの全行削除が確定 |
| 8.7 | 0 行 | 2 行 | 明示的なトランザクション内なら全行削除を取り消し可能 |

この比較は TRANSACTION テーブルだけが対象です。[LOG](/ja/dbms/tables/log/) と [TAG](/ja/dbms/tables/tag/) の削除範囲はそれぞれ確認してください。
下の [DELETE と TRUNCATE の比較](#ddl-lab)で取り消せる削除を確認できます。

[移行ガイド](/ja/dbms/reference/support-scope-constraints/compatibility-version/#upgrade90)

## トランザクション中の DDL {#ddl90}

{{< dbms_version_status "changed" "v9.0.0" >}}

> **注意** 対象の DDL を実行する前に、それ以前の変更がコミットされます。DDL が失敗しても、コミット済みの行は ROLLBACK では取り消せません。

{{< dbms-figure "transaction" >}}

図の A は下の `doc90_tx` の 1 番の行、B は 2 番の行です。2 行の入力の間に `doc90_event` を作成します。手順を切り替えて確認するには [DDL 前後に値が見える時点](/ja/dbms/architecture/visibility/)を参照してください。

Standard Edition の新しい接続で未使用のテーブル名を使います。最初の INSERT 直後と CREATE 直後に別の接続から `doc90_tx` を確認します。最初の行は CREATE 後に見えます。

```sql
CREATE TRANSACTION TABLE doc90_tx (id INTEGER PRIMARY KEY, v INTEGER);
BEGIN;
INSERT INTO doc90_tx VALUES (1, 10);
CREATE LOG TABLE doc90_event (id INTEGER);
INSERT INTO doc90_tx VALUES (2, 20);
ROLLBACK;
SELECT * FROM doc90_tx ORDER BY id;
SELECT COUNT(*) FROM doc90_event;
```

最初の結果には `(1, 10)` だけが残り、新しいテーブルは 0 行です。DDL は確定し、同じ BEGIN 内で次の変更を続けられます。最後の ROLLBACK は 2 番目の INSERT だけを取り消します。

### テーブルがすでに存在する場合 {#when-the-table-already-exists}

同じ接続で続けます。意図的に発生させる `ERR-02024` の後も残りの文を実行します。

```sql
BEGIN;
INSERT INTO doc90_tx VALUES (3, 30);
CREATE LOG TABLE doc90_event (id INTEGER);
ROLLBACK;
SELECT * FROM doc90_tx ORDER BY id;
```

今回は 1 番と 3 番が残ります。再試行の前に別の接続でデータとスキーマを確認します。

```sql
DROP TABLE doc90_event;
DROP TABLE doc90_tx;
```

### コミット前の拒否と復旧 {#rejection-before-commit-and-recovery}

有効な SAVEPOINT（2857）、開いたカーソル（2858）、APPEND（2859）で拒否された場合は先行コミットが発生しません。セーブポイントを解放し、カーソルと APPEND を閉じてから続行するかを決めます。
トランザクションの再開に失敗した場合（2860）は接続をプールから除外し、新たな接続で結果を確認します。

[移行ガイド](/ja/dbms/reference/support-scope-constraints/compatibility-version/#upgrade90)

ROLLBACK TO SAVEPOINT はセーブポイントを維持します。ほかのセーブポイントもすべて RELEASE して DDL を実行すると、先行する変更が直ちにコミットされます。
破棄するには先に全体を ROLLBACK してください。文を準備しただけでは結果カーソルは開きません。JDBC ResultSet は最後まで読むか閉じ、APPEND は Flush 後も Close を呼び出してください。

### 失敗した段階に応じた再試行 {#ddl-outcome}

同じ接続で `DETAILED_ERRORS` を有効にし、失敗した呼び出しの診断を確認します。重複作成エラーの末尾には次の情報が付く場合があります。

```text
[IMPLICIT_COMMIT=completed DDL_COMPLETED=false TRANSACTION_RESUMED=true]
```

先行変更は確定し、DDL 自体は失敗し、トランザクションは再開しました。項目がない場合はコミットの有無を推測しないでください。

| 失敗の段階 | 先行 DML と対処 |
|---|---|
| 文数・構文の検査 | 未コミット。SQL を修正するかロールバック |
| SAVEPOINT, cursor, APPEND | 未コミット。リソースを解放してから再試行 |
| 先行 COMMIT 失敗 | DDL は未開始。コミット結果を確認 |
| 重複、オブジェクトなし、権限のエラー | 実行段階なら先行する変更はコミット済み。DDL だけを再試行 |
| ロック待ち時間切れ・取り消し | 先行コミットは維持。行とオブジェクトを確認 |
| 応答前の切断 | 再接続して両方を確認 |

DDL 後は新しいストレージトランザクションで処理を続けます。BEGIN の基準時刻が同じでも、ロックや読み取りスナップショットは変わる場合があります。
2 行の NOW() が同じでも同じコミットに属するとは限りません。FETCH、カーソルの終了、準備済みの文の解放だけでは先行コミットは発生しません。

### SAVEPOINT, DELETE, TRUNCATE {#ddl-lab}

この実習では `DETAILED_ERRORS` と `TIMEZONE` を変更します。業務リクエストを処理していない実習用接続を使い、実習後はセッションを閉じるか元の設定に戻してください。

| 確認するケース | ロールバック後に残る行 |
|---|---|
| テーブル作成が成功 | 1 番は残り、後から挿入した 2 番は取り消し |
| 同名で再作成 | 先行コミット済みなので 3 番も残る |
| SQL 構文エラー | コミット前に拒否されたため 4 番を取り消し |
| タイムゾーンの変更またはセーブポイントがある状態での `TRUNCATE` | それぞれ 5 番、6 番を取り消し |
| `DELETE` 後にロールバック | 1 番と 3 番が残る |
| 既存のテーブルに `CREATE TABLE IF NOT EXISTS` を実行 | 9 番が確定 |
| `TRUNCATE` の後で 8 番を入力してロールバック | それ以前の行は削除され、8 番も取り消されて 0 行 |

**同じ Standard Edition の DB に独立した接続を 2 つ開いてください。** 前の実習を終えてから新しい環境で `MB90_D49` と `MB90_N49` という名前のテーブルがないことを確認します。

| 接続 | 作業 | 注意点 |
|---|---|---|
| A | テーブル作成、行の入力と取り消し | 以下の A と記した手順は同じ接続で続けます。 |
| B | ほかの接続で確定した内容だけを照会 | 明示的に `BEGIN` せずにクエリを毎回終え、結果セットを閉じます。 |

接続が 1 つしかなければ B の 2 組のクエリを省略してください。A で B のクエリを実行すると自分の未確定の変更も見えるため、想定した行数と異なります。

**A で 1 番の行を入力**

```sql
CREATE TRANSACTION TABLE MB90_D49 (
    id INTEGER PRIMARY KEY,
    v INTEGER
);
BEGIN;
INSERT INTO MB90_D49 VALUES (1, 10);
```

**B で最初の照会** · 1 番の行がまだコミットされていないため結果は 0 行です。

```sql
SELECT id, v FROM MB90_D49 ORDER BY id;
```

**A でテーブル作成後、2 番の行を入力**

```sql
CREATE TABLE MB90_N49 (id INTEGER);
INSERT INTO MB90_D49 VALUES (2, 20);
```

**B で 2 回目の照会** · 1 番の行と新しい空のテーブルが見えます。2 番の行はまだ A だけに見えます。

```sql
SELECT id, v FROM MB90_D49 ORDER BY id;
SELECT COUNT(*) FROM MB90_N49;
```

**A で 2 番の行を取り消し** · ここからは A だけを使います。

```sql
ROLLBACK;
SELECT id, v FROM MB90_D49 ORDER BY id;
SELECT COUNT(*) FROM MB90_N49;
```

A にも 1 番の行と新しい空のテーブルが残っています。

#### DDL の失敗箇所と結果の違い {#how-the-ddl-failure-stage-affects-the-result}

次の 2 つの例はそれぞれ **1 文ずつ**実行します。エラーで実行が止まるツールでは、同じ接続で直後の `ROLLBACK` から続けてください。

**テーブル名の重複** · 3 番の行を入力し、すでに存在する `MB90_N49` を再度作成します。

```sql
ALTER SESSION SET DETAILED_ERRORS = ON;
BEGIN;
INSERT INTO MB90_D49 VALUES (3, 30);
CREATE TABLE MB90_N49 (id INTEGER);
```

`ERR-02024` が想定されます。構文検査を通過し、先行コミットまで完了しているため、次の `ROLLBACK` を実行しても 1 番と 3 番の行が残ります。

```sql
ROLLBACK;
SELECT id FROM MB90_D49 ORDER BY id;
```

**構文エラー** · 4 番の行を追加してから、列一覧の末尾にカンマを残した作成文を単独で実行します。

```sql
BEGIN;
INSERT INTO MB90_D49 VALUES (4, 40);
```

```sql
CREATE TABLE MB90_INVALID49 (id INTEGER, );
```

ここでは `ERR-02010` が想定されます。まだ先行コミットの前です。下の 2 文を実行すると 4 番は取り消され、1 番と 3 番だけが表示されます。

```sql
ROLLBACK;
SELECT id FROM MB90_D49 ORDER BY id;
```

#### セッション設定と開いた保存点 {#session-settings-and-open-savepoints}

タイムゾーンだけを変更しても 5 番の行はコミットされません。6 番の行を追加してセーブポイントを作成した後に `TRUNCATE` を実行すると `ERR-02857` で拒否されます。
エラー後も同じ接続でセーブポイントの解放と全体のロールバックを完了します。両方とも全体をロールバックした後に残るのは 1 番と 3 番だけです。

```sql
BEGIN;
INSERT INTO MB90_D49 VALUES (5, 50);
ALTER SESSION SET TIMEZONE = 'UTC';
ROLLBACK;
SELECT id FROM MB90_D49 ORDER BY id;
BEGIN;
INSERT INTO MB90_D49 VALUES (6, 60);
SAVEPOINT s1;
TRUNCATE TABLE MB90_D49;
ROLLBACK TO SAVEPOINT s1;
RELEASE SAVEPOINT s1;
ROLLBACK;
SELECT id FROM MB90_D49 ORDER BY id;
```

#### DELETE、条件付き作成、TRUNCATE の確認 {#test-delete-conditional-creation-and-truncate}

DELETE 直後は 0 行、ロールバック後は 2 行です。`IF NOT EXISTS` で新しいオブジェクトを作成しなくても 9 番の行は確定します。
TRUNCATE 後は最後の INSERT だけが取り消されるため、0 行です。

```sql
BEGIN;
DELETE FROM MB90_D49;
SELECT COUNT(*) FROM MB90_D49;
ROLLBACK;
SELECT COUNT(*) FROM MB90_D49;
BEGIN;
INSERT INTO MB90_D49 VALUES (9, 90);
CREATE TABLE IF NOT EXISTS MB90_N49 (id INTEGER);
ROLLBACK;
SELECT id FROM MB90_D49 ORDER BY id;
BEGIN;
INSERT INTO MB90_D49 VALUES (7, 70);
TRUNCATE TABLE MB90_D49;
INSERT INTO MB90_D49 VALUES (8, 80);
ROLLBACK;
SELECT COUNT(*) FROM MB90_D49;
ALTER SESSION SET DETAILED_ERRORS = OFF;
DROP TABLE MB90_N49;
DROP TABLE MB90_D49;
```

### DDL 前後の基準時刻 {#reference-time-across-ddl}

```sql
BEGIN;
SELECT NOW() AS tx_start, STATEMENT_TIMESTAMP() AS stmt_start;
CREATE TABLE MB90_clock49 (
    id INTEGER PRIMARY KEY,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO MB90_clock49(id) VALUES (1);
SELECT created_at = NOW() AS same_start,
       NOW() = TRANSACTION_TIMESTAMP() AS same_tx
FROM MB90_clock49;
ROLLBACK;
SELECT COUNT(*) FROM MB90_clock49;
DROP TABLE MB90_clock49;
```

どちらの比較も真です。後続処理は同じ BEGIN の開始時刻を使います。最後の ROLLBACK は入力だけを取り消すため、テーブルは残り、行数は 0 です。
明示的なブロックは COMMIT または ROLLBACK で終了してください。

### 書き込み範囲と復旧順序 {#write-scope-and-recovery-sequence}

Standard Edition の明示的なトランザクション内では、LOG への入力は 2387、TAG、LOOKUP、VOLATILE への書き込みは 2388 で拒否される場合があります。
スキーマ変更が許可されることと、行の変更をトランザクションで扱えることは別です。

取り消しや切断後は機密値を除きエラー番号と診断を保存します。別の接続でキーから行を検索し、テーブル、列、索引、権限を確認します。Cluster では別 Broker でも確認しますがノードごとの COMMIT は不要です。未反映の手順から再開します。

<a id="transaction-scope-by-table-type-ref"></a>

## テーブルタイプ別のトランザクション範囲 {#transaction-scope-by-table-type}

TRANSACTION テーブルでトランザクションを実行中でも、LOG、TAG、LOOKUP、VOLATILE の照会や異種テーブル間の結合は可能です。
ただし、これらのテーブルへの書き込みを同じトランザクションには含められません。照会が可能でも、TRANSACTION と同じスナップショットやロールバックの保証は受けられません。
元データの収集と業務状態変更との整合性は別に設計してください。

明示的な `BEGIN` では最初にデータへアクセスした時点で `REPEATABLE READ` のスナップショットを固定します。同じトランザクション内の TRANSACTION テーブルは読み取り時点を共有し、自分の変更も照会できます。
セーブポイントまでロールバックしても読み取り時点は変わりません。[ロックと再試行](/ja/dbms/tables/transaction/locking-conflict-timeout/)の 2 接続の実習で確認します。

<a id="multi-table-commits-and-failures-ref"></a>

## 複数テーブルのコミットと障害 {#multi-table-commits-and-failures}

複数の TRANSACTION テーブルの変更は、同じ接続で 1 つのトランザクションとしてコミットまたはロールバックします。コミット応答を受信できなければ、新しい接続で業務キーによる結果確認を済ませてから再試行してください。

<a id="cursors-and-transaction-completion-ref"></a>

## カーソルとトランザクション終了 {#cursors-and-transaction-completion}

開いている TRANSACTION カーソルがある場合、COMMIT・ROLLBACK が Resource busy で失敗することがあります。SDK の結果セット・ステートメントを終了してから、終了文を再実行してください。
接続終了時に未コミット変更はロールバックされますが、接続を失う前にサーバーですでにコミットされたかどうかは、クライアントが別途確認する必要があります。

最初の実習用接続に戻り、開いているトランザクションがないことを確認して `ch8_tx` を削除してください。

```sql
DROP TABLE ch8_tx;
```

BEGIN 内で外部 API 呼び出しや長い計算を待たないでください。トランザクションを短く保ち、失敗時に再実行するのか、先に結果を確認するのかを区別すると、運用中の判断が明確になります。
