---
type: dbms
title: VOLATILE のメモリ・キー・空の結果を診断する
weight: 80
toc: true
description: 再起動後の空のキャッシュと、メモリ不足、JSON 列やキー条件のエラーを区別し、元データから状態を復旧します。
nextstep: tables/volatile/operations-lifecycle
aliases:
  - /dbms/volatile-table-usage/constraints-errors-troubleshooting/
  - /dbms-9.0/volatile-table-usage/constraints-errors-troubleshooting/
---

{{< dbms_since >}}

テーブルを照会できても行がなくなっていれば、まずサーバーが再起動されたかを確認してください。初期ロードが終わっても一部の機器だけがなければ、メモリ上限とキーの重複を確認します。

| 症状 | 最初の確認箇所 |
|---|---|
| 全体が 0 行 | [再起動履歴と元データのロード](#error-volatile-restart-loss) |
| 一部だけロードされた | [メモリ使用量と共有上限](#error-volatile-memory) |
| 同じ機器の再入力または条件付き更新が拒否される | [主キーの条件](#error-volatile-primary-key) |
| JSON 列の宣言に失敗 | [対応する型](#limitations-volatile)と [LOOKUP の JSON](/ja/dbms/tables/lookup/json-column-query/) |

<a id="limitations-volatile"></a>

## 制約 {#limitations}

VOLATILE テーブルでは、次の制約を考慮してください。

| 項目 | 制約 |
|------|------|
| 保存場所 | メモリ |
| 再起動後のデータ | 消失 |
| バックアップ・マウント | 非対応 |
| JSON 列 | 非対応 |
| PRIMARY KEY | 省略可能、最大 1 つ |
| UPDATE | `PRIMARY KEY = 値` の条件が必須 |
| DELETE | 条件付き削除は `PRIMARY KEY = 値` だけに対応。条件を省略すると全行削除 |
| メモリ上限 | VOLATILE と LOOKUP テーブル全体のメモリ上限が適用される |

```sql
-- VOLATILE テーブルは JSON 列に非対応のため失敗します。
CREATE VOLATILE TABLE ch10_err_json (
    session_id VARCHAR(64) PRIMARY KEY,
    payload    JSON
);
```

可変の属性が必要なら、よく照会する値を通常の列に分けます。機器別の設定は [LOOKUP の JSON 列](/ja/dbms/tables/lookup/json-column-query/)、観測ごとに異なる JSON の原文は [TAG](/ja/dbms/tables/tag/)、変更の多い業務文書は [TRANSACTION](/ja/dbms/tables/transaction/) を検討してください。

<a id="error-volatile-memory"></a>

## メモリ不足 {#insufficient-memory}

VOLATILE テーブルのデータとインデックスはメモリを使用します。行数の増加や多数のインデックスによって、メモリ上限に達する場合があります。

診断は次の順序で行います。次の実習テーブルは、このページの最後で削除します。

```sql
-- 診断例の実習テーブルです。
CREATE VOLATILE TABLE ch10_diag (
    device_id VARCHAR(64) PRIMARY KEY,
    value     DOUBLE
);
INSERT INTO ch10_diag VALUES ('DEV-01', 10.0);

-- 1. 対象テーブルの行数を確認します。
SELECT COUNT(*) FROM ch10_diag;
```

```sql
-- 2. VOLATILE テーブル全体のメモリ使用量を確認します。
SELECT *
FROM V$STORAGE_DC_VOLATILE_TABLE;
```

必要に応じて、設定の`VOLATILE_TABLESPACE_MEMORY_MAX_SIZE`を確認します。

```sql
SELECT NAME, VALUE
FROM V$PROPERTY
WHERE NAME = 'VOLATILE_TABLESPACE_MEMORY_MAX_SIZE';
```

対処方法は次のとおりです。

- 不要な行を削除します。
- キャッシュの保持範囲を縮小します。
- 使用していないインデックスを削除します。
- 重要なデータを永続テーブルに移してから、VOLATILE テーブルを再構築します。
- 運用ポリシーに合わせてメモリ上限の調整を検討します。

<a id="error-volatile-primary-key"></a>

## PRIMARY KEY 関連のエラー {#primary-key-errors}

`ON DUPLICATE KEY UPDATE`、[PK による UPDATE](/ja/dbms/tables/volatile/data-input-mutation/#volatile-primary-key-update)、PK による DELETE を使用するには PRIMARY KEY が必要です。

```sql
CREATE VOLATILE TABLE ch10_err_device (
    device_id  VARCHAR(64) PRIMARY KEY,
    status     VARCHAR(16),
    updated_at DATETIME
);
```

PRIMARY KEY の値は一意である必要があります。AUTO_INCREMENT を使用していないテーブルで重複入力を更新として扱うには `ON DUPLICATE KEY UPDATE` を使います。

```sql
INSERT INTO ch10_err_device VALUES ('DEV-01', 'ONLINE', NOW)
ON DUPLICATE KEY UPDATE SET status = 'ONLINE', updated_at = NOW;
```

PRIMARY KEY 列自体は UPDATE できません。キーを変更する場合は、既存行を削除して新しいキーで挿入します。

<a id="error-volatile-restart-loss"></a>

## 再起動後のデータ消失 {#data-loss-after-restart}

サーバーの正常終了、異常終了、再起動時に、VOLATILE テーブルのデータは消失します。これはエラーではなく、テーブルタイプの特性です。

問題が発生したら、次の項目を確認してください。

1. サーバーの再起動履歴を確認します。
2. テーブル定義を確認します。再起動後も定義は残るので、作成するのは初回インストール時だけです。
3. 初期ロードクエリが正常に実行されたか確認します。
4. 元の TAG/LOG/TRANSACTION テーブルからキャッシュを再構築します。

```sql
SELECT COUNT(*) FROM ch10_diag;
```

再起動せずに上の例を実行していれば `DEV-01` の 1 行が残ります。この例のためにサーバーを再起動する必要はありません。運用中の再起動後に 0 行なら、[初期ロードの手順](/ja/dbms/tables/volatile/operations-lifecycle/#data-loss)で元データの有無から確認してください。

このページの実習テーブルは、次のように削除します。

```sql
DROP TABLE ch10_diag;
DROP TABLE ch10_err_device;
```

<a id="troubleshooting-volatile-checklist"></a>

## トラブルシューティングのチェックリスト {#troubleshooting-checklist}

- テーブルに保存したデータを再作成できるか確認します。
- PRIMARY KEY が必要な操作か確認します。
- `COUNT(*)`と`V$STORAGE_DC_VOLATILE_TABLE`で規模とメモリ使用量を確認します。
- 再起動後は初期ロード SQL を再実行します。テーブルの再作成は不要です。
- 永続保持が必要なら、VOLATILE ではなく TAG、LOG、LOOKUP、TRANSACTION テーブルを使用します。
