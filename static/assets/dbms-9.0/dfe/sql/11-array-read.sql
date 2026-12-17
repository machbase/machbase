SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.csv', 'format=csv',
    'header=true', 'null_values=NULL',
    'project.id=id', 'project.a=a',
    'type.a=DOUBLE[3]')
ORDER BY id;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.tsv', 'format=tsv',
    'header=true', 'null_values=NULL',
    'project.id=id', 'project.a=a',
    'type.a=DOUBLE[3]')
ORDER BY id;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.json', 'format=json',
    'project.id=id', 'project.a=a',
    'type.a=DOUBLE[3]')
ORDER BY id;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.jsonl', 'format=jsonl',
    'project.id=id', 'project.a=a',
    'type.a=DOUBLE[3]')
ORDER BY id;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.parquet', 'format=parquet')
ORDER BY id;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.npy', 'format=npy')
ORDER BY id;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.npz', 'format=npz',
    'arrays_as_columns=true')
ORDER BY id;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.h5', 'format=hdf5',
    'group=/')
ORDER BY id;
