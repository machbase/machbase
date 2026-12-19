---
type: dbms
title: "性能低下の原因の切り分け"
weight: 10
toc: true
description: "利用者の待ち時間とサーバーの処理時間を区別します。条件を一つずつ変え、結果が一致するかを先に確認します。"
aliases:
  - /dbms/performance-tuning/performance-approach/
  - /dbms/performance-tuning/checklist-performance-diagnosis/
  - /dbms-9.0/performance-tuning/performance-approach/
  - /dbms-9.0/performance-tuning/checklist-performance-diagnosis/
---

{{< dbms_since >}}

毎朝、特定設備の前日の平均を示す画面だけが遅い場合は、接続待ち、サーバー処理、結果受信を分けて確認します。同じ SQL でも期間、タグ数、集計間隔が変われば比較条件が変わります。

## 1. 再現条件の記録 {#1-record-reproduction-conditions}

- 遅くなった SQL または入力経路
- 開始・終了時刻とデータベース・ユーザー
- 対象テーブル、時間範囲、行数、結果件数
- 同時セッション・クエリ・Appender 数
- 正常時と問題時の遅延・スループット
- 直前のデプロイ、スキーマ、設定、データ分布の変更

## 2. リソースのボトルネック確認 {#2-check-resource-bottlenecks}

以下は Linux でデバイスとプロセスの状態を確認する例です。`iostat` は sysstat パッケージに含まれます。

```bash
iostat -x 1 5
top -b -n 1
free -h
```

CPU・I/O・メモリは固定しきい値ではなく正常時の基準値と比較します。短時間の急増と継続的な飽和を区別し、OS 指標の時刻をサーバートレースやクエリの時刻と合わせます。

## 3. 実行中の処理確認 {#3-inspect-active-operations}

```sql
SELECT sess_id, id AS stmt_id, state, record_size, query
FROM V$STMT
ORDER BY sess_id, id;

SELECT id, user_name, user_ip, login_time, client_type
FROM V$SESSION
ORDER BY login_time DESC;
```

最初の結果の `SESS_ID` と次の `ID` を照合し、長時間実行中の文のユーザーとクライアントを特定します。同じ SQL が複数の接続から実行されていないかも調べます。終了済みの文は表示されないことがあるので、採取時刻を記録して[サーバーログ](/ja/dbms/operations/admin/diagnosis-observability/#server-log)と照合します。導入版の仮想テーブルの列は machsql の `DESC` で確認します。

## 4. 実行計画と範囲の確認 {#4-check-execution-plans-and-query-ranges}

遅い SELECT は `EXPLAIN` でテーブル、スキャン方式、キー範囲、フィルター、結合を確認します。 TAG・LOG に時間条件があるか、関数や型変換がインデックス範囲の利用を妨げていないかを調べます。

詳細は[クエリと分析の性能調整](/ja/dbms/operations/tuning/performance-query-tuning/)を参照してください。

## 5. 一つだけ変更して再測定する {#5-change-one-factor-and-measure-again}

クエリ、インデックス、バッチ、同時実行数、キャッシュ、設定項目の順に変更候補を絞ります。一度に一つだけ変更し、同じ再現条件で次を比較します。

| 項目 | 比較対象 |
|------|--------|
| クエリ | 応答時間の分布、結果行、実行計画 |
| 入力 | rows/s、サーバー処理応答の遅延、失敗件数 |
| サーバー | CPU、I/O、メモリ、セッション |
| 副作用 | 他のクエリの遅延、入力性能低下、再起動への影響 |

| 実施した変更 | 結果が変わった場合の確認事項 |
|---|---|
| 検索期間の短縮 | 開始時点で必要な直前の観測や累積値も除外したか |
| マスターテーブルとの結合 | 同じキーへの複数一致で行数や合計が増えたか |
| 収集バッチの拡大 | 最後のバッチで失敗・再処理した行を成功件数に含めたか |

効果がない、または副作用が大きい場合は、記録した以前の値に戻します。スキーマやストレージ構造の変更は最後の手段として検討し、先に検証環境と復旧手順を準備します。

## 最終診断チェックリスト {#final-diagnostic-checklist}

- 現在の処理とセッションを正常時の基準値と比較したか。
- 実際の SQL と時間範囲で実行計画を確認したか。
- インデックス・ROLLUP 変更による入力コストを確認したか。
- OS とサーバー指標の時刻を対象処理に合わせたか。
- 設定とスキーマの変更は一度に 1 項目ずつ適用したか。
- 切り戻し用の値と再測定の結果を記録したか
