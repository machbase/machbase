---
type: dbms
title: TRANSACTION のエラー診断と再試行
weight: 80
toc: true
description: テーブル作成失敗、一意性違反、ロック競合、接続切断の後に既存行とトランザクションの状態を確認します。
nextstep: tables/transaction/locking-conflict-timeout
aliases:
  - /dbms/rdb-table-usage/constraints-errors-troubleshooting/
  - /dbms-9.0/rdb-table-usage/constraints-errors-troubleshooting/
---

{{< dbms_since "v8.7.0" >}}

エラー後に同じ入力を再送すると、反映済みの数量をもう一度差し引くことがあります。先にどの文が失敗し、どの業務キーが残っているか確認してください。

| 症状 | 確認する内容 |
|---|---|
| テーブル作成時に拒否 | [エディションと対応構文](#limitations-rdb-edition) |
| 重複キーまたは NULL のエラー | [制約に違反した行と保持されたデータ](#constraint-errors-and-data-preservation-ref) |
| `Resource busy`、タイムアウト | [ロック、読み取り時点、開いたカーソル](/ja/dbms/tables/transaction/locking-conflict-timeout/) |
| DDL の失敗後にそれ以前の変更が残る | [先行コミットと失敗段階](/ja/dbms/tables/transaction/transaction/#ddl-outcome) |
| コミット応答を受信できない | 新しい接続で同じ業務キーの実際の結果を確認してから再試行 |

<a id="limitations-rdb-edition"></a>

<a id="feature-support-ref"></a>

## 機能のサポート範囲 {#feature-support}

TRANSACTION は Standard Edition 専用です。Cluster では CREATE TABLE・CREATE TRANSACTION TABLE・CREATE TXN TABLE はすべて拒否されます。
LOG は CREATE LOG TABLE で明示する必要があります。

| 要求 | 対応・代替方法 |
|---|---|
| 一般的な SELECT・INSERT・UPDATE・DELETE | 対応。WHERE を省略した変更は全行が対象 |
| PRIMARY KEY | テーブルごとに 1 つ、最大 16 列 |
| 単一・複合 UNIQUE INDEX | 対応。テーブル作成後、別にインデックスを作成 |
| 列レベルの UNIQUE | CREATE UNIQUE INDEX を使用 |
| FOREIGN KEY, Trigger, Stored Procedure | 非対応 |
| BEGIN, COMMIT, ROLLBACK | 明示的なトランザクション内で SQL のセーブポイントを使用可能 |
| ADD, DROP, RENAME COLUMN, RENAME TO | サポート条件を確認 |
| MODIFY COLUMN | 非対応 |
| Append | SDK ごとに公開された API とバッチ境界を確認 |
| TAG の METADATA・BASETIME・BASEDISTANCE | TRANSACTION には適用しない |

Cluster で小規模なマスターデータを変更する場合は LOOKUP を検討できますが、明示的なリレーショナルトランザクションの完全な代替ではありません。
元のイベントは LOG・TAG、リレーショナルトランザクションは別の RDBMS など、要件に応じて分ける必要があります。

<a id="diagnosis-by-error-ref"></a>

## エラー別の診断 {#diagnosis-by-error}

| 症状 | 確認箇所 | 次の対処 |
|---|---|---|
| ERR-01418 一意性違反 | PK・UNIQUE キーと既存データ | 入力修正または UPSERT 規則の確認 |
| NOT NULL 違反 | 省略・NULL・空文字列・DEFAULT | 入力値と制約を確認 |
| UPDATE の処理が 0 行 | キーと現在状態の条件 | 対象なし・処理済みなどの業務状態を確認 |
| Resource busy | 他の書き込み、古い読み取りスナップショット、開いたカーソル | 原因に応じて待機・新規トランザクション・カーソル終了 |
| COMMIT・ROLLBACK が busy | 同じ接続の開いた結果セット | 結果セットを閉じて COMMIT または ROLLBACK を再試行 |
| エラー後の後続 SQL も拒否 | ロールバック専用状態か | ROLLBACK 後に新しい処理を開始 |
| DDL 失敗 | 参照するインデックス、VIEW、アクティブなトランザクション | 依存関係と変更タイミングを調整 |
| マウント先の値が予想と異なる | マウント名・所有者・テーブル名 | 本番データとバックアップデータを区別 |

同じ Resource busy でも再試行方法は異なります。詳しい 2 接続の実習は[ロックと競合時の再試行](/ja/dbms/tables/transaction/locking-conflict-timeout/)を確認してください。
エラー文字列に TRANSACTION があるだけで繰り返し実行しないでください。

<a id="constraint-errors-and-data-preservation-ref"></a>

## 制約エラーとデータ保持 {#constraint-errors-and-data-preservation}

```sql
CREATE TRANSACTION TABLE ch8_error (
    id    LONG PRIMARY KEY,
    code  VARCHAR(32) NOT NULL,
    value INTEGER
);
CREATE UNIQUE INDEX ch8_error_code ON ch8_error(code);
INSERT INTO ch8_error VALUES (1, 'A', 10);
```

以下は、それぞれ意図的に失敗する任意の実習です。正常な SQL とまとめず、確認する文だけを実行してください。

```sql
-- PRIMARY KEY の重複
INSERT INTO ch8_error VALUES (1, 'B', 20);
-- UNIQUE の重複
INSERT INTO ch8_error VALUES (2, 'A', 20);
-- 必須値の違反
INSERT INTO ch8_error VALUES (3, NULL, 30);
-- 非対応のスキーマ変更
ALTER TABLE ch8_error MODIFY COLUMN (code VARCHAR(64));
```

```sql
SELECT id, code, value FROM ch8_error ORDER BY id;
DROP TABLE ch8_error;
```

最後の結果に残るのは (1, A, 10) だけです。1 文が失敗するとその直前の状態が保たれます。BEGIN 内で先に成功した文まで自動的に取り消されるわけではありません。
[トランザクション](/ja/dbms/tables/transaction/transaction/)の例で比較してください。

<a id="collect-diagnostic-information-ref"></a>

## 診断情報の収集 {#collect-diagnostic-information}

サーバーバージョン・Edition、DDL とインデックス、実行 SQL、エラーコードとメッセージ全文、実際の影響行数を併せて用意してください。接続障害では、COMMIT の要求・応答時刻と業務キーも必要です。
パスワード・個人情報・機密の業務値を伏せ、再現に必要な最小限のサンプルだけを共有してください。

復旧のために内部保存ファイルを直接変更したり、本番テーブルを再作成したりしないでください。先に原因と反映状態を確認することが、データ損失の低減につながります。
