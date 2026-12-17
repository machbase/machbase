---
type: docs
title: '12. DFQ(DIRECT FILE QUERY)'
weight: 120
toc: true
aliases:
  - /dbms-9.0/dfq/
---

{{< dbms_since "v9.0.0" >}}

DFQは外部ファイルを読みます。照会結果を保存するにはREADとCOPYを組み合わせます。[13.8 DFQとDFEによるファイル変換](/ja/dbms/dfe/conversion/)

```text
File → READ (DFQ) → SELECT → COPY (DFE) → File
```

DFQ（Direct File Query）は、ファイルをDBに取り込まず、SQLで直接探索・照会・分析する
機能です。初めて使う場合は小さなCSVから始めてください。実際のファイルを扱うときは、
その形式のオプション表と組み合わせ例を確認します。

```text
サーバーファイル／データセット・リモートファイルURI → DESC・探索 → target・型・オプションを選択 → READ → SQL分析／クライアントで受信
DBのTEXT/BINARY → 内側のSELECT → セルごとのREAD ───────────────────────────┘
```

## 読み進め方

- 初めての照会は12.1 → 12.2 → 対象の形式
- ファイルURIとリモートファイルは12.12 → プロトコル別の実習 → 12.10 権限と運用
- ロボット・センサーデータは12.2 → MCAP/HDF5/LeRobot → 12.5
- アプリケーションでは基本の照会 → 12.7または12.8 → 12.9 → 12.10

## 構成

| 節 | 内容 |
|---|---|
| [12.1 はじめに](./getting-started/) | サーバーの実習ファイル、接続、権限、最初のSELECT |
| [12.2 ファイル構造と列の確認](./inspect/) | DESC、SOURCE MAP、schema、inspect |
| [12.3 READの共通の使い方](./read-options/) | 入力構文、共通オプション、返却モード、型 |
| [12.4 形式別の詳しい使い方](./formats/) | 10形式の全オプション、組み合わせSQL、期待する結果 |
| [12.5 構造化した値と原文の抽出](./extract/) | フィールド、配列、ノード、追加列、原文のチャンク |
| [12.6 複数ファイルと圧縮ファイル](./multiple-files/) | 通常パスと URI 一覧、glob、形式別の結合規則、圧縮 |
| [12.7 SQL結果を入力として照会する](./sql-source/) | TEXT/BINARYセル、スキーマ推論、READ_INFER |
| [12.8 分析とテーブルへの取り込み](./analysis-load/) | 条件、JOIN、集計、TEXT、INSERT SELECT、ファイル観測と保存テーブルの時間JOIN |
| [12.9 アプリケーションで結果を受け取る](./clients/) | Pythonストリーミング、メタデータ、部分読み取り |
| [12.10 権限と運用](./operations/) | ディレクトリ権限、一貫性、リソース、キャンセル |
| [12.11 トラブルシューティングとサポート範囲](./troubleshooting/) | エラーの原因と対処、形式のサポート表 |
| [12.12 ローカルURIとリモートファイルの読み取り](./remote-read/) | file URI、HTTP(S)、FTP(S)、TFTP、S3 の単一・複数ファイル実習 |

サーバーに[実習ファイル](/assets/dbms-9.0/dfq/samples.zip)を用意してから始めます。
形式ごとに目的別の例と、正常系・エラー系のSQLをダウンロードできます。

[SQL例の一括ダウンロード](/assets/dbms-9.0/dfq/sql-examples.zip)も利用できます。
各形式フォルダーの最後の2ファイルが、エラーを確認するSQLです。
