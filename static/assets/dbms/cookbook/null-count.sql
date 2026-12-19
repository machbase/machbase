SELECT COUNT(*) AS n, COUNT(label) AS labels
FROM READ('/srv/dfq/empty.csv', 'format=csv', 'header=true');
SELECT COUNT(*) AS n, COUNT(label) AS labels
FROM READ('/srv/dfq/empty.csv', 'format=csv', 'header=true',
          'null_values=""', 'allow_quoted_nulls=true');
