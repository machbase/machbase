---
type: dbms
title: データ入力
weight: 70
toc: true
description: 1 行ずつの入力、連続収集、ファイル取込では、エラーを確認して再送する単位が異なります。元データの場所と失敗時の対処方法に合わせて選んでください。
nextstep: ingestion/insert
---

**データ入力**は、機器、アプリケーション、ファイルから得た値をテーブルの列に合わせて行として保存する処理です。同じ温度記録でも、試験用の 1 件、毎秒数千件の連続測定、昨日のファイルでは適した方法が異なります。

`INSERT` では値を SQL で指定します。収集プログラムが接続を維持して行を送り続ける場合は `APPEND` を使います。`COPY … FROM FILE` ではサーバーがファイルの列を対応付けてテーブルに取り込みます。

60 行のファイルなら転送バイト数と保存された行数を別々に確認します。速度を比較するときは毎秒の処理行数に加え、新しい測定値が照会できるまでの時間も測ります。

{{< dbms-figure "ingest" >}}

## 入力方法の早見表 {#choose-a-method-at-a-glance}

| やりたいこと | 推奨する方法 | 作業前に確認すること |
|---|---|---|
| テスト値を 1 件入力 | [INSERT](/ja/dbms/ingestion/insert/) | 列の順序と型 |
| 機器からの信号を連続収集 | [Append](/ja/dbms/ingestion/append/) | 格納先テーブル、送信バッファー、エラーコールバック |
| PC の CSV を保管してから取り込む | [PUT → VALIDATE COPY → COPY](/ja/dbms/stage/transfer/#load) | PUT はファイル保存、COPY は行追加 |
| 共有ファイルを取り込む | [ステージからの入力](/ja/dbms/stage/quick-start/#load) | ステージの READ とテーブルの INSERT |
| ファイルをテーブルにコピー | [COPY FROM FILE](/ja/dbms/ingestion/copy/) | サーバーから読み取るパスと列名 |
| ファイルやテーブルの一部だけを入力 | [INSERT SELECT](/ja/dbms/ingestion/transform/) | 絞り込み条件、型変換、格納先の制約 |
| CSV 取込前のエラー検査 | [VALIDATE](/ja/dbms/ingestion/validate-load/) | 書き込まずに入力と格納先のエラーを確認 |
| エラー行だけを修正して再処理 | [エラーの収集と再試行](/ja/dbms/ingestion/retry/) | 拒否された段階、保存済みのキーと行数 |
| シェルから大量の CSV を取り込む | [machloader](/ja/dbms/reference/command-line-tools/machloader/) | ツール実行ホスト上のパスとエラーファイル |
| 運用中の LOAD 文を継続使用 | [LOAD DATA INFILE](/ja/dbms/sql/syntax/load-data-infile-syntax/) | 対応バージョンとオプション |
| MQTT ・ HTTP でセンサーメッセージを送信 | [Neo と連携](/ja/dbms/connect/neo-bridge/) | プロトコルと API のパス |

[PC ファイルの転送と取り込み](/ja/dbms/stage/transfer/#load) · PUT はファイルを保存します。VALIDATE COPY で検証し、COPY FROM FILE で取り込みます。

一度だけ結果を確認する場合は [READ](/ja/dbms/getting-started/first-file/) で直接照会できます。開発言語とサーバーのバージョンは [SDK 対応表](/ja/dbms/connect/sdk-support-scope/)で照合してください。

## 初めて使う場合 {#if-you-are-new-to-machbase}

以下の準備 SQL はテーブルを作り、サンプルを投入します。CSV のミリ秒と SQL に記載したナノ秒を区別します。

{{< sector-links "load" >}}

[モーターの測定 3 件](/ja/dbms/getting-started/first-sensor/)で INSERT と照会を確認し、[CSV の 5 行](/ja/dbms/ingestion/validate-load/)で読み取りエラーとキー競合を再現します。取込後は総行数に加え、タグ別の件数、時刻範囲、NULL の割合を元データと比べます。

## 収集プログラムを作成する場合 {#if-you-are-writing-a-collector}

[重複と遅延到着](/ja/dbms/ingestion/quality/)の扱いを決めます。通信エラー直後は最後の要求の結果が分からない場合があり、同じバッチをそのまま再送すると測定値が重複することがあります。[再試行の基準](/ja/dbms/ingestion/retry/)と[照会可能になる時点](/ja/dbms/architecture/visibility/)を併せて確認してください。
