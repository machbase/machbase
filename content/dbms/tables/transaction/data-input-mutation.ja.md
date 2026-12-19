---
type: dbms
title: TRANSACTION の条件付き更新・削除と一括入力
weight: 40
toc: true
description: 保留中の注文だけを出荷済みにし、変更件数を確認します。自己参照コピーと Append のバッチ境界も扱います。
nextstep: tables/transaction/query-analysis
aliases:
  - /dbms/rdb-table-usage/data-input-mutation/
  - /dbms/rdb-table-usage/sdk-append-scope/
  - /dbms-9.0/rdb-table-usage/data-input-mutation/
  - /dbms-9.0/rdb-table-usage/sdk-append-scope/
---

{{< dbms_since "v8.7.0" >}}

発送完了の要求が 2 回届いても注文 1001 を 1 回だけ変更するには、条件に現在の状態を含めます。初回は 1 行が `PENDING` から `SHIPPED` に変わり、同じ要求を再送すると条件に一致しなくなるため **0 行**です。
発送済みなのか注文自体が存在しないのかは、注文番号で再確認します。

| 操作 | 確認項目 |
|---|---|
| [状態変更と削除](#modeling-rdb-update-delete) | 変更前の状態、実際の影響行数、変更後の値 |
| [同じテーブルからコピー](#reference-self-rdb-insert-select) | 元データの範囲、新しいキー、格納先の列順 |
| [一括入力](#unsupported-rejected-rdb-append-api) | リクエスト単位、実際の反映範囲、失敗後に再開する行 |

<a id="modeling-rdb-update-delete"></a>

<a id="conditional-update-and-delete-ref"></a>

## 条件付き UPDATE と DELETE {#conditional-update-and-delete}

```sql
CREATE TRANSACTION TABLE ch8_mutation (
    order_id LONG PRIMARY KEY,
    amount   DECIMAL(18,2),
    status   VARCHAR(16),
    ordered  DATETIME
);
INSERT INTO ch8_mutation VALUES (
    1001, 19900.25, 'PENDING', TO_DATE('2026-01-01', 'YYYY-MM-DD'));
INSERT INTO ch8_mutation VALUES (
    1002, 29900.50, 'CANCELLED', TO_DATE('2026-01-02', 'YYYY-MM-DD'));

BEGIN;
UPDATE ch8_mutation SET status = 'SHIPPED'
 WHERE order_id = 1001 AND status = 'PENDING';
SELECT order_id, status FROM ch8_mutation ORDER BY order_id;
COMMIT;
```

1001 は SHIPPED、1002 は CANCELLED です。同じ UPDATE を再実行すると、PENDING ではないため影響行数は 0 です。
アプリケーションは SDK の影響行数を確認し、処理成功・処理済み・対象なしなどを業務規則に合わせて区別する必要があります。

次の削除も、対象件数を確認してからトランザクション内で実行します。

```sql
BEGIN;
SELECT COUNT(*) AS delete_candidates FROM ch8_mutation WHERE status = 'CANCELLED';
DELETE FROM ch8_mutation WHERE status = 'CANCELLED';
SELECT order_id, amount, status FROM ch8_mutation ORDER BY order_id;
COMMIT;
```

対象は 1 行で、削除後は 1001 の 1 行だけが残ります。WHERE がない UPDATE と DELETE はすべての行が対象です。運用中は事前の SELECT と実際の変更の間に別のセッションがデータを変更する場合があります。
事前の件数だけで成功したと判断しないでください。

<a id="reference-self-rdb-insert-select"></a>

<a id="update-a-primary-key-ref"></a>

### 主キーを変更する {#update-a-primary-key}

通常の UPDATE で主キーを変更できます。新しいキーにも非 NULL と一意性の制約が適用されます。結果は変更後が (1, 4, 10)、部分ロールバック後が (1, 2, 10) です。

```sql
CREATE TRANSACTION TABLE tx_key_lab (a INTEGER, b INTEGER, qty INTEGER, PRIMARY KEY (b, a));
INSERT INTO tx_key_lab VALUES (1, 2, 10);
BEGIN;
SAVEPOINT before_key_change;
UPDATE tx_key_lab SET b = 4 WHERE b = 2 AND a = 1;
SELECT a, b, qty FROM tx_key_lab;
ROLLBACK TO before_key_change;
RELEASE before_key_change;
COMMIT;
SELECT a, b, qty FROM tx_key_lab;
DROP TABLE tx_key_lab;
```

## INSERT SELECT と自己参照 {#insert-select-and-self-reference}

```sql
CREATE TRANSACTION TABLE ch8_archive (
    order_id LONG PRIMARY KEY,
    amount   DECIMAL(18,2),
    status   VARCHAR(16),
    ordered  DATETIME
);
INSERT INTO ch8_archive(order_id, amount, status, ordered)
SELECT order_id, amount, status, ordered FROM ch8_mutation
 WHERE ordered < TO_DATE('2026-02-01', 'YYYY-MM-DD');

INSERT INTO ch8_mutation(order_id, amount, status, ordered)
SELECT order_id + 10000, amount, status, ordered FROM ch8_mutation
 WHERE order_id = 1001;

SELECT order_id FROM ch8_archive ORDER BY order_id;
SELECT order_id FROM ch8_mutation ORDER BY order_id;
```

アーカイブには 1001、元テーブルには 1001・11001 があります。自身のテーブルから読んだ結果を再挿入しても、この例では新しい行を無限に再入力することはありません。
ただし、キーを変えずにコピーすると一意性違反が起こり得ます。出力先の列数と型を合わせ、コピー範囲を再実行可能な単位に分けてください。

通常の制約エラーと接続障害を同じ失敗として扱わないでください。文の失敗は BEGIN 全体を自動的にロールバックせず、コミット応答を失った場合は反映の有無を再検索する必要があります。 [トランザクション](/ja/dbms/tables/transaction/transaction/)で処理境界を説明します。

```sql
DROP TABLE ch8_archive;
DROP TABLE ch8_mutation;
```

<a id="unsupported-rejected-rdb-append-api"></a>
<a id="support-scope-rdb-sdk"></a>

<a id="bulk-ingestion-and-batch-boundaries-ref"></a>

## 大量取り込みとバッチ境界 {#bulk-ingestion-and-batch-boundaries}

CSV を SQL で入力する場合は、[VALIDATE INSERT](/ja/dbms/sql/syntax/validate/) で先に格納先の列の制約まで確認してください。
[空フィールドの扱い](/ja/dbms/files/read/formats/csv/#empty-load)と[エラー行を除外して入力する](/ja/dbms/ingestion/validate-load/)で行が欠落した原因を切り分けられます。

TRANSACTION でも Append API を使用できます。以前のファイル名やリンクに reject や unsupported という表記が残っていても、過去の動作を指す場合があります。
言語別の API は現在の [SDK の対応範囲](/ja/dbms/connect/sdk-support-scope/#support-scope-sdk-append)を確認して選んでください。

| 取り込み方式 | 確認基準 |
|---|---|
| SQL INSERT と準備済みの文の実行 | 文ごとのエラーと明示的トランザクション境界 |
| ドライバーのバッチ | 実際の送信単位、部分成功、自動コミット |
| Append | SDK バッファ・サーバーバッチの境界、エラーコールバック・戻り値 |
| machloader | マッピングと失敗行、処理区間の記録 |

ほかにアクティブなトランザクションがない場合、SQLCLI の SQLAppendBatch はサーバーの 1 バッチを 1 トランザクションとして処理します。
この場合、制約エラーが起きると失敗したサーバーバッチ全体がロールバックされます。SDK の論理バッチと範囲が一致するとは限りません。複数回の flush や Appender の開始から終了までが 1 つの不可分な操作になる保証はありません。

AUTO_INCREMENT と DECIMAL の取り込みでは、[SQLCLI と ODBC](/ja/dbms/connect/cli-odbc/)の専用規則も確認してください。
Append プロトコルの到着時刻フィールドが、TRANSACTION に LOG の自動時間列を作るわけではありません。

導入前に正常行に重複キーと NULL 違反の行を混ぜ、成功件数、失敗件数、格納結果を確認してください。ネットワークエラー後の再送では、すでにコミット済みのデータを重複して処理する可能性も考慮します。
