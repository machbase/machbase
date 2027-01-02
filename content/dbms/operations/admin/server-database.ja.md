---
type: dbms
title: "サーバーの起動・停止とライセンス確認"
weight: 10
toc: true
description: "一時的にサービスを止めるときはサーバープロセスだけを操作します。物理データベースの作成・削除はデータの保持にも影響します。"
aliases:
  - /dbms/operations-configuration-recovery/server-database/
  - /dbms-9.0/operations-configuration-recovery/server-database/
---

[最初の実習](/ja/dbms/backup/first/) · [対象の選択](/ja/dbms/backup/scope/) · [自動実行](/ja/dbms/backup/policy/)

{{< dbms_since >}}

| 作業 | 使用する機能 | 注意点 |
|---|---|---|
| 現在のサーバーの応答を確認 | `machadmin -e` | 稼働状態と実際のクライアント接続をそれぞれ確認 |
| サービスを起動・停止 | `machadmin -u`, `machadmin -s` | 既存の DB の起動・停止に使用 |
| 物理 DB を新規作成 | `machadmin -c` | 空の環境で最初に作成する場合のみ |
| 論理データベースの分離 | [CREATE DATABASE](/ja/dbms/operations/admin/multi-database/) | 8.7.0 以降の Standard Edition で現在のインスタンス内に作成 |
| 物理復元 | [machadmin -r](/ja/dbms/operations/admin/backup-restore-mount/#offline-restore) | サーバーを停止し、物理 DB が存在しない別の復元用ホームで実行 |

<a id="check-the-main-options-ref"></a>

## 主なオプションの確認 {#check-the-main-options}

```bash
"$MACHBASE_HOME/bin/machadmin" -h
```

インストール済みリリースのヘルプを基準に、オプションと影響を確認します。

<a id="start-server"></a>

<a id="start-and-stop-the-server-ref"></a>

## サーバーの起動と停止 {#start-and-stop-the-server}

状態確認は安全に実行できます。

```bash
"$MACHBASE_HOME/bin/machadmin" -e
```

状態表示の PID を確認します。接続できない場合は、再起動を試す前に[サーバーの起動・接続の失敗](/ja/dbms/troubleshooting/server-connection/)を確認します。サービス管理ツールとコマンドラインで同じプロセスを重複して操作しないでください。

| 時点 | 実施内容 | 正常と判断する基準 |
|---|---|---|
| 起動前 | 対象ホーム、DB パス、使用中のポート、現在の状態を照合 | ほかのインスタンスとパスが重複しない |
| 起動後 | インストール用アカウントとアプリで同じインスタンスに接続 | 接続先 DB と基本クエリの結果が想定どおり |
| 停止前 | 新規入力を止め、セッション、バッファ、トランザクションの状態を確認 | 処理中の変更の確定・取消結果と最後に成功した連番を記録 |
| 停止後 | 管理ツールの状態と停止ログを照合 | 正常終了の記録があり、対象プロセスが終了している |

次の項目も確認します。

- 起動前に設定、ライセンス、データパス、空き容量を確認します。
- 既定のポートは 5656 です。変更した場合はアプリと管理ツールの両方で実際の設定値を確認します。
- 正常停止前に新しい接続・入力を止め、実行中のトランザクション、バックアップ、Appender を確認します。
- 強制停止は、正常停止が繰り返し失敗し、復旧への影響を評価した場合だけ使用します。
- 復旧モードを任意に強制せず、エラーと公式の復旧手順を確認します。

コマンド出力はリリースで変わるため、成功メッセージ全体を自動処理の判定条件にしないでください。プロセスの終了コードと実際の接続を併せて確認します。

<a id="create-delete-database"></a>

<a id="physical-instance-database"></a>

## 物理インスタンスのデータベース {#physical-instance-database-2}

`machadmin -c` と `machadmin -d` は、`DBS_PATH` にある物理インスタンスのデータを作成・削除します。論理データベースには[複数データベース](/ja/dbms/operations/admin/multi-database/)の SQL を使用します。

物理データベースの削除・初期化は、インスタンスの全データを失う可能性がある破壊的操作です。起動エラーの解消のためにデータベースを削除・再作成しないでください。まずエラーを診断し、既存データを保護した状態で復旧方法を選びます。

実行前に次の点を確認します。

1. 対象 `MACHBASE_HOME` と `DBS_PATH` の絶対パス
2. サービスとプロセスの完全停止
3. 最新バックアップと隔離環境での復元検証
4. 保持する設定、ライセンス、ログ
5. ロールバックの可否と想定復旧時間
6. インスタンスとパスを変更記録に照らして再確認します。運用環境では別の担当者との相互確認も推奨します。

データディレクトリ内のファイルやメタデータを手動で作成・移動・削除しないでください。

<a id="license"></a>

<a id="install-and-verify-a-license-ref"></a>

## ライセンスのインストールと確認 {#install-and-verify-a-license}

ライセンスファイルは機密情報として扱い、内容や実際のキーを文書、サポート依頼、ログへコピーしないでください。

| 状態 | 方法 |
|------|------|
| サーバー停止中にインストール | 導入済みの [machadmin ライセンスオプション](/ja/dbms/reference/command-line-tools/machadmin/#manage-licenses) |
| サーバー稼働中にインストール | `ALTER SYSTEM INSTALL LICENSE` |
| 適用確認 | `machadmin` のライセンス情報と `V$LICENSE_INFO` |

[Express の容量超過](/ja/dbms/troubleshooting/express-3038/)により新しい SELECT が制限されると、`V$LICENSE_INFO` も読み取れません。サービスを再起動する前にサーバーログを確認してください。

```sql
SELECT *
FROM V$LICENSE_INFO;
```

インストール前に対象のインスタンス、エディション、有効期間、ファイル権限を確認します。オンラインでの適用にはサーバープロセスがそのパスを読み取れる必要があります。更新後は新規接続と必要な機能を検証し、方針に従ってライセンスファイルの原本を保管します。エディション変更時のリソース設定は[ライセンス管理](/ja/dbms/operations/license/)で確認してください。

## 障害原因の特定に必要な情報 {#information-needed-to-diagnose-failures}

- `machadmin -e` の結果と終了コード
- リリース、Edition、`MACHBASE_HOME`
- 実際の設定・データパス
- サーバーの起動・停止時刻
- 最初のエラー前後のサーバーログ
- ファイルシステムの空き容量と権限
- 直前の設定・ライセンス・ストレージ変更

サーバーが起動しないだけで物理データベースを削除したり、初期化による復旧を先に実行したりしないでください。バックアップを保持したまま原因を診断します。
