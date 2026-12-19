---
type: dbms
title: VOLATILE に適したデータ
weight: 10
toc: true
description: 現在の機器状態や一時集計を複数セッションで共有し、再起動後に再構築できるかを判断します。
nextstep: tables/volatile/table-structure-schema
aliases:
  - /dbms/volatile-table-usage/overview-use-criteria/
  - /dbms/volatile-table-usage/patterns-scenarios/
  - /dbms/volatile-table-usage/state-cache-temporary-aggregation/
  - /dbms-9.0/volatile-table-usage/overview-use-criteria/
  - /dbms-9.0/volatile-table-usage/patterns-scenarios/
  - /dbms-9.0/volatile-table-usage/state-cache-temporary-aggregation/
---

{{< dbms_since "v8.5.0" >}}

このテーブルが空でも、元データから最後の温度と稼働状態を再現できますか。再現できるなら VOLATILE を最新状態のキャッシュに使えます。1 回しか届かないアラームや監査履歴は、まず [LOG](/ja/dbms/tables/log/) のように再起動後も残るテーブルに記録してください。

| 状況 | VOLATILE の状態 |
|---|---|
| コレクターが切断された | サーバーが稼働中なら行は維持され、ほかの接続から照会可能 |
| サーバーが再起動した | 既存の定義だけが残り、データは空 |
| 元データから再ロードした | 検証した機器ごとの最新状態を画面に表示可能 |

<a id="overview-volatile-characteristics"></a>

## VOLATILE テーブルの特性 {#volatile-table-characteristics}

VOLATILE テーブルは`CREATE VOLATILE TABLE`文で作成します。

```sql
CREATE VOLATILE TABLE ch10_overview (
    sensor_id  VARCHAR(64) PRIMARY KEY,
    value      DOUBLE,
    updated_at DATETIME
);
```

VOLATILE テーブルの主な特性は次のとおりです。

| 項目 | 内容 |
|------|------|
| 主な用途 | 最新状態のキャッシュ、一時集計、中間結果 |
| 保存場所 | メモリ |
| 再起動後のデータ | 消失 |
| 共有範囲 | サーバー全体で共有 |
| キー | PRIMARY KEY は任意 |
| 主な機能 | UPDATE、DELETE、`ON DUPLICATE KEY UPDATE`、赤黒木インデックス |
| バックアップ | 非対応 |

<a id="overview-volatile-use-criteria"></a>
<a id="use-cases-volatile"></a>

## 選択基準 {#when-to-use-this-table}

次の条件に該当する場合は、VOLATILE テーブルを使用します。

- サーバー再起動後にデータが失われても問題がない。
- 元データからいつでも再計算または再構築できる。
- 最新状態、直近の集計、一時処理結果を高速に検索する必要がある。
- 複数のセッションで同じ一時状態を共有する必要がある。
- ディスクの永続性より、メモリによる応答時間を重視する。

最新のセンサー状態を維持する例は次のとおりです。

```sql
INSERT INTO ch10_overview VALUES ('TEMP-01', 23.5, NOW)
ON DUPLICATE KEY UPDATE SET value = 23.5, updated_at = NOW;

SELECT *
FROM ch10_overview
WHERE sensor_id = 'TEMP-01';

-- 次の節で同じ名前を使うため、削除します。
DROP TABLE ch10_overview;
```

### 活用パターン {#usage-patterns}

| パターン | key | 再作成元 | 推奨する期限管理方法 |
|------|-----|-------------|----------------|
| 機器の最新状態 | 機器 ID | TAG または LOG | 同じキーを更新 |
| 短周期の集計 | 対象と時間バケット | TAG または LOG | バケットの置き換えまたは再構築 |
| 処理の進行状態 | ジョブ ID | ジョブシステム | 完了後にキーを削除 |
| 一時クエリキャッシュ | リクエストまたはオブジェクト ID | 永続テーブル | 全体を再構築 |

最新状態の更新は[データ入力と変更](/ja/dbms/tables/volatile/data-input-mutation/)、一時集計は[クエリと分析](/ja/dbms/tables/volatile/query-analysis/)を参照してください。

<a id="overview-volatile-not-use"></a>

## 他のテーブルを検討する場合 {#when-to-consider-other-tables}

次の要件には、他のテーブルタイプを使用します。

| 要件 | 推奨テーブル |
|----------|-------------|
| 再起動後も必ず保持する元データ | TAG または LOG |
| 基準コードや機器マスターなどの永続的な参照データ | LOOKUP |
| トランザクションとリレーショナルな更新が必要な業務データ | TRANSACTION |
| 長期分析対象の時系列データ | TAG |

VOLATILE テーブルだけに保存したデータは、サーバー終了時に復旧できません。重要なデータは TAG、LOG、LOOKUP、TRANSACTION から適切な永続テーブルを選んで保存し、VOLATILE テーブルはキャッシュや中間結果に使用します。

<a id="overview-volatile-design-flow"></a>

## 設計手順 {#design-sequence}

VOLATILE テーブルの設計では、次の順序で決定します。

1. データを再作成できることを確認します。
2. PRIMARY KEY が必要かを決めます。
3. 想定行数とメモリ使用量を見積もります。
4. 再起動後の初期ロード手順を用意します。
5. 保持が必要な結果は、アプリケーションの明示的な書き込みで永続テーブルに保存します。VOLATILE を永続化する専用の flush コマンドはありません。

スキーマと PRIMARY KEY の設計は[テーブル構造とスキーマ](/ja/dbms/tables/volatile/table-structure-schema/)、再起動への対応は[再起動とデータ消失](/ja/dbms/tables/volatile/operations-lifecycle/)で説明します。
