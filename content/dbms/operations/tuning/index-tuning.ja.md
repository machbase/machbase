---
type: dbms
title: "インデックスの選択と利用状況の確認"
weight: 30
toc: true
description: "繰り返し実行するクエリの条件とキーの順序からインデックスを選び、実際のアクセス経路と入力時の負荷を確認します。"
aliases:
  - /dbms/performance-tuning/index-tuning/
  - /dbms-9.0/performance-tuning/index-tuning/
---

{{< dbms_since >}}

1 か月分の全警報を表示する画面と、特定の装置のエラーコードだけを探す画面では、同じテーブルでも読み取る行の割合が違います。インデックスの作成前に次の質問で検索パターンを分類します。

| 質問 | 先に確認すること |
|---|---|
| ほとんどの行を返すか | 条件で残る割合と不要な出力列 |
| 少数のキーを繰り返し検索するか | インデックスの先頭列と条件の型が一致するか |
| 作成直後でも遅いか | 構築の進捗、計画のキー範囲、読み取り行数 |
| 最新 N 件や次のページの取得が遅いか | [ソートキーと LIMIT](/ja/dbms/operations/tuning/performance-query-tuning/#transaction-index-order-and-limit) |

<a id="checks-by-table-type-ref"></a>

## テーブル別の確認 {#checks-by-table-type}

| テーブルの種類 | 主キー・アクセス経路 | 追加インデックス |
|------------|--------------------|------------|
| TAG | 名前と BASETIME に基づくアクセス | 対応する値・メタデータのインデックス |
| LOG | `_ARRIVAL_TIME` 範囲 | LSM, BITMAP, KEYWORD |
| LOOKUP | PRIMARY KEY | 対応するセカンダリインデックス |
| VOLATILE | 指定した PRIMARY KEY | REDBLACK セカンダリインデックス |
| TRANSACTION | PRIMARY KEY | リレーショナルなセカンダリインデックス |

対応タイプと構文は、各テーブルの章と[インデックス構文](/ja/dbms/sql/syntax/index-syntax/)を確認します。

## 適用手順 {#procedure}

1. 遅い SQL の `EXPLAIN` と結果件数を記録します。
2. 条件の選択性と値の分布を確認します。
3. 同じ先頭列を持つインデックスがすでにないか確認します。
4. 候補のインデックスを一つ作成し、構築完了を確認します。
5. 同じ条件でクエリと入力を再測定します。
6. 効果がない、または書き込みコストが大きいインデックスは削除します。

以下の二つは machsql の組み込みコマンドです。インデックスの一覧と構築状況を確認し、実際のクエリに `EXPLAIN` を適用して候補のインデックスとキー範囲が計画に現れるかを確認します。

```sql
SHOW INDEXES;
SHOW INDEXGAP;
```

インデックス数に対して固定のスループット低下率を当てはめないでください。行サイズ、キー分布、同時実行、ストレージによって変わるため、運用に近いデータで測定します。

## 注意事項 {#important-constraints}

- 選択性の低い列を索引化する前にスキャンと比較します。
- インデックス列への関数・型変換でキー範囲を使えなくしていないか確認します。
- 複合インデックスは、頻出する条件の組み合わせと先頭列を基準に設計します。
- 構築中は入力・クエリ負荷と `SHOW INDEXGAP` を監視します。
- 未使用インデックスを削除する前に、ピーク負荷やバッチ処理でも不要か確認します。

### テーブル別のインデックスガイド {#index-guides-by-table-type}

[TAG](/ja/dbms/tables/tag/index-performance/) ·
[LOG](/ja/dbms/tables/log/index-performance/) ·
[TRANSACTION](/ja/dbms/tables/transaction/index-performance/) ·
[LOOKUP](/ja/dbms/tables/lookup/index-performance/) ·
[VOLATILE](/ja/dbms/tables/volatile/index-performance/)
