---
type: dbms
title: LOOKUP の入力・更新・削除と重複キー
weight: 40
toc: true
description: コードの登録、状態変更、重複時の更新を実習し、Append のポリシーと TABLE_REFRESH を使う場面を確認します。
nextstep: tables/lookup/query-analysis
aliases:
  - /dbms/lookup-table-usage/data-input-mutation/
  - /dbms-9.0/lookup-table-usage/data-input-mutation/
---

{{< dbms_since >}}

`TEMP` と `PRESS` の 2 つのコードを登録します。`TEMP` を一時的に無効にした後、同じキーを再入力して名前と状態を更新し、`PRESS` だけを削除します。

| 段階 | 確認する状態 |
|---|---|
| 初回登録 | 両方のコードが `ACTIVE` |
| [UPDATE](#update-lookup-basic) | `TEMP` だけが `INACTIVE` |
| [同じキーで更新](#upsert-lookup) | `TEMP` の名前は `Temperature sensor`、状態は `ACTIVE` |
| [キーで削除](#original-85-deleting-data) | `PRESS` が消え、`TEMP` だけが残る |

計測履歴に手を加えずに、次のクエリから表示名を変更したいときに使えます。

<a id="original-85-inserting-data"></a>

## サンプルテーブルの準備 {#prepare-the-example-table}

次の例は、最後のクリーンアップ文まで順に実行できます。

<a id="insert-lookup-basic"></a>

```sql
CREATE LOOKUP TABLE ch9_mutation (
    code       VARCHAR(32) PRIMARY KEY,
    label      VARCHAR(64),
    status     VARCHAR(16),
    updated_at DATETIME
);

INSERT INTO ch9_mutation VALUES ('TEMP', 'Temperature', 'ACTIVE', NOW);
INSERT INTO ch9_mutation VALUES ('PRESS', 'Pressure', 'ACTIVE', NOW);
```

SEQUENCE キーが必要なら、[SEQUENCE](/ja/dbms/tables/lookup/sequence-column/)を参照してください。

<a id="update-lookup-basic"></a>

## UPDATE {#update}

単一行の変更は PRIMARY KEY 条件で処理します。

```sql
UPDATE ch9_mutation
SET status = 'INACTIVE',
    updated_at = NOW
WHERE code = 'TEMP';
```

複数行を変更する場合は、先に同じ`WHERE`句で対象を検索します。単一行の変更には、対象が明確でインデックスを使用できる`PRIMARY KEY`条件を推奨します。

PRIMARY KEY 列自体は UPDATE できません。キーを変更するには、既存行を削除し、新しいキーで再入力します。2 文を TRANSACTION テーブルのように 1 つのトランザクションにまとめられないため、途中で失敗した場合の対応と参照元データの変更手順も設計します。

<a id="upsert-lookup"></a>

## 重複キーの処理 {#duplicate-key-handling}

SQL INSERT のキー重複時に更新が必要なら、`ON DUPLICATE KEY UPDATE`を使用します。

```sql
INSERT INTO ch9_mutation
VALUES ('TEMP', 'Temperature sensor', 'ACTIVE', NOW)
ON DUPLICATE KEY UPDATE SET label = 'Temperature sensor', status = 'ACTIVE', updated_at = NOW;
```

Append で同じ主キーを送信すると、`LOOKUP_APPEND_UPDATE_ON_DUPKEY` の設定によっては既存行を更新できます。SQL の重複キー構文とは別の設定なので、利用中のサーバーで値を確認してください。

```sql
SELECT name, value
FROM v$property
WHERE name = 'LOOKUP_APPEND_UPDATE_ON_DUPKEY';
```

<a id="refresh-lookup-table"></a>

## TABLE_REFRESH {#table_refresh}

永続保存された LOOKUP の内容を、実行中のメモリテーブルへ再反映する必要がある場合は、`TABLE_REFRESH`を実行します。

```sql
EXEC TABLE_REFRESH(ch9_mutation);
```

通常の SQL で値を変更するたびに実行する必要はありません。対象は現在のデータベースの LOOKUP テーブルで、読み取り専用データベースでは実行できません。
テーブル名、権限、エラーは [TABLE_REFRESH の構文](/ja/dbms/sql/syntax/execute-procedure-syntax/#table-refresh)を、クラスタの運用手順は[運用とライフサイクル](/ja/dbms/tables/lookup/operations-lifecycle/)を参照してください。

<a id="original-85-deleting-data"></a>

## LOOKUP データの削除 {#delete-lookup-data}

単一行の削除には PRIMARY KEY 条件を使用します。

```sql
DELETE FROM ch9_mutation
WHERE code = 'PRESS';
```

一般条件式を使用すると、条件に一致するすべての行を削除します。全行を削除する場合は WHERE 句を省略します。

```sql
DELETE FROM ch9_mutation;
DROP TABLE ch9_mutation;
```

<a id="mutation-lookup-checklist"></a>

## 変更操作のチェックリスト {#modification-checklist}

- 単一行の変更には PRIMARY KEY 条件を使用します。
- 一般条件式で一括変更する前に、同じ条件で対象範囲を検索します。
- 全行の削除前に、バックアップまたは再入力できる元データを確認します。
- PRIMARY KEY 値の変更は、DELETE 後の INSERT で処理します。
- Append の重複キー処理では、`LOOKUP_APPEND_UPDATE_ON_DUPKEY`設定を確認します。
- ディスク上の LOOKUP の内容をメモリに再反映するときだけ `EXEC TABLE_REFRESH(table_name)` を使います。
