---
type: dbms
toc: true
title: 8.7 から 9.0 への移行
weight: 10
description: 新しいエンジンで既存サーバーのファイルを直接開けるか確認します。物理形式が異なる場合は、既存環境でデータを論理エクスポートします。
---

> **グローバルステージへの移行前**　Standard の QP カタログ形式 4 は旧形式の DB とバックアップを直接使用できません。[原本の保管と新規 DB の準備](/ja/dbms/stage/restore/#format)を確認します。

{{< dbms_version_status "changed" "v9.0.0" >}}

> 8.7 の物理 DB やバックアップを 9.0 でそのまま起動、マウント、復元することはできません。
> 既存環境と復元可能なバックアップを保管し、別に作成した新しい DB へ移行してください。

{{< dbms-path "移行の流れ" "現行バージョンを記録" "論理エクスポート" "新 DB に取込" "業務結果を照合" "切替を判断" >}}

8.5 から移行する場合は、[8.7 でサポートを終了した機能](/ja/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870)と [9.0 での終了項目](/ja/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-900)を順に確認してください。古い設定キーには拒否されるものと、受け付けても無視されるものがあります。たとえば 9.0 では `COLLECTOR_TIMEOUT_SEC` が `V$PROPERTY` に表示されても設定値は使われません。

## 1. 影響を受けるファイルとプログラムを確認する {#1-identify-affected-files-and-programs}

| 構成要素 | 8.7 | 9.0 | 確認事項 |
|---|---|---|---|
| Standard META | 17.0 | 19.0 | 新しいインスタンスとストレージを用意 |
| Cluster META | 17.0 | 18.0 | 構成ノードとサポート対象の移行方法を確認 |
| ネイティブプロトコル | 4.0.4 | 4.0.5 | 新しい型、配列、NULL、バインドを確認 |

META のメジャーとマイナーの両方を照合します。8.5 系も[物理互換性の表](/ja/dbms/reference/support-scope-constraints/compatibility-version/#dbms-90-array-meta)で確認できます。ドライバーで従来の SQL が動くことだけで物理ファイルの互換性を判断しないでください。

### 旧ストレージ形式の識別と移行 {#storage-format}

旧テスト環境に `transaction.pg` があれば、DB を作成したバージョンを確認します。9.0 の `transaction.store` には自動変換されません。

1. 旧バージョンでスキーマとデータを出力し、元の DB を保管します。
2. 別の空のパスに新しい DB を作成して移行します。旧ストレージが残ったパスでは作成やオフライン復元が拒否される場合があります。
3. 行数、代表値、索引、業務クエリの結果を照合してから切り替えます。

名前変更だけで移行したり `STORE_VERSION` や `global/store_control` を編集したりしないでください。起動できない場合はマウントと権限を先に確認します。

## 2. アプリケーションの修正点を確認する {#2-review-the-application-before-switching}

| 従来のコードや運用 | 修正内容 |
|---|---|
| 1 回の要求で SQL を 2 文送信 | 1 文ずつ呼び出す。エラー 2850 ではどちらも実行されない |
| DML と DDL をまとめて ROLLBACK で取り消す | [DDL の前後で処理を分け](/ja/dbms/architecture/visibility/)、残った行を確認する |
| 小数秒 .1 を 1 ミリ秒とみなす | [ISO 解釈と明示書式](/ja/dbms/sql/functions/datetime/#iso90)を比較する。自動認識では 100 ミリ秒 |
| 配列長を固定サイズまたは INTEGER としてバインド | 実際の長さを確認し、[ARRAY_LENGTH](/ja/dbms/sql/functions/array-length/) の結果を LONG として取得 |
| ロガーやアラームアプリでエラー文だけを解析 | [エラー番号と SQLSTATE](/ja/dbms/reference/error-codes/#sqlstate) の両方を照合 |
| 古い設定ファイルをそのままコピー | [サポート終了と無視される設定](/ja/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-900)を区別 |

## 3. 切替を承認する前に照合する {#3-verify-before-cutover}

既存環境で利用できるツールでデータとスキーマを出力します。旧バージョンでは新機能の COPY を前提にしないでください。[出力と取込の手順](/ja/dbms/operations/install/upgrade/#storage-format-migration)に沿って移行した後、次の結果を照合します。

- テーブル別の行数、機器別の最初と最後の時刻、NULL の件数、単位
- アカウントと権限、主キー、インデックス、集計、保存ポリシー
- アプリが送信した最初の INSERT と最後の SELECT の結果型
- エラー処理、復旧手順、切戻し先、切替後に受信した行の扱い

差異が残っている場合はサービスを切り替えず、[移行後の確認](/ja/dbms/operations/install/upgrade/#upgrade-90-check)に従ってください。
