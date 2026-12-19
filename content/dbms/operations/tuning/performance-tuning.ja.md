---
type: dbms
title: "収集の遅延と書き込み性能の確認"
weight: 40
toc: true
description: "装置が送信した行と DB に反映された行を照合し、バッチサイズと同時接続数を調整します。"
aliases:
  - /dbms/performance-tuning/performance-tuning/
  - /dbms/performance-tuning/data-input-performance/
  - /dbms-9.0/performance-tuning/performance-tuning/
  - /dbms-9.0/performance-tuning/data-input-performance/
---

{{< dbms_since >}}

収集プログラムが定期的な測定値をまとめて送る場合、サーバーの受信速度だけでは測定から画面表示までの時間はわかりません。装置の測定時刻、バッチの送信時刻、データベースの応答時刻、業務画面への表示時刻を別々に記録してください。装置間で比較するときは時計とタイムゾーンをそろえます。

{{< dbms-path "収集遅延の内訳" "測定" "バッチ待ち" "サーバー応答" "結果の取得" >}}

## 入力経路の選択 {#choose-an-ingestion-path}

まず、連続収集、個別の SQL、ファイルのロードから[入力方法を選びます](/ja/dbms/ingestion/)。言語ごとの動作は [SDK での入力とエクスポート](/ja/dbms/connect/data-input-load-export/)で確認します。方式を比較するときは成功の判定基準をそろえます。

<a id="performance-tuning-bulk"></a>

## 測定順序 {#measurement-procedure}

1. 実際に近いスキーマ、行サイズ、インデックスを準備します。
2. 接続 1 本と小さなバッチで基準値を測定します。
3. バッチサイズを段階的に増やし、rows/s と flush・サーバー処理応答の遅延を記録します。
4. クライアントの CPU・メモリと、サーバーの CPU・I/O・メモリを併せて監視します。
5. 接続数を増やし、全体のスループットと p95・p99 応答時間を比較します。p99 は要求の 99% がその時間内に完了する遅延値で、遅い要求の影響を確認するために使います。
6. 失敗・再接続・重複処理のシナリオを実行します。

バッチサイズやスレッド数に一律の推奨値を使わないでください。大きすぎるバッチはメモリと失敗時の再処理範囲を増やし、小さすぎるバッチはネットワーク往復の割合を増やします。

## Append の運用 {#append-operations}

APPEND の接続、入力完了、失敗、再試行については、[連携の共通概念](/ja/dbms/connect/concepts-common/#append-api-batch)と[テーブル別の APPEND 対応表](/ja/dbms/connect/sdk-support-scope/#append-table-type-matrix)に従います。バッチサイズと接続数を変えながら、毎秒の入力行数（rows/s）、p95 と p99 の遅延、サーバーの処理応答、失敗件数をまとめて記録します。

## ファイルのロード {#file-loading}

| 方式 | 測定を終える前に照合する項目 |
|---|---|
| [machloader](/ja/dbms/reference/command-line-tools/machloader/) | 終了コード、サマリー、失敗行ファイル、ログ |
| [VALIDATE](/ja/dbms/sql/syntax/validate/) | 合格行数と拒否行数。検証は対象に書き込まないため、所要時間はロード時間と分けて記録 |
| [COPY FROM FILE](/ja/dbms/ingestion/validate-load/) | 実際の挿入行数と対象の行数。エラーを収集した場合は `APPLY_STATUS` と拒否行数も確認 |

不正な行を飛ばすと、速く見える場合があります。事前検証の時間を含めたかを明記し、[失敗行の再処理](/ja/dbms/troubleshooting/item/#check-insert)を終えた結果で比較してください。

## ボトルネックの分類 {#classify-bottlenecks}

| 観測 | 次に確認 |
|------|-----------|
| クライアント CPU が飽和 | シリアライズ、変換、ログ出力 |
| ネットワーク待機が増加 | バッチ、往復通信、パケット損失 |
| サーバー CPU が飽和 | インデックス数、SQL 解析、同時実行 |
| ストレージ遅延が増加 | チェックポイント、デバイスキュー、保持処理 |
| メモリ使用量が増加 | バッチバッファ、接続数、キャッシュ |
| 一部のノードだけが遅い | キー分布、ルーティング、ノード別リソース |

## 変更前後の比較 {#before-and-after-changes}

成功行数と失敗行数を検証してから、スループットの改善を判断します。入力開始からサーバー反映までの遅延も測定し、クエリ性能と復旧時間への影響を確認します。
