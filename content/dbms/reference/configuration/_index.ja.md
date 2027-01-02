---
type: dbms
title: "サーバー設定の調べ方"
weight: 20
toc: true
description: "起動時の設定ファイルと組み込みの既定値を、現在のサーバー設定やセッション設定と照合し、適用範囲を確認します。"
nextstep: reference/configuration/configuration
aliases:
  - /dbms-9.0/reference/configuration/
---

**サーバー設定**は接続ポート、メモリー上限、保存先などの動作条件を決めます。動的な変更や再起動の要否により、設定ファイルの値と適用中の値は異なることがあります。

設備の収集プログラムが接続できない場合は、まず接続先のアドレスと **サーバーが実際に使用するポート** を確認してください。同じホストにサーバーが 2 つあると、一方の設定ファイルを変え、もう一方のインスタンスの値を照会している可能性があります。SQL を実行できない場合は[サーバー起動と接続の診断](/ja/dbms/troubleshooting/server-connection/)から始めてください。

{{< dbms-path "設定の確認順序" "サーバーホームと接続ポート" "エディションとライセンス" "サーバーの既定値と適用値" "セッション値" "変更方法" >}}

{{< dbms_since >}}

サーバーの起動設定ファイルは `$MACHBASE_HOME/conf/machbase.conf` です。配布ファイルの設定値、サーバーの組み込み既定値、稼働中のサーバーや接続が使う値は異なる場合があります。

| 現場の疑問 | 先に確認する項目 |
|---|---|
| ポート 5656 に接続できない | [PORT_NO と BIND_IP_ADDRESS](/ja/dbms/reference/configuration/configuration/#basic-server-settings)、Cluster では [Broker のサービスポート](/ja/dbms/reference/configuration/configuration-2/#broker-settings) |
| ダッシュボードの検索が中断する、スキーマ変更が待たされる | [3 種類のタイムアウト](/ja/dbms/reference/configuration/configuration/#timeout-scope)と[接続ごとの値](/ja/dbms/reference/system-catalog/virtual/#vsession) |
| メモリ上限に 16 TiB と表示される | [設定上限と現在の使用量](/ja/dbms/reference/configuration/configuration/#memory-budget)、[Express のポリシー](/ja/dbms/operations/license/) |
| 日付が前日で表示される | [セッションのタイムゾーンと入力時差](/ja/dbms/reference/configuration/configuration-timezone/#session-zone) |
| ディスク全体の使用量と Express の警告が異なる | [ストレージの使用率と DBS 使用量](/ja/dbms/reference/system-catalog/virtual/#vstorage_usage) |
| ファイルを数行読むだけでも一時領域が必要になる | [リモート READ の一時領域](/ja/dbms/reference/configuration/configuration/#read-remote-properties)と[部分読み取りの条件](/ja/dbms/files/read/remote-read/ranges/#conditions) |

## 下位セクション {#subsections}

| セクション | 説明 |
|------|------|
| [設定プロパティ一覧](/ja/dbms/reference/configuration/configuration/) | Standard の主な設定と単位、稼働中に変更できる項目 |
| [クラスタ設定のプロパティ一覧](/ja/dbms/reference/configuration/configuration-2/) | Coordinator、Deployer、Lookup、Broker、Warehouse の接続目的とポート |
| [PVO キャッシュ設定一覧](/ja/dbms/reference/configuration/pvo-cache/) | SQL 実行計画キャッシュ（PVO Statement Cache）のプロパティ |
| [タイムゾーン設定一覧](/ja/dbms/reference/configuration/configuration-timezone/) | タイムゾーンのプロパティとクライアント別の設定方法 |

## プロパティの確認方法 {#checking-property-values}

まず接続先サーバーの種類とバージョンを確認します。以下は 9.0 で使用できるクエリです。

```sql
SELECT edition, binary_signature, tx_savepoints FROM v$version;
```

`EDITION` はサーバーのエディションです。たとえば Standard で `TX_SAVEPOINTS` が 1 ならセーブポイントに対応しています。Express の適用有無とストレージ上限は[ライセンス情報](/ja/dbms/reference/system-catalog/virtual/#vlicense_info)で別途確認します。

サーバー実行中のプロパティ値は、`v$property` システムビューで確認します。

```sql
-- すべてのプロパティを参照
SELECT name, value, type FROM v$property ORDER BY name;

-- 特定のプロパティを参照
SELECT name, value, min, max
  FROM v$property
 WHERE name = 'PORT_NO';
```

現在値とサーバーの組み込み既定値を一緒に見るには、調べる項目だけを選択してください。

```sql
SELECT name, value, type, deflt, min, max
FROM v$property
WHERE name IN ('PORT_NO', 'MAX_SESSION_COUNT', 'SESSION_IDLE_TIMEOUT_SEC',
               'SESSION_QUERY_TIMEOUT_SEC', 'DDL_LOCK_TIMEOUT', 'SQL_LOGGING')
ORDER BY name;
```

| 表示 | 読み方 |
|---|---|
| `VALUE` | 接続中のサーバーが使用する値。セッションで上書きした値は [V$SESSION](/ja/dbms/reference/system-catalog/virtual/#vsession) で確認 |
| `DEFLT` | サーバーの組み込み既定値。設定ファイルに記載された値とは別 |
| `TYPE` | 設定値の型。BOOLEAN は `TRUE` または `FALSE` と表示される場合がある |
| `MIN`·`MAX` | 数値型の許容範囲。文字型と BOOLEAN では NULL の場合があり、稼働中の変更可否とは別 |

たとえば `PORT_NO` の `DEFLT` が 5656 でも、`VALUE` が異なるならクライアントでは実際の適用ポートを使います。現在値と既定値が一致しても、設定ファイルにその値が明記されているかどうかは、この照会だけではわかりません。[ページキャッシュ設定の実例](/ja/dbms/reference/configuration/configuration/#memory-budget)を参照してください。

## 動的に変更できるプロパティ {#settings-you-can-change-at-runtime}

以下の例は **サーバー全体の値を変更します**。照会だけなら省略してください。`SYS` または対象データベースの `ALTER` 権限を確認したうえで、実習専用の環境で必要な 1 文だけを実行します。変更前に `VALUE` を記録し、[動的変更の対象と制約](/ja/dbms/reference/configuration/configuration/#dynamic-keys)を確認してください。

```sql
ALTER SYSTEM SET TRACE_LOG_LEVEL = 3;
ALTER SYSTEM SET PVO_CACHE_MAX_MEMORY_SIZE = 536870912;
```

同じサーバーで `V$PROPERTY` の `VALUE` を再確認してください。テスト後は元の値に戻します。次回の起動後も設定を維持するには、該当ノードの設定ファイルにも反映してください。`ERR-02290` が発生したら、稼働中の変更が可能なキーか、ライセンスで値が固定されていないかを確認します。

## SQL ログの設定 {#sql-logging}

SQL トレースログと新規セッションに適用されるサーバーの既定値については、[SQL_LOGGING](/ja/dbms/reference/configuration/configuration/#sql_logging)を参照してください。

## IVF メモリの設定 {#ivf-memory-settings}

[VECTOR_IVF_MEMORY_LIMIT](/ja/dbms/reference/configuration/configuration/#vector_ivf_memory_limit)は、サーバー起動時に適用される IVF 専用のメモリ予算です。
