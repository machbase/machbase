---
type: dbms
title: LOOKUP に適したマスター情報
weight: 10
toc: true
description: 再起動後も残す小規模なコード表を、大量の履歴やまとめて確定すべき業務データと区別します。
nextstep: tables/lookup/table-structure-schema
aliases:
  - /dbms/lookup-table-usage/overview-use-criteria/
  - /dbms-9.0/lookup-table-usage/overview-use-criteria/
---

{{< dbms_since "v8.5.0" >}}

「この機器はどの工場にあるか」といった頻繁な照会に使う小さなマスターテーブルには LOOKUP が適しています。**センサー 1 台につき現在の属性を 1 行**格納し、主キーで検索します。

1. 全行とインデックスがメモリに収まることを確認してください。[上限は VOLATILE と共有](/ja/dbms/tables/lookup/constraints-errors-troubleshooting/#error-lookup-memory-limit)します。
2. 現在の属性だけで十分かを判断します。場所が変わる前の記録も必要なら、[変更履歴](/ja/dbms/tables/log/)を別に残します。
3. 複数テーブルをまとめてロールバックする必要があれば [TRANSACTION](/ja/dbms/tables/transaction/) を検討します。

<a id="overview-lookup-characteristics"></a>

## LOOKUP テーブルの特性 {#lookup-table-characteristics}

LOOKUP テーブルは`CREATE LOOKUP TABLE`文で作成し、`PRIMARY KEY`が必須です。

```sql
CREATE LOOKUP TABLE ch9_overview (
    sensor_id VARCHAR(64) PRIMARY KEY,
    site      VARCHAR(32),
    unit      VARCHAR(16),
    status    VARCHAR(16)
);
```

LOOKUP テーブルの主な特性は次のとおりです。

| 項目 | 内容 |
|------|------|
| 主な用途 | コードテーブル、機器マスター、しきい値、参照データ |
| 必須条件 | `PRIMARY KEY`が必要 |
| 保存方式 | 永続保存し、サーバー起動時に全行をメモリにロード |
| 検索パターン | 主キー（PK）検索に最適化。一般的な条件による検索とほかのテーブルとの JOIN に対応 |
| 変更パターン | INSERT, UPDATE, DELETE |
| 追加機能 | SEQUENCE 列、Append の重複キーポリシー |

<a id="overview-lookup-use-criteria"></a>

## 選択基準 {#when-to-use-this-table}

次の条件に該当する場合は、LOOKUP テーブルを使用します。

- データ件数が比較的小さく、全体が頻繁に参照される。
- 全行と必要なセカンダリインデックスをサーバーメモリに保持できる。
- コード、名前、場所、単位、状態などのマスターデータを管理する。
- TAG または LOG の元データに説明情報を JOIN する必要がある。
- しきい値や設定値など、運用中に変更される参照値を保存する。
- `PRIMARY KEY`で行を明確に識別できる。

TAG または LOG データに場所や単位などの説明を付加する JOIN 例は、 [クエリと分析](/ja/dbms/tables/lookup/query-analysis/)で説明します。

<a id="overview-lookup-not-use"></a>

## 他のテーブルを検討する場合 {#when-to-consider-other-tables}

次の要件には、他のテーブルタイプを検討します。

| 要件 | 推奨テーブル |
|----------|-------------|
| 大量の時系列計測データの保存 | TAG |
| 追記を中心とする元イベントの保存 | LOG |
| 全行のメモリロードが困難な大規模リレーショナルデータ | TRANSACTION |
| トランザクションとリレーショナルな業務処理が必要なデータ | TRANSACTION |
| サーバーメモリだけで維持する最新状態キャッシュ | VOLATILE |

LOOKUP テーブルは参照データに適していますが、永続保存されることを理由にディスク中心の大容量テーブルとして使用しないでください。元データは LOG または TAG に保存し、LOOKUP にはメモリに常駐させて繰り返し検索するマスターデータを格納します。
リレーショナルデータがメモリ容量を超える場合や、複雑な業務処理が必要な場合は TRANSACTION テーブルを使用します。

この節の実習テーブルは、次のように削除します。

```sql
DROP TABLE ch9_overview;
```

<a id="overview-lookup-design-flow"></a>

## 設計手順 {#design-sequence}

LOOKUP テーブルの設計では、次の順序で決定します。

1. 行を識別する`PRIMARY KEY`を決めます。
2. 自然キーか、SEQUENCE または AUTO_INCREMENT に基づく代理キーかを決めます。
3. 頻繁に検索・JOIN する列にインデックスを追加します。
4. 想定行サイズ・行数と、セカンダリインデックスを含むメモリ使用量を検証します。
5. 運用中に更新する列と不変の列を区別します。
6. 大量変更の前に、対象範囲を確認するクエリを用意します。

スキーマとキーの設計は、[テーブル構造とスキーマ](/ja/dbms/tables/lookup/table-structure-schema/)と [PRIMARY KEY ポリシー](/ja/dbms/tables/lookup/primary-key-policy/)で説明します。
