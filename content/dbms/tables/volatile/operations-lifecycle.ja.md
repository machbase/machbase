---
type: dbms
title: 再起動後に VOLATILE キャッシュを再構築する
weight: 70
toc: true
description: 初回セットアップと再起動の手順を分け、機器別の最新状態を元データから取り込んで行数と時刻を確認します。
nextstep: tables/volatile/constraints-errors-troubleshooting
aliases:
  - /dbms/volatile-table-usage/operations-lifecycle/
  - /dbms/volatile-table-usage/memory-lifecycle/
  - /dbms/volatile-table-usage/restart-data-loss/
  - /dbms/volatile-table-usage/memory-monitoring-cache-rebuild/
  - /dbms-9.0/volatile-table-usage/operations-lifecycle/
  - /dbms-9.0/volatile-table-usage/memory-lifecycle/
  - /dbms-9.0/volatile-table-usage/restart-data-loss/
  - /dbms-9.0/volatile-table-usage/memory-monitoring-cache-rebuild/
---

{{< dbms_since >}}

サーバーを再起動したら画面からすべての機器が消えました。元の履歴が残っていれば、機器ごとの最後の値を読み直してキャッシュを補充してください。**キャッシュが空の間は状態を未確認と表示します。** 全機器が停止したと表示すると誤報につながります。

{{< dbms-path "再起動後のサービス復旧" "定義を確認" "基準時刻を決定" "元データを再読込" "件数と標本を照合" "収集を再開" >}}

<a id="operations-volatile-lifecycle"></a>
<a id="lifecycle-memory"></a>

## データライフサイクル {#data-lifecycle}

1. 初回インストール時にテーブル定義を作成します。再起動したサーバーでは最初に既存の定義を確認します。
2. 必要に応じて永続的な元データから初期データをロードします。
3. アプリケーションが検索と更新を開始します。
4. 保持が必要な結果を永続テーブルに記録します。
5. サーバーが終了するとデータが消失します。テーブル定義は残ります。

<a id="operations-volatile-session-scope"></a>

## セッション間の共有 {#sharing-across-sessions}

VOLATILE テーブルはサーバー全体で共有します。あるセッションで入力した行を別のセッションから照会できます。切断しても行はそのまま残ります。機器 ID が工場ごとに繰り返される場合は、キャッシュキーに工場情報も含めてください。

<a id="operations-volatile-flush"></a>

## 永続データとの境界 {#separating-temporary-and-persistent-data}

VOLATILE には、元データから再作成できる最新状態や中間結果だけを格納します。監査記録、元のイベント、復旧できない結果は、TAG、LOG、LOOKUP または TRANSACTION テーブルに保存します。
コピー SQL は、コピー元とコピー先の列、重複処理、実行周期を含む独立したジョブとして管理します。

<a id="operations-volatile-restart"></a>
<a id="data-loss"></a>

## 再起動の手順 {#restart-procedure}

- テーブルの存在を確認します。再起動だけでは定義は消失しないため、通常は再作成しません。
- 永続的な元データがある場合は、定義した基準時点のデータだけをロードします。
- 想定行数と最新時刻を確認します。
- 検証後に、収集クライアントとアプリケーションの書き込みを再開します。
- 再構築に失敗した場合は、空のキャッシュでサービスが安全に動作するか確認します。

<figure class="dbms-figure">
<figcaption>再起動後に 2 台の機器の状態を復元する手順</figcaption>
<div class="flow-frame">
<svg role="img" aria-label="再起動でキャッシュの 2 行が消えます。残っている元データから機器別の最新状態を読み直し、値と時刻を確認します。" viewBox="0 0 760 235" xmlns="http://www.w3.org/2000/svg">
<title>再起動後に 2 台の機器の状態を復元する手順</title>
<text x="117" y="28" class="flow-label">再起動前</text>
<text x="381" y="28" class="flow-label">再起動直後</text>
<text x="647" y="28" class="flow-label">検証後</text>
<rect x="18" y="43" width="200" height="73" rx="8" fill="var(--mist)"/>
<text x="118" y="77.5">DEV-01 · 42.5</text>
<text x="118" y="97.5" class="flow-detail">DEV-02 · 0</text>
<rect x="275" y="43" width="210" height="73" rx="8" fill="var(--sand)"/>
<text x="380" y="77.5">キャッシュ 0 行</text>
<text x="380" y="97.5" class="flow-detail">テーブル定義を保持</text>
<rect x="542" y="43" width="200" height="73" rx="8" fill="var(--tint)"/>
<text x="642" y="77.5">キャッシュ 2 行</text>
<text x="642" y="97.5" class="flow-detail">両方の値と測定時刻を確認</text>
<path d="M218 79 H274 m-8 -6 8 6 -8 6" fill="none" stroke="var(--c)" stroke-width="2"/>
<path d="M485 79 H541 m-8 -6 8 6 -8 6" fill="none" stroke="var(--a)" stroke-width="2"/>
<rect x="18" y="170" width="724" height="47" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<text x="380" y="199">永続化した元データ · 機器 ID、測定時刻、測定値</text>
<path d="M513 170 V81 m-6 8 6 -8 6 8" fill="none" stroke="var(--a)" stroke-width="2"/>
<text x="381" y="146" class="flow-label">機器ごとの最新値を再読込</text>
</svg>
</div>
<div class="flow-compact">
<div><strong>再起動前</strong><br>DEV-01 は 42.5、DEV-02 は 0</div>
<div><strong>再起動直後</strong><br>定義だけが残り 0 行。機器の状態は未確認</div>
<div><strong>元データの再読込後</strong><br>最新値 42.5 と 0 を両方取得し、測定時刻を照合</div>
</div>
<p>元データからキャッシュを再構築する手順を別途用意します。正常な 0 をキャッシュが空の状態や未受信と混同しないでください。</p>
</figure>

### 2 台の機器の初期取り込みを確認する {#check-the-initial-load-for-two-devices}

[照会の実習](/ja/dbms/tables/volatile/query-analysis/)と同じように、`DEV-01` の最後の値が 42.5、`DEV-02` の最後の値が 0 です。
サーバーの再起動後にこの 2 行を再登録する状況です。

| 確認結果 | 対処 |
|---|---|
| テーブルはあるが 0 行 | 元データからの初期ロード手順を確認 |
| 1 行しかロードされていない | 0 を欠測と見なして `DEV-02` を除外したか、2 台が同じキーを使ったかを確認 |
| 2 行あるが時刻が古い | 同じキーに古いデータを後から上書きしたか確認 |
| 両行の直近の時刻と値が元データと一致 | 初期ロード後に滞留した入力を順に反映し、通常の収集を再開 |

再構築中も現場からデータが届くなら、基準時刻より後のメッセージをどこに一時保存し、その後どう反映するかを決めてください。遅れて到着することがあるため、機器ごとの測定時刻と、同一時刻のデータを区別する連番も照合します。

<a id="operations-volatile-checklist"></a>

## 運用チェックリスト {#operations-checklist}

- 初期ロード SQL をバージョン管理します。初回構築用の作成 SQL も保存します。
- 本番アカウントと実際の接続情報で、スクリプトを事前検証します。
- 行数とメモリ上限を監視します。
- 保持が必要なデータが VOLATILE だけに残っていないか確認します。
- 再起動訓練でロードと検証の順序を確認します。

## メモリ確認とキャッシュの再構築 {#check-memory-and-rebuild-the-cache}

```sql
SELECT * FROM V$STORAGE_DC_VOLATILE_TABLE;
SELECT * FROM V$SYSMEM;
SELECT * FROM V$SESMEM;

SELECT NAME, VALUE
  FROM V$PROPERTY
 WHERE NAME = 'VOLATILE_TABLESPACE_MEMORY_MAX_SIZE';
```

導入バージョンのビュー定義を確認し、機器数と値、インデックス追加前後のメモリ使用量を比較します。`VOLATILE_TABLESPACE_MEMORY_MAX_SIZE` は [LOOKUP と共有する上限](/ja/dbms/tables/lookup/constraints-errors-troubleshooting/#error-lookup-memory-limit)です。
再ロード中に必要なメモリも含めて計算してください。
