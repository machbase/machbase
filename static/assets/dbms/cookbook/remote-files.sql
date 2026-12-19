SELECT COUNT(*) AS n, SUM(episode_index) AS total
FROM READ('https://127.0.0.1:18443/multi-1.parquet',
          'https://127.0.0.1:18443/multi-2.parquet',
          'format=parquet',
          'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem');
