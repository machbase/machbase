---
title: ショーケース
weight: 1100
toc: true
---

手元で実行する短い例は[産業別 Cookbook](/ja/neo/cookbook/)、設備やロボットへの応用は次の事例を参照してください。

---------

{{< cards >}}

  {{< card link="./bearing_vib"
    image="https://img.youtube.com/vi/3gu6nw4IXik/hqdefault.jpg" icon="film"
    title="ベアリング振動分析"
    subtitle="Machbase Neo に保存した振動データからベアリングの故障周波数を見つけて設備の状態を判断し、リアルタイム監視から詳細分析、レポート作成まで紹介します。">}}

  {{< card link="./garmin_watch"
    image="https://img.youtube.com/vi/gCQw0rRHAlA/hqdefault.jpg" icon="film"
    title="Garmin ウォッチの健康データ"
    subtitle="あるランナーの Garmin ウォッチの1年分の記録（約140万ポイント）を Machbase Neo に集めた結果を紹介します。">}}

  {{< card link="./binance"
    image="https://img.youtube.com/vi/bL17z0viUqQ/hqdefault.jpg" icon="film"
    title="Binance コインデータの可視化"
    subtitle="Machbase Neo のコンソールからコインモニターパッケージをインストールし、Binance の50銘柄のリアルタイム約定と板情報を保存して、元データとロールアップのクエリを比較します。">}}

  {{< card link="./robot_motion"
    image="https://img.youtube.com/vi/F2Sgs0hPy3c/hqdefault.jpg" icon="film"
    title="Neo Robot Motion Lab"
    subtitle="Machbase Neo のコンソールからロボットモーションアプリをインストールして実行し、公開データセットの動きを3Dで再現します。">}}

  {{< card link="./sql_cte"
    image="https://img.youtube.com/vi/0V-sWLzHpog/hqdefault.jpg" icon="film"
    title="SQL 拡張機能"
    subtitle="Machbase Neo 8.7 で追加された Multi Database、CTE、ARRAY 型、BINARY リテラルを Web SQL エディターで実行します。">}}

  {{< card link="./ess_analysis"
    image="https://img.youtube.com/vi/yHfgGf0OOHA/hqdefault.jpg" icon="film"
    title="浄水場ポンプ設備のバックアップ電源診断"
    subtitle="浄水場ポンプ設備の ESS データを Machbase Neo に保存し、しきい値・変化率・パターンを分析して異常を早期に検知します。">}}

  {{< card link="./monitoring_statz"
    image="https://img.youtube.com/vi/CYw1bhzrwSQ/hqdefault.jpg" icon="film"
    title="NEO STATZ 運用メトリクスダッシュボード"
    subtitle="CPU、メモリ、接続数、スループットなど、NEO STATZ の15種類の運用メトリクスを確認し、SQL でデータを照会します。">}}

  {{< card link="./taz_fft_demo"
    image="https://img.youtube.com/vi/rf8hl7L6_OY/hqdefault.jpg" icon="film"
    title="TagAnalyzer FFT デモ"
    subtitle="TagAnalyzer にタグを追加して時間範囲を選択し、FFT チャートで周波数成分を確認します。">}}

  {{< card link="./opcua_client_demo"
    image="https://img.youtube.com/vi/_5FEzqZGD-w/hqdefault.jpg" icon="film"
    title="OPC UA Client 派生タグの作成とリアルタイム計算"
    subtitle="OPC UA Client の派生タグを使い、収集時に値を計算して Machbase Neo に保存します。">}}

  {{< card link="./data_viewer"
    image="https://img.youtube.com/vi/WaLU0ER0CKk/hqdefault.jpg" icon="film"
    title="Data Viewer と Tag Analyzer の連携"
    subtitle="Neo Web と OPC UA Client でデータを確認し、選択したタグや時間範囲を Tag Analyzer に引き継いで分析します。">}}

  {{< card link="./asset_hierachy"
    image="https://img.youtube.com/vi/wdiUfiA5_10/hqdefault.jpg" icon="film"
    title="設備階層とタグの探索"
    subtitle="OPC UA で収集したタグを設備階層に整理し、確認したい設備のデータをすばやく探します。">}}

  {{< card link="./opcua_demo"
    image="https://img.youtube.com/vi/BgrEGzDoQLU/hqdefault.jpg" icon="film"
    title="OPC UA データ収集デモ"
    subtitle="Kepware OPC UA サーバーへの接続、証明書の設定、ノードの参照、タグの選択からデータ収集までを紹介します。">}}

  {{< card link="./monitoring_prom"
    image="https://img.youtube.com/vi/-pDn6ysLCh0/hqdefault.jpg" icon="film"
    title="Prometheus モニタリングデモ"
    subtitle="Machbase Neo のメトリクスを Prometheus で収集し、Grafana ダッシュボードで時系列データを監視します。">}}

  {{< card link="./train_apu"
    image="https://img.youtube.com/vi/UmttgrKJWwM/hqdefault.jpg" icon="film"
    title="鉄道車両 APU の状態診断"
    subtitle="MetroPT-3 データを Machbase Neo に保存し、鉄道車両の空気圧縮装置についてセンサーの変化、故障区間、健全性スコアを分析します。">}}

  {{< card link="./finace_analysis"
    image="https://img.youtube.com/vi/Z_pZ14fb0wY/hqdefault.jpg" icon="film"
    title="金融分析レポート"
    subtitle="SILVER の OHLCV データから価格トレンド、変動性、出来高、テクニカル指標を分析し、AI レポートを生成します。">}}

  {{< card link="./driver_behavior"
    image="https://img.youtube.com/vi/d11v5EG56eg/hqdefault.jpg" icon="film"
    title="運転行動分析レポート"
    subtitle="6軸 IMU データから急加速・急ブレーキ・急旋回を検出し、安全スコアと AI 分析レポートを生成します。">}}

  {{< card link="./vibration_analysis"
    image="https://img.youtube.com/vi/fVrC9ji5Q5M/hqdefault.jpg" icon="film"
    title="振動分析レポート"
    subtitle="高周波振動データの RMS・FFT・深刻度を分析してベアリングの状態を診断し、推奨事項を含む AI レポートを生成します。">}}

  {{< card link="./humanoid_digital_twin"
    image="https://img.youtube.com/vi/OEYVL7ysXo4/hqdefault.jpg" icon="film"
    title="ヒューマノイドのデジタルツイン"
    subtitle="ヒューマノイドの関節・姿勢・状態データをリアルタイムに収集し、Neo ダッシュボードで動作の異常を確認します。">}}

  {{< card link="./lidar_digital_twin"
    image="https://img.youtube.com/vi/41Z2cteWlEE/hqdefault.jpg" icon="film"
    title="LiDAR デジタルツイン"
    subtitle="KITTI LiDAR データを Neo に保存し、3D ポイントクラウドとして再生して空間の変化を可視化します。">}}

  {{< card link="./robot_arm_digital_twin"
    image="https://img.youtube.com/vi/JeABxt2JYFI/hqdefault.jpg" icon="film"
    title="ロボットアームのデジタルツイン"
    subtitle="DROID ロボットデータセットの動作とセンサーデータを Neo に保存し、ダッシュボードで活用する Physical AI デモです。">}}

{{< /cards >}}
