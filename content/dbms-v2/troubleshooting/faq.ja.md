---
type: dbms-v2
toc: true
title: "症状とエラー番号から探す"
weight: 1
description: "正常な動作と障害を見分けるための最初の確認方法を示します。重要な書き込みを再実行する前に現在の状態を記録してください。"
---

## 接続と照会 {#connections-and-queries}

| 見えている症状 | 最初の確認 | 次のステップ |
|---|---|---|
| サーバーに接続できない | 起動状態、アドレス、ポート、アカウントの対象 DB | [接続と認証](/ja/dbms-v2/troubleshooting/server-connection/) |
| SYS でも SELECT ができず、エラー 3038 が出る | トレースで `DBS storage` と `SELECT=blocked` を確認 | [Express の診断と再点検](/ja/dbms-v2/troubleshooting/express-3038/) |
| DBS 使用量が 80 GiB 未満に見える | `V$STORAGE` の 4 項目と論理サイズ全体の差 | [容量の計算基準](/ja/dbms-v2/operations/license/) |
| 行を削除してもディスク使用量が変わらない | 行数、内部で再利用できる領域、ファイルサイズを区別 | [メモリとディスクの予算](/ja/dbms-v2/architecture/resources/) |
| 文をまとめて送ると 2850 が発生 | 1 回の実行要求に含まれる SQL 文の数 | [1 要求 1 文](/ja/dbms-v2/sql/syntax/#one-statement) |

## 入力・ロードとトランザクション {#ingestion-loading-and-transactions}

| 見えている症状 | 最初の確認 | 次のステップ |
|---|---|---|
| INSERT 直後に新しい行が見えない | サーバー時刻、測定時刻、バインドした範囲、トランザクションの境界 | [検索結果への反映](/ja/dbms-v2/architecture/visibility/) |
| CSV を 5 件読んでも 2 件しかロードされない | 読み取り時と対象側での拒否を別々に確認 | [ロードの再処理](/ja/dbms-v2/ingestion/validate-load/) |
| 拒否された行をファイルで見つけられない | `SOURCE` と `START_LINE` を確認 | [ファイルのエラー位置](/ja/dbms-v2/files/read/troubleshooting/#load-errors) |
| 同じエラービューが空、または以前の値が表示される | 同じ物理接続を使ったか、検査または IGNORE を実行したか確認 | [セッションごとの診断](/ja/dbms-v2/files/read/clients/#validate-client) |
| CSV の空欄と NULL の集計結果が異なる | NULL オプション、対象テーブルの形式、空文字列リテラル | [空値の比較](/ja/dbms-v2/ingestion/quality/) |
| ROLLBACK 後も行が残る | 先に DDL が実行されたか確認 | [先行コミット](/ja/dbms-v2/tables/transaction/transaction/#ddl90) |

## 分析結果 {#analysis-results}

| 見えている症状 | 最初の確認 | 次のステップ |
|---|---|---|
| 時刻が 9 時間ずれる | UTC、セッションのタイムゾーン、入力の時差 | [現地時刻の変換](/ja/dbms-v2/query/time-zones/) |
| ERR-02391 | 同じキーと時刻を持つ候補の数 | [同順位の選択基準](/ja/dbms-v2/troubleshooting/tie-conflict/) |
| ERR-02392 | 初期項と再帰項が読む実際のテーブル | [再帰 CTE の入力制約](/ja/dbms-v2/reference/error-codes/#recursive-input) |
| 同じ建物の電力量が 2 倍になる | 2 つの設備が同じ計器を共有しているか確認 | [IN と JOIN の違い](/ja/dbms-v2/cookbook/building/) |
| クエリのメモリ上限を超える | フィルター、ソート、結合の入力行数と同時実行数 | [クエリ診断](/ja/dbms-v2/troubleshooting/performance/) |
| インデックスがあっても全範囲を読む | 実際の時刻・キー条件と実行計画 | [インデックスの確認](/ja/dbms-v2/operations/tuning/index-tuning/) |
| ROLLUP 結果の反映が遅い | 集計対象、更新周期、未処理区間 | [ROLLUP の問題](/ja/dbms-v2/troubleshooting/rollup/) |

## 復旧と分散運用 {#recovery-and-distributed-operations}

| 見えている症状 | 最初の確認 | 次のステップ |
|---|---|---|
| 復元後に既存テーブルが見つからない | 復元の終了コード、対象ホーム、DB 名 | [復元結果の確認](/ja/dbms-v2/cookbook/check-restore/) |
| TAG の増分バックアップで 1654 が発生 | 直前のイメージが期間を限定したバックアップかを確認 | [増分チェーン](/ja/dbms-v2/operations/admin/backup-restore-mount/#backup-practice) |
| Cluster で一部のノードだけ応答しない | ノードの種類、接続・複製の状態 | [Cluster の対処](/ja/dbms-v2/troubleshooting/cluster/) |

一覧にないエラーは[エラー番号の検索](/ja/dbms-v2/reference/error-codes/)と[技術サポートに伝える情報](/ja/dbms-v2/troubleshooting/troubleshooting/)を確認してください。
