---
type: docs
title: '2. 基本概念'
weight: 20
toc: true
aliases:
  - /dbms-9.0/core-concepts/
---

{{< dbms_since >}}

1章で SQL によるデータの保存と読み出しを確認した後、この章では設計と運用の観点から動作を理解します。
同じデータでも、時刻の意味、変更方式、クエリ範囲によって適切なテーブルと保存戦略は変わります。

例えば、設備の現在の温度と先月の温度履歴では、保持する行数が異なります。月平均温度と
瞬間的な異常値の検出では、必要なデータの解像度が異なります。この違いを理解すると、テーブル、
インデックス、ROLLUP、保持ポリシーを目的に合わせて選択できます。

## この章の構成

| 節 | 扱う問い |
|---|---|
| [データモデルの概念](concepts/) | 1行に何を保存し、時刻・NULL・重複・変更をどう解釈するか。 |
| [ストレージと実行の構造](storage-execution-architecture/) | 必要なデータをどう見つけ、保存・通常索引・検索索引・キャッシュはどの処理量を減らしますか？ |
| [主要機能と用語の区別](features-concepts/) | 原本、集計、保持、バックアップの役割と、ROLLUP・SAMPLE BY・SUBSAMPLEの違いは何ですか？ |
| [Edition の概念](concepts-edition/) | 単一サーバーと分散構成をどう選び、どの機能差を確認するか。 |

例では概念説明用の小さなデータセットを使います。機能別の SQL、サポート範囲、運用手順は、
本文からリンクした詳細文書を参照してください。概念を理解したら、
[テーブルタイプの選択とスキーマ設計](../data-modeling-table-design/)で実データに適用します。

## DFE · COPY

{{< dbms_since "v9.0.0" >}}

Linux、macOS、WindowsのStandard Editionで利用できます。Parquet出力にはArrow、HDF5出力にはHDF5ライブラリ、リモート保存にはlibcurlを含むビルドが必要です。

[DFE](/ja/dbms/dfe/) · [COPY TO FILE](/ja/dbms/reference/sql/syntax/copy-syntax/)
