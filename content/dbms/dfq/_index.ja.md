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
| [12.13 ロード前の検証とエラー行の再処理](./validate-load/) | VALIDATE COPY, BY NAME, ON ERROR IGNORE, V$INSERT_ERRORS |

サーバーに[実習ファイル](/assets/dbms-9.0/dfq/samples.zip)を用意してから始めます。
形式ごとに目的別の例と、正常系・エラー系のSQLをダウンロードできます。

[SQL例の一括ダウンロード](/assets/dbms-9.0/dfq/sql-examples.zip)も利用できます。
各形式フォルダーの最後の2ファイルが、エラーを確認するSQLです。

## バイナリ実習 {#binary-lab}

[実習用 ZIP](/assets/dbms-9.0/dfq/binary/samples.zip) を DB サーバーの空の `/srv/dfq/binary` に展開します。Python
を別の端末で実行する場合は同じ ZIP をそちらにも展開します。サーバーの実行ユーザーには読み取り権限が必要です。

1. `01-mcap-binary.sql` で[フィールドとメッセージ全体](./extract/#binary-or-raw)を比較します。`frame.mcap` の先頭フィールドの4バイトはテスト値です。
2. `02-attachments.sql` と `03-camera.sql` で[画像](./formats/mcap/#mcap-images)を探し、[Python で保存](./clients/#save-images)します。
3. `04-formats.sql` で[形式別のバイト](./read-options/#binary-fields)を比較します。`05-insert.sql` は[実習テーブル](./analysis-load/#camera-binary)を作成・削除します。`06-errors.sql` は[エラー確認用](./troubleshooting/#binary-errors)です。

```bash
python3 -m pip install -r requirements.txt
python3 verify_binary.py
```
