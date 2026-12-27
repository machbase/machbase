---
type: dbms
title: "ログ、セッション、ストレージの照合"
weight: 20
toc: true
description: "障害の発生時刻を手がかりに、サーバーログ、ユーザーセッション、実行中の SQL、リソースの状況を照合します。"
aliases:
  - /dbms/operations-configuration-recovery/diagnosis-observability/
  - /dbms-9.0/operations-configuration-recovery/diagnosis-observability/
---

{{< dbms_since >}}

| 調べたいこと | 最初に見る情報 | この情報だけでは分からないこと |
|---|---|---|
| 長時間実行中の要求はどれか | [セッションと実行中の文](#execution-session) | すでに終了した文の全履歴 |
| ログと監視画面のディスク使用量が異なる理由 | [ファイルシステム、ストレージ、ライセンスの集計基準](#capacity-disk) | 内部ファイルを手動で削除してよいか |
| メモリ不足の影響を受ける利用者 | [サーバーと OS の状態](#memory-capacity) | 個々のクエリの負荷と同時要求の影響 |
| バックアップから復旧できるか | [別環境での復元検証](#validation-backup) | バックアップの成功メッセージだけでは判断できないデータの整合性 |

`M$` メタデータテーブルではオブジェクト定義を、`V$` 仮想テーブルでは現在の状態を確認します。

<a id="log-diagnosis-logs"></a>

## 診断とログ {#diagnostics-and-logs}

1. 問題の開始・終了時刻とクライアント情報を記録します。
2. `machadmin -e` でサーバー応答を確認します。
3. `V$SESSION` と `V$STMT` から関連処理を探します。
4. 症状に応じてストレージ・メモリ・ROLLUP などの仮想テーブルを確認します。
5. 同じ時刻のサーバー・クライアント・loader ログを比較します。
6. 変更前に現在の設定と基準値を保存します。

<a id="configuration-trace-log"></a>
<a id="log-diagnosis-logs-configuration-trace-log"></a>

<a id="trace-log-configuration-ref"></a>

## トレースログ設定 {#trace-log-configuration}

トレースレベル、ファイルサイズ、保持設定は、障害分析に必要な範囲だけを調整します。 [設定リファレンス](/ja/dbms/reference/configuration/configuration/)で、現行リリースのプロパティ名、許容値、再起動の要否を確認します。機密 SQL やデータが記録され得るため、ログのアクセス権限と保持期間を設定します。

<a id="log-server-logs"></a>
<a id="log-diagnosis-logs-log-server-logs"></a>

<a id="server-log"></a>

## サーバーログ {#server-logs}

既定のトレースディレクトリは `$MACHBASE_HOME/trc` です。ファイル名が固定とは考えず、実際のディレクトリと設定値を確認します。

```bash
ls -lh "$MACHBASE_HOME/trc"
tail -n 200 "$MACHBASE_HOME/trc/machbase.trc"
```

エラー文字列を数えるだけでなく、最初のエラー、直前の警告、起動・停止、チェックポイント・ストレージのイベントを時系列で確認します。手動コマンドでログを一括削除しないでください。

<a id="log-logs-machsql"></a>
<a id="log-diagnosis-logs-log-logs-machsql"></a>

<a id="machsql-log"></a>

## machsql ログ {#machsql-logs}

`machsql.history` には認証情報や機密 SQL が残ることがあります。運用アカウントの履歴ファイル権限を制限し、共有前に内容を確認します。再現 SQL は、対象データベース、実行時刻、結果・エラーとともに保存します。

<a id="log-logs-machloader"></a>
<a id="log-diagnosis-logs-log-logs-machloader"></a>

<a id="machloader-log"></a>

## machloader ログ {#machloader-logs}

大量ロードでは、終了コード、サマリー、ログ、失敗行ファイルをまとめて確認します。

- スキーマと入力列数・順序
- 区切り文字、引用符、エンコーディング
- NULL と DATETIME の形式
- 最初の失敗行と繰り返すエラーコード
- 最終的な成功・失敗件数

失敗行ファイル全体をそのまま再実行しないでください。原因を修正したサンプルで検証し、失敗行だけを再処理します。

<a id="item"></a>

<a id="metadata-table"></a>

## メタデータテーブル {#metadata-tables}

`M$SYS_TABLES`、`M$SYS_COLUMNS`、`M$SYS_INDEXES` などで現在のデータベースのスキーマを確認します。名前だけで結合せず、データベース ID、所有者 ID、オブジェクト ID を含めます。予約オブジェクト名や内部テーブル構造にアプリケーションが依存しないようにします。

<a id="item-2"></a>

<a id="virtual-table"></a>

## 仮想テーブル {#virtual-tables}

まず現行リリースの実際の列を確認します。

```sql
SELECT * FROM V$SESSION LIMIT 1;
SELECT * FROM V$STMT LIMIT 1;
SELECT * FROM V$PROPERTY LIMIT 1;
SELECT * FROM V$STORAGE_USAGE LIMIT 1;
SELECT * FROM V$SYSMEM LIMIT 1;
SELECT * FROM V$ROLLUP LIMIT 1;
SELECT * FROM V$LICENSE_INFO LIMIT 1;
```

一覧と列の意味は[システムカタログ](/ja/dbms/reference/system-catalog/virtual-table-full/)を参照してください。

<a id="monitoring-capacity"></a>

## 監視と容量管理 {#monitoring-and-capacity-management}

アラートは固定しきい値よりも、正常時の基準値、増加率、業務ピーク負荷、復旧の余裕を基準に設定します。ファイルシステムとデータベースの使用量を併せて確認し、バックアップ・エクスポートの別領域も含めます。

<a id="status-check-state-server"></a>
<a id="monitoring-capacity-status-check-state-server"></a>

<a id="server-state-ref"></a>

## サーバー状態 {#server-state}

```bash
"$MACHBASE_HOME/bin/machadmin" -e
```

プロセスが存在するだけで正常とは判断しません。ネイティブ接続、軽量 SQL、直近のサーバーログも確認します。

<a id="execution-session"></a>
<a id="monitoring-capacity-execution-session"></a>

<a id="sessions-and-running-sql-ref"></a>

## セッションと実行 SQL {#sessions-and-running-sql}

```sql
SELECT id, user_name, user_ip, login_time, client_type
FROM V$SESSION
ORDER BY login_time DESC;

SELECT sess_id, id AS stmt_id, state, record_size, query
FROM V$STMT
ORDER BY sess_id, id;
```

最初のクエリの `ID` と二つ目の `SESS_ID` を照合します。二つ目の `stmt_id` は文の番号です。1 セッションに複数の文がある場合は、時刻、実行状態、アプリ、クエリも照合してください。`RECORD_SIZE` は結果レコードのサイズです。読み取った行数として扱わないでください。

大量の結果の転送とロック待ちのどちらが原因かを調べてから、[文のキャンセルと接続の終了](/ja/dbms/operations/admin/alter-system/#kill-cancel-session)を使い分けます。

<a id="capacity-disk"></a>
<a id="monitoring-capacity-capacity-disk"></a>

<a id="disk-capacity-ref"></a>

## ディスク容量 {#disk-capacity}

```bash
df -h "$MACHBASE_HOME"
du -sh "$MACHBASE_HOME/dbs"
```

上の例は、既定のデータパスとホームが同じファイルシステムにある場合です。`DBS_PATH` が別の場所にある場合は、両方のコマンドで実際のデータパスを指定します。

| 確認手段 | 測定範囲 |
|---|---|
| `df -h` | 指定パスを含むファイルシステム全体の使用量と空き容量 |
| `du -sh` | 指定ディレクトリ配下に割り当てられたディスク容量 |
| `V$STORAGE_USAGE` | DB ストレージを置くファイルシステムの容量と使用率の上限 |
| `V$STORAGE` | テーブルやインデックスなど、DB が集計した構成要素別のファイル情報 |
| Express の `V$LICENSE_INFO` | 直近の確認に成功した時点の DBS 使用量または超過状態 |

バックアップと運用 DB が同じデバイスにあっても、`DBS_PATH` の外にあるバックアップはファイルシステムの空き容量だけを減らす場合があります。一方、テーブルとインデックスの合計に `transaction.store` などが含まれないことがあります。`ERR-03038` に `DBS storage` が含まれる場合は [Express の判定基準](/ja/dbms/troubleshooting/express-3038/)を確認します。SYS も SELECT が制限される場合があるため、まず[サーバーログ](#server-log)を確認してください。内部ファイルは直接変更・削除しないでください。

<a id="memory-capacity"></a>
<a id="monitoring-capacity-memory-capacity"></a>

<a id="memory"></a>

## メモリ {#memory-2}

OS の空きメモリとスワップ、`V$SYSMEM`、キャッシュ、クエリの同時実行数を照合します。複数のアプリが検索を始める時刻と重なるなら、まず同時実行数を減らして原因を確認します。[メモリ不足の診断](/ja/dbms/troubleshooting/performance/#memory-out-of)で、ソート、結果の受信、プロセス全体のメモリを分けて確認してください。

### TRANSACTION のメモリ診断 {#store-memory}

Linux Standard では `V$SYSMEM` の `SM_SX_DB` でトランザクションストレージのメモリを確認します。

```sql
SELECT NAME, USAGE, MAX_USAGE
FROM V$SYSMEM
WHERE NAME = 'SM_SX_DB';
```

`USAGE` は現在の計測量、`MAX_USAGE` は最大計測量です。共有バッファのほか、ヒープ、共有メモリ、終了用予約領域も含みます。再利用するブロックはクエリ終了後も計上される場合があります。
OS のページキャッシュは含みません。メモリ不足時はプロセス全体の使用量と `PROCESS_MAX_SIZE` を照合し、[共有バッファとアイドルセッションプール](/ja/dbms/reference/configuration/configuration/#tx-table-buffer-size)を別々に確認します。

<a id="validation-backup"></a>
<a id="monitoring-capacity-validation-backup"></a>

<a id="backup-validation-ref"></a>

## バックアップ検証 {#backup-validation}

バックアップのパス、サイズ、完了状態を記録します。マウントして代表値を照合した後、別の環境で[復元を検証](/ja/dbms/operations/admin/backup-restore-mount/#recovery-validation-checklist)し、主要なテーブル、行数、期間、業務クエリを確認します。

<a id="failure"></a>
<a id="monitoring-capacity-failure"></a>

## 障害資料の収集 {#collect-diagnostic-information}

- リリースと Edition
- 発生時刻とタイムゾーン
- 再現コマンドとデータベース・ユーザー
- サーバー・クライアント・loader ログ
- 関連仮想テーブルの結果
- OS の CPU・I/O・メモリ・ディスク
- 直近のスキーマ・設定・デプロイ変更
- 試行済みの対策と結果

認証情報、AUTH KEY、個人情報、機密の元データはサポート資料から除去します。

## 取り消し要求が届かない場合 {#when-cancellation-cannot-reach-the-server}

{{< dbms_since "v9.0.0" >}}

取り消しには別の TCP 接続が必要です。MAX_SESSION_COUNT の空きと Cluster の元の Broker への経路を確認します。サーバーが切断を検出すると実行中またはロック待ちの文を取り消します。

[実行の取り消し](/ja/dbms/connect/concepts-common/#cancel90)
