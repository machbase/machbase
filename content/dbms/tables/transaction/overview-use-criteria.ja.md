---
type: dbms
title: TRANSACTION の使いどころと最初のロールバック
weight: 10
toc: true
description: 在庫 10 個から 3 個を引き、ロールバックします。変更件数を確認し、ほかのテーブル型との役割の違いを比較します。
nextstep: tables/transaction/table-structure-schema
aliases:
  - /dbms/rdb-table-usage/overview-use-criteria/
  - /dbms/rdb-table-usage/patterns-scenarios/
  - /dbms-9.0/rdb-table-usage/overview-use-criteria/
  - /dbms-9.0/rdb-table-usage/patterns-scenarios/
---

{{< dbms_since "v8.7.0" >}}

部品 42 の在庫は 10 個です。3 個を出庫して同じ接続で取り消すと、数量はどう見えるでしょうか。下の実習で変更前は **10 個**、変更直後は **7 個**、取り消し後は **10 個**となることを確認します。

状態や在庫を頻繁に更新し、関連する変更をまとめて取り消す必要があれば TRANSACTION を検討してください。センサーの元データは [TAG](/ja/dbms/tables/tag/)、アラーム履歴は [LOG](/ja/dbms/tables/log/) に分け、必要に応じて[業務データと結合](/ja/dbms/tables/transaction/join-relational-query/)します。

<a id="overview-rdb-characteristics"></a>

<a id="transaction-table-characteristics-ref"></a>

## TRANSACTION テーブルの特性 {#transaction-table-characteristics}

TRANSACTION は SELECT、INSERT、UPDATE、DELETE、PRIMARY KEY、UNIQUE INDEX、セカンダリインデックスに対応します。
Standard Edition 専用で、次の 3 つの構文はいずれも同じ種類のテーブルを作成します。

| 構文 | 意味 |
|---|---|
| CREATE TABLE | 種類を省略して既定の TRANSACTION を作成 |
| CREATE TRANSACTION TABLE | 種類を明示して作成 |
| CREATE TXN TABLE | 短縮構文で作成 |

公開文書や運用スクリプトでは、型が明確な CREATE TRANSACTION TABLE を推奨します。Cluster Edition では上の 3 つの作成構文はどれも使えません。
LOG は CREATE LOG TABLE と明示します。

<a id="overview-rdb-use-criteria"></a>
<a id="use-cases-rdb"></a>

<a id="state-changes-and-rollback-ref"></a>

## 状態変更とロールバック {#state-changes-and-rollback}

```sql
CREATE TRANSACTION TABLE ch8_overview (
    item_id LONG PRIMARY KEY,
    qty     INTEGER NOT NULL
);
INSERT INTO ch8_overview VALUES (42, 10);

BEGIN;
UPDATE ch8_overview SET qty = qty - 3 WHERE item_id = 42 AND qty >= 3;
SELECT item_id, qty FROM ch8_overview;
ROLLBACK;

SELECT item_id, qty FROM ch8_overview;
DROP TABLE ch8_overview;
```

同じ接続でトランザクション内の数量は 7、ROLLBACK 後は 10 です。`qty >= 3` は在庫不足の場合に変更させないための業務条件です。

UPDATE がエラーなく完了しても、業務処理が成功したとは限りません。条件に一致する行がなければ変更件数は 0 の場合があります。アプリケーションで影響行数が期待した 1 件か確認し、次の処理へ進むかロールバックするかを決めます。
在庫が 2 個なら出庫条件を満たさず、処理されるのは 0 行です。この場合は後続の出庫記録も作成しないでください。

<a id="overview-rdb-not-use"></a>

<a id="comparison-with-other-tables-ref"></a>

## 他のテーブルとの比較 {#comparison-with-other-tables}

| 主な要件 | 最初に検討するテーブル |
|---|---|
| センサー名ごとの測定値と ROLLUP | TAG |
| 更新しないログ・イベントの元データ | LOG |
| 小規模な現在のマスターデータ | LOOKUP |
| リレーショナルな DML と明示的トランザクション | TRANSACTION |
| 再起動後に消失してもよいメモリ上の状態 | VOLATILE |

TRANSACTION には、機器の点検状態、業務履歴、別途作成した要約結果などを格納できます。大量の元データの収集では、TAG・LOG とスループット・取り込み方法を比較してください。
TRANSACTION も Append をサポートしますが、TAG・LOG と同じスループットやバッチ境界を前提にしないでください。 [取り込み方式](/ja/dbms/tables/transaction/data-input-mutation/)で具体的に区別します。

LOOKUP は、TRANSACTION の全機能を代替するテーブルではありません。Cluster でリレーショナルトランザクションが必須の場合は、別の RDBMS を含む構成を検討する必要があります。

<a id="overview-rdb-design-flow"></a>

<a id="design-criteria-ref"></a>

## 設計基準 {#design-criteria}

1 行を識別するキーと重複を防ぐ業務キーを区別してください。内部番号には PRIMARY KEY、外部システムのコードなど別の一意な値には UNIQUE INDEX が必要な場合があります。
自動採番だけでは業務キーの重複は防げません。

続いて、頻繁に実行する WHERE 条件と業務の成功基準を決めます。トランザクションの終了位置とエラー時の確認事項まで決めておくと、同時要求や接続障害が発生しても対応を一貫させられます。 [スキーマ](/ja/dbms/tables/transaction/table-structure-schema/)と[トランザクション](/ja/dbms/tables/transaction/transaction/)を併せて確認してください。
