---
type: dbms
title: "システムカタログでの状態確認"
weight: 30
toc: true
description: "M$ ではオブジェクト定義、V$ では稼働状況と直近の処理結果を確認します。サーバー単位の情報と接続単位の情報を区別してください。"
nextstep: reference/system-catalog/virtual
aliases:
  - /dbms-9.0/reference/system-catalog/
---

**システムカタログ**には DBMS が管理するテーブル、列、索引、利用者などの情報が含まれます。メタテーブルと仮想テーブルを SQL で照会すると、定義された構造と現在のサーバーの動作を照合できます。

収集プログラムは接続しているのに、ダッシュボードに値が表示されません。テーブルや列が想定どおりに作成されたかを調べるには `M$`、現在の接続、サーバーの状態、直近の検査結果を調べるには `V$` から始めます。

{{< dbms_since >}}

{{< dbms-cards >}}
reference/system-catalog/meta|テーブルとキーの確認|対象 DB、所有者、列順、自動採番を確認
stage/operations|ステージの状態を確認|有効状態、実効権限、出力の競合を確認
reference/system-catalog/virtual|現在の実行状態の確認|接続、実行中の文、適用設定、ストレージを比較
reference/system-catalog/vrollup|集計が遅れる原因の確認|集計元と実際のジョブを確認し、補正と入力遅延を区別
reference/system-catalog/search-indexes|検索結果が少ない理由の確認|BM25・ベクトル検索の状態、未反映行、メモリ予約
{{< /dbms-cards >}}

| 現場の疑問 | 選択するビューと読み方 |
|---|---|
| COPY でどの行が拒否されましたか。 | 同じ接続の [V$INSERT_ERRORS](/ja/dbms/reference/system-catalog/virtual-table-full/#vinsert-errors) で `START_LINE` と `REASON` を確認 |
| キーや入力必須の列が欠けていますか。 | [M$SYS_COLUMNS](/ja/dbms/reference/system-catalog/meta/#keys90) で主キー、NULL の許可、自動採番を一緒に確認 |
| 再起動後も設定値は同じですか。 | [V$PROPERTY](/ja/dbms/reference/system-catalog/virtual/#vproperty) の `VALUE` と `DEFLT`、[V$SESSION](/ja/dbms/reference/system-catalog/virtual/#vsession) の接続別の値を比較 |
| 保持ポリシーを登録してもデータが残るのはなぜですか。 | [M$RETENTION](/ja/dbms/reference/system-catalog/meta/#mretention) の定義と [V$RETENTION_JOB](/ja/dbms/reference/system-catalog/virtual-table-full/#vretention_job) の実際の関連付け・削除基準を照合 |
| 過去のバックアップを参照していますか。 | [V$STORAGE_MOUNT_DATABASES](/ja/dbms/reference/system-catalog/vstorage-mount/) の `MOUNTDB` と `PATH` を確認し、[V$DATABASES](/ja/dbms/reference/system-catalog/virtual/#vdatabases) の `KIND` を比較 |
| ディスクに空きがあっても検索が遮断されていますか。 | [V$STORAGE_USAGE](/ja/dbms/reference/system-catalog/virtual/#vstorage_usage) のファイルシステム使用率と [Express の容量点検](/ja/dbms/troubleshooting/express-3038/)を区別 |
| インデックスに最近のデータが見えませんか。 | [検索インデックスの状態](/ja/dbms/reference/system-catalog/search-indexes/)と [ROLLUP 処理状態](/ja/dbms/reference/system-catalog/vrollup/)で該当する作業を確認 |

[V$BACKUP_*](/ja/dbms/reference/system-catalog/backup/) · [SHOW BACKUP](/ja/dbms/backup/show/) · [MOUNT TABLE](/ja/dbms/backup/mount-table/)

まずアプリが実際に使うアカウントと接続先データベースを確認してください。自分が所有するか、照会権限があるオブジェクトだけが見えるビューもあります。`V$INSERT_RESULT` などの接続別の診断を、管理者の別の接続から代わりに照会することはできません。

## 共通事項 {#general-rules}

- すべてのシステムカタログテーブルは**読み取り専用**です。`INSERT`、`UPDATE`、`DELETE` はエラーを返します。
- `M$` テーブルは DDL コマンド（`CREATE`、`ALTER`、`DROP`）の実行結果を自動反映します。
- `V$` には照会時点の状態と、直近に終了した作業の記録の両方があります。各ビューの更新タイミングと照会範囲を確認してください。
- 全一覧は次のクエリで確認します。

```sql
-- 全メタデータテーブル一覧
SELECT name FROM m$tables ORDER BY name;

-- 全仮想テーブル一覧
SELECT name FROM v$tables WHERE name LIKE 'V$%' ORDER BY name;
```

`M$TABLES` はメタテーブル自体の一覧です。自分で作成した設備テーブルは [M$SYS_TABLES](/ja/dbms/reference/system-catalog/meta/#msys_tables) で探してください。`V$TABLES` には TAG ごとの統計ビューも含まれる場合があり、一覧の件数はサーバーによって異なります。

### 9.0 で実際の列名を確認する {#check-the-actual-column-names-in-9-0}

次は `V$SESSION` の状態列のうち必要な 6 列だけを探します。`V$COLUMNS` は列の **定義** を表示します。実際の接続の値は `V$SESSION` から読み取ります。

```sql
SELECT t.name AS view_name, c.id, c.name AS column_name
FROM v$tables t JOIN v$columns c
  ON c.database_id = t.database_id
 AND c.tablespace_id = t.tablespace_id
 AND c.table_id = t.id
WHERE t.name = 'V$SESSION'
  AND c.name IN ('CURRENT_DB_NAME', 'QUERY_TIMEOUT', 'DDL_LOCK_TIMEOUT',
                 'TIMEZONE', 'TIMEZONE_OFFSET', 'SQL_LOGGING')
ORDER BY c.id;
```

9.0 Standard に 6 列の定義があれば、実際の接続が 1 セッションでも 6 行が返ります。Cluster には Standard 専用の `DDL_LOCK_TIMEOUT` がありません。別バージョンのツールで列が見つからない場合も同じ方法で、まずインストールしたサーバーの定義を確認してください。

## 下位セクション {#subsections}

| セクション | 説明 |
|------|------|
| [メタデータテーブル辞典](/ja/dbms/reference/system-catalog/meta/) | M$SYS_TABLES、M$SYS_COLUMNS などのスキーマメタデータテーブルの詳細 |
| [仮想テーブル辞典](/ja/dbms/reference/system-catalog/virtual/) | V$SESSION、V$STMT、V$PROPERTY などの動的ビューの詳細 |
| [TAG 別統計ビュー](/ja/dbms/tables/tag/query-analysis/#tag-stat-axis-schema) | `V$<TABLE>_STAT` の時間・距離軸別のスキーマと参照方法 |
| [V$ROLLUP 辞典](/ja/dbms/reference/system-catalog/vrollup/) | Rollup ジョブ状態ビューの列の詳細 |
| [V$STORAGE_MOUNT_DATABASES リファレンス](/ja/dbms/reference/system-catalog/vstorage-mount/) | マウント済みバックアップデータベースのビューの列の詳細 |
| [検索インデックスの状態と IVF メモリ](/ja/dbms/reference/system-catalog/search-indexes/) | 検索インデックスと IVF メモリの診断 |
| [仮想テーブルの完全リファレンス](/ja/dbms/reference/system-catalog/virtual-table-full/) | セッション、ストレージ、TAG、ライセンス、クラスタの状態を示す列名と単位 |

## 検索インデックスの診断 {#search-index-diagnostics}

{{< dbms_since "v9.0.0" >}}

[検索インデックスの状態と IVF メモリ](/ja/dbms/reference/system-catalog/search-indexes/)で V$TEXT_INDEXES、V$VECTOR_INDEXES、V$VECTOR_IVF_MEMORY の列と状態の読み方を確認します。
