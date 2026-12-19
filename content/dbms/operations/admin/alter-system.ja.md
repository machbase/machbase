---
type: dbms
title: "ALTER SYSTEM によるサーバー操作"
weight: 50
toc: true
description: "操作の対象と影響範囲を確かめ、実行直後に何を確認すればよいかを整理します。"
aliases:
  - /dbms/operations-configuration-recovery/alter-system/
  - /dbms-9.0/operations-configuration-recovery/alter-system/
---

{{< dbms_since >}}

| 状況 | 最初に検討するコマンド | 実行後の確認事項 |
|---|---|---|
| 特定のクエリだけを中断 | [CANCEL SESSION](#kill-cancel-session) | 対象の文が終了し、接続を再利用できること |
| 特定の接続を切断 | [KILL SESSION](#kill-cancel-session) | 接続が終了し、未確定の変更がどうなったか |
| ディスク使用量の統計が一致しない | [CHECK DISK_USAGE](#check-disk-usage) | `V$STORAGE` の LOG ファイル統計 |
| ファイルシステムのスナップショットを準備 | [FREEZE と UNFREEZE](#freeze-unfreeze) | 書き込みが再開したこと |
| 有効なライセンスに更新 | [INSTALL LICENSE](#install-license) | 適用されたエディションとリソース設定 |
| キャッシュの消去直後だけ遅い | [PVO](#flush-pvo-cache) と [ページキャッシュ](#flush-page-cache) の影響 | 実行計画の再作成とディスク読み取り |

目的に合うコマンドだけを選び、一覧を上から順に実行しないでください。現在の接続だけを変更する場合は、[ALTER SESSION](/ja/dbms/sql/syntax/system-session-alter-syntax/#alter-session) の対応範囲を確認します。

## 共通手順 {#common-procedure}

1. 現在のサーバー、データベース、リリースを確認します。
2. 関連セッション、文、バックアップ、チェックポイントの状態を記録します。
3. ほかの処理が待たされる可能性と、ディスクの読み書きやメモリへの影響を確認します。
4. メンテナンス時間と失敗時の対応を決めます。
5. 実行直後に結果、関連仮想テーブル、ログを確認します。

## CHECKPOINT {#checkpoint}

```text
ALTER SYSTEM CHECKPOINT;
```

チェックポイントはストレージ I/O を増加させることがあります。バックアップ・停止前に必要性を検討し、同時に行う大量入力やクエリへの影響を観察します。単に遅いという理由で繰り返し実行しないでください。

<a id="check-disk-usage"></a>

## CHECK DISK_USAGE {#check-disk_usage}

```text
ALTER SYSTEM CHECK DISK_USAGE;
```

プロセス停止や停電の後に LOG のファイル統計が一致しない場合は、`V$STORAGE.DC_TABLE_FILE_SIZE` を再計算します。実行前にファイルシステムとマウント状態を確認し、実行後に数値とログを照合します。内部ファイルを直接編集しないでください。

このコマンドで Express の検索制限が即座に解除されるわけではありません。`ERR-03038` に `DBS storage` が含まれる場合は、[Express の容量確認](/ja/dbms/troubleshooting/express-3038/)に進んでください。

## INSTALL LICENSE {#install-license}

既定の場所にあるファイル、またはサーバーから読み取れる絶対パスのどちらか一つを指定します。

```text
ALTER SYSTEM INSTALL LICENSE;
ALTER SYSTEM INSTALL LICENSE = '/absolute/path/license.dat';
```

ライセンスファイルの入手元、対象インスタンス、エディション、有効期限を確認します。ファイルの権限を制限し、内容を文書やログに転記しないでください。インストール後に `V$LICENSE_INFO` と新しい接続で適用を確認します。エディション変更に伴うリソース設定の反映時期は[ライセンスの案内](/ja/dbms/operations/license/)を参照してください。

<a id="kill-cancel-session"></a>

## KILL と CANCEL SESSION {#kill-and-cancel-session}

`session_id` には `V$SESSION.ID` を使います。`V$STMT` で対象の文を見つけた場合は、`SESS_ID` と一致することを確認してください。文自体の ID と混同しないでください。

実行中の文だけを中断して接続を維持する場合に使います。

```text
ALTER SYSTEM CANCEL SESSION session_id;
```

接続自体を終了する必要がある場合に限り使用します。

```text
ALTER SYSTEM KILL SESSION session_id;
```

まず `V$SESSION` と `V$STMT` でユーザー、クライアント IP、SQL、状態を確認します。実行中の文を止める場合は `CANCEL`、接続自体の終了が必要なら `KILL` を検討します。トランザクション、Appender、アプリケーションの再試行が引き起こす重複とロールバックへの影響を確認します。

<a id="freeze-unfreeze"></a>

## FREEZE と UNFREEZE {#freeze-and-unfreeze}

```text
ALTER SYSTEM FREEZE;
ALTER SYSTEM UNFREEZE;
```

`FREEZE` は DML を一時停止し、`UNFREEZE` で再開します。[オンラインバックアップ](/ja/dbms/operations/admin/backup-restore-mount/)で要件を満たせないファイルシステムのスナップショットに限って検討します。実行前に、許容する読み書きの範囲と最長停止時間を決め、どのエラーが起きても `UNFREEZE` を実行する担当者と確認手順を用意します。失敗時にも書き込みの再開と保留されていた要求の処理結果を確認してください。

## FLUSH AGER {#flush-ager}

```text
ALTER SYSTEM FLUSH AGER;
```

削除済み領域の回収遅延を調査する際に、使用を検討します。保持ポリシー、DELETE の状態、ストレージの余裕を先に確認し、正常なバックグラウンド処理を繰り返し強制しないでください。

<a id="flush-pvo-cache"></a>

## FLUSH PVO_CACHE {#flush-pvo_cache}

```text
ALTER SYSTEM FLUSH PVO_CACHE;
```

実行計画キャッシュを消去すると、後続クエリが再解析・再最適化されます。スキーマや実行計画の問題を切り分ける場合だけ実行し、同時クエリの一時的な遅延増大を観察します。継続的な性能問題の対策としてキャッシュ消去を使わないでください。

<a id="flush-sys-stat"></a>

## FLUSH SYS_STAT {#flush-sys_stat}

```text
ALTER SYSTEM FLUSH SYS_STAT;
```

累積統計を初期化する前に、必要な基準値を保存します。初期化時刻を監視に記録し、変化率計算や障害分析が不正確にならないようにします。

<a id="flush-page-cache"></a>

## FLUSH PAGE_CACHE {#flush-page_cache}

```text
ALTER SYSTEM FLUSH PAGE_CACHE;
```

ページキャッシュを消去すると、後続のクエリでデータの再読み込みが必要になる場合があります。[キャッシュとメモリの診断](/ja/dbms/operations/tuning/cache-tuning-memory/)でキャッシュが満たされる前後を比較してください。負荷がピークの時間帯に繰り返し実行しないでください。

## 権限と監査 {#privileges-and-auditing}

必要最小限の管理権限を持つアカウントで実行し、コマンド、対象、時刻、実行者、理由、結果を監査記録に残します。例のセッション ID、パス、設定値をそのまま運用環境に使わないでください。
