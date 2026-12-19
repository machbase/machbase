---
type: dbms
title: "サーバー設定の変更と反映の確認"
weight: 40
toc: true
description: "設定ファイルを変更しても値が変わらないときは、適用先、再起動の要否、セッション設定の順に確認します。"
aliases:
  - /dbms/operations-configuration-recovery/configuration/
  - /dbms-9.0/operations-configuration-recovery/configuration/
---

{{< dbms_since >}}

| 現象 | 最初に確認 | 次の作業 |
|---|---|---|
| ファイルを編集しても適用値が変わらない | インスタンスのホームと使用中の設定ファイル | [動的変更と再起動の区別](#runtime-changes-and-restarts-ref) |
| 再起動すると以前の値に戻る | 稼働中の変更がファイルにも反映されたか | 維持する値と以前の設定ファイルを照合 |
| 特定のアプリだけ時刻が異なる | セッションと接続プールのタイムゾーン | [実際のセッション設定の確認](#server-timezone) |
| Express のリソース上限が変わらない | [ライセンスごとの固定設定](/ja/dbms/operations/license/) | エディションの規定と変更可否を確認 |

例えば Standard Edition の PVO キャッシュは、稼働中に有効・無効や最大メモリ量を変更できます。シャード数の変更には再起動が必要です。[キャッシュ設定別の条件](/ja/dbms/reference/configuration/pvo-cache/)と[サーバー設定リファレンス](/ja/dbms/reference/configuration/configuration/)で正確なキー名を確認します。

<a id="file-config-configuration"></a>

## 設定ファイル {#configuration-file}

既定の設定ファイルは `$MACHBASE_HOME/conf/machbase.conf` です。パッケージやサービス構成によって別ファイルを使う場合があるため、起動コマンドと実環境を確認します。

変更前に次を記録します。

- ファイルパス、所有者、権限
- 変更対象のファイル内の値と `V$PROPERTY` の現在値
- 単位と許容範囲
- 実行時変更の可否と再起動の要否
- 関連ノード・インスタンスの範囲
- ロールバック値と検証 SQL

パスワード、AUTH KEY、ライセンス内容は、通常の設定バックアップや作業記録に含めないでください。

<a id="alter-start-restart-configuration-runtime"></a>

<a id="runtime-changes-and-restarts-ref"></a>

## 実行中の変更と再起動 {#runtime-changes-and-restarts}

`ALTER SYSTEM SET` で実行時に変更できるのは、対応する一部のプロパティだけです。文書に例があるという理由で、任意のプロパティを変更しないでください。

```sql
SELECT NAME, VALUE FROM V$PROPERTY ORDER BY NAME;
```

1. 設定リファレンスで動的変更の対応を確認します。
2. メンテナンス範囲と影響する接続・クエリを定めます。
3. 現在値を保存します。
4. 検証環境、または負荷を限定した環境で、設定を一つだけ変更します。
5. 応答時間、スループット、メモリ・I/O、エラーを比較します。
6. 採用する値は設定ファイルにも反映し、再起動後に戻らないようにします。
7. 再起動後、`V$PROPERTY` と機能テストで適用を確認します。

<a id="parameters-configuration"></a>

<a id="find-a-configuration-property-ref"></a>

## 設定プロパティの検索 {#find-a-configuration-property}

```sql
SELECT NAME, VALUE FROM V$PROPERTY
WHERE NAME LIKE 'PVO_CACHE%' ORDER BY NAME;
```

結果が空の場合は、入力ミス、サーバーのバージョン、エディション、キーのサポート終了を確認します。[バージョン別の変更点](/ja/dbms/reference/support-scope-constraints/compatibility-version/)で、無視される旧設定とエラーになる設定を区別します。正確な名前が分かる場合は `NAME = '...'` で照会します。似た名前から推測して設定しないでください。

<a id="memory-configuration"></a>

<a id="memory-configuration-2-ref"></a>

## メモリ設定 {#memory-configuration-2}

プロセスの上限、テーブルスペース、キャッシュ、入力バッファ、クエリやセッションの一時メモリをまとめて見積もります。OS や同じホストの別のプロセスが使うメモリも確保してください。

- 通常・ピーク負荷時の常駐メモリと利用可能メモリ
- スワップの有無と増加時刻
- 同時クエリ・Appender・セッション数
- PVO、Min-Max、LOOKUP・VOLATILE などのキャッシュ使用量
- インデックス作成、ソート、集計などの一時処理

固定比率や例のバイト数をそのまま適用しないでください。

<a id="network-session-configuration"></a>

<a id="network-and-sessions-ref"></a>

## ネットワークとセッション {#network-and-sessions}

アプリの接続数と障害の影響を分離する要件に合わせて、待ち受けアドレスとポート、最大セッション数、接続とクエリのタイムアウトを決めます。ファイアウォールとバインド先を個別に確認し、セッション数の上限を上げる前に接続の解放漏れとプール設定を確認します。

```sql
SELECT ID, USER_NAME, USER_IP, LOGIN_TIME, CLIENT_TYPE
FROM V$SESSION ORDER BY LOGIN_TIME DESC;
```

<a id="storage-checkpoint-configuration"></a>

<a id="storage-and-checkpoints-ref"></a>

## ストレージとチェックポイント {#storage-and-checkpoints}

`DBS_PATH`、チェックポイント、direct I/O、I/O スレッドの設定は、データの場所と復旧時間に直接影響します。運用データファイルを手動で移動したり、別のパスを推測したりしないでください。

- 実際のデータ・バックアップパスとファイルシステムを確認します。
- 同じ期間のチェックポイント時間とデバイス遅延を比較します。
- 再起動が必要な設定には、サービス停止・復旧手順を準備します。
- 変更後に正常な再起動、バックアップ、復元を検証します。

<a id="timezone"></a>

## タイムゾーン {#time-zones}

{{< dbms_since "v9.0.0" >}} 以下は UTC の同一時点を地域別に表示した例です。

{{< dbms-lab "timezone" "同じ瞬間を UTC、ソウル、ニューヨーク、ベルリンで比較" >}}

時刻が 9 時間ずれるときは、1 件の元の時刻と入力ツールおよび検索セッションのタイムゾーンを照合します。例えば UTC の 00 時と KST の 09 時は同じ瞬間です。現地表示だけの違いで再入力すると、データが重複するおそれがあります。エポックの単位と `DATETIME` の精度も確認してください。

<a id="timezone-server-configuration"></a>
<a id="timezone-timezone-server-configuration"></a>

<a id="server-timezone"></a>

## サーバーとセッションのタイムゾーン {#server-and-session-time-zones}

サーバーのデフォルトタイムゾーンと、クライアントが選択したセッションタイムゾーンを区別します。アプリケーションの文字列入出力基準は対応する接続オプションで明示し、新しい接続の `SHOW TIMEZONE` とサンプル `DATETIME` クエリで確認します。設定方法は [タイムゾーン設定](/ja/dbms/reference/configuration/configuration-timezone/)を参照してください。既存接続のセッション設定は自動では変わりません。

<a id="machsql-z"></a>
<a id="timezone-machsql-z"></a>

## machsql `-z` {#machsql--z}

以下では `MACH_SAMPLE_PASSWORD` に実習用アカウントのパスワードを設定しています。コマンドの引数がプロセス一覧に表示される場合があるので、共有ホストでは注意してください。対話形式の machsql でパスワードの入力を求めるには `-p "$MACH_SAMPLE_PASSWORD"` を省略します。

```bash
"$MACHBASE_HOME/bin/machsql" -s 127.0.0.1 -P 5656 \
  -u APP_USER -p "$MACH_SAMPLE_PASSWORD" -z +0900
```

入力・出力文字列が指定したオフセットで解釈・表示されることをサンプルで確認します。

<a id="machloader-z"></a>
<a id="timezone-machloader-z"></a>

## machloader `-z` {#machloader--z}

このコマンドは実際にデータを書き込みます。空の実習用テーブルとヘッダーのないファイルを使ってください。

```bash
"$MACHBASE_HOME/bin/machloader" -s 127.0.0.1 -P 5656 \
  -u APP_USER -p "$MACH_SAMPLE_PASSWORD" -z +0900 \
  -i -t SENSOR_LOG -d /data/sensor.csv
```

元の CSV のタイムゾーンと日時形式を併せて文書化します。

<a id="connection-cli-jdbc-net-timezone"></a>
<a id="timezone-connection-cli-jdbc-net-timezone"></a>

<a id="sdk-connection-timezone"></a>

## SDK 接続のタイムゾーン {#sdk-connection-time-zones}

[開発と連携](/ja/dbms/connect/)で SDK の接続オプションを確認します。新しい接続とプールから再利用した接続が同じデータを同じタイムゾーンで表示するかを照合します。

## 変更記録 {#change-record}

| 項目 | 記録 |
|------|------|
| 対象 | ホスト、インスタンス、ノード、データベース |
| 変更 | プロパティと変更前後の値 |
| 根拠 | 基準値と目標 |
| 適用時点 | 実行時または再起動 |
| 検証 | SQL、ワークロード、OS 指標 |
| ロールバック | 値、実行順序、担当者 |

未確認の推奨値や旧リリースの既定値を、現在の設定として扱わないでください。
