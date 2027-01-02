---
type: dbms
title: "性能チューニング"
weight: 60
toc: true
description: "入力から検索までのどこで処理が遅くなったかを絞り込み、変更前後で同じ入力に対する結果を比較します。"
aliases:
  - /dbms/performance-tuning/
  - /dbms-9.0/performance-tuning/
---

{{< dbms_since >}}

**性能チューニング**は待ち時間や処理量を左右する**ボトルネック**を計測して改善する作業です。同じレポートの遅延でも、読み取り量、並べ替えのメモリー不足、ほかの要求との競合など原因は異なります。

同じデータと同時接続条件で基準時間を記録し、変更は一度に一つにします。短縮後も結果の件数と値が同じかを確認します。

[診断手順](/ja/dbms/operations/tuning/performance-approach/) · [実行計画の読み方](/ja/dbms/operations/tuning/performance-query-tuning/#use-explain) · [メモリ不足](/ja/dbms/troubleshooting/performance/#memory-out-of)

<a id="start-with-the-symptom-ref"></a>

## 症状別の確認箇所 {#start-with-the-symptom}

{{< dbms-cards >}}
operations/tuning/performance-tuning-modeling|装置や列が増えると処理能力が下がる|測定履歴と変更の少ないマスターデータを分けて保存
operations/tuning/index-tuning|インデックスがあるのに全件を読み取る|検索条件、キーの順序、構築状況、書き込み負荷を照合
operations/tuning/performance-tuning|収集が遅くなり入力が滞る|バッチサイズ、同時接続数、失敗行、最終保存時刻をあわせて測定
operations/tuning/performance-query-tuning|検索や分析が遅い|実行計画でスキャン範囲、JOIN、ソート、ウィンドウを確認
operations/tuning/cache-tuning-memory|繰り返すクエリが遅い、メモリ使用量が増える|計画の再利用、データの読み取り、同時処理のメモリ使用を区別
operations/tuning/tuning-storage-cluster|特定のディスクやノードだけが遅い|時刻を合わせてデバイス待ち、チェックポイント、ノード別負荷を照合
{{< /dbms-cards >}}

<a id="when-does-the-delay-start-ref"></a>

## どの段階から遅くなるか {#when-does-the-delay-start}

{{< dbms-path "変更の検証" "現在の状態を記録" "ボトルネックを特定" "1 項目を変更" "結果と影響を照合" >}}

まず**装置、検索期間、同時要求数をそろえた**正常時と問題発生時の記録を用意します。並び順や観測数が異なる場合、応答が速くなっても同じ処理を比較したことにはなりません。

| 最初に遅くなる段階 | 切り分ける項目 |
|---|---|
| 実行前 | プールで接続を待つ時間と接続後の実際の応答時間 |
| SQL 実行開始から最初の結果まで | ロック待ち、スキャン対象、集計とソートの処理量 |
| 最初の結果から全行の受信まで | 実際の結果行数、列サイズ、クライアントの処理速度 |
| アップロードやバッチの終了時 | 保存応答、失敗処理、再試行、ファイルシステムの空き容量 |

サーバーがエラーを返した場合は[トラブルシューティング](/ja/dbms/troubleshooting/)から始めます。設定やインデックスを変更する前に[セッションと文の状態](/ja/dbms/operations/admin/diagnosis-observability/#execution-session)を記録してください。処理能力と遅延はハードウェア、データ分布、スキーマ、同時実行数によって変わるため、一律の推奨値を全環境に適用しないでください。
