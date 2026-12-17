COPY (
    SELECT id, a FROM READ('/srv/export/sensor.csv', 'format=csv',
        'header=true', 'null_values=NULL',
        'project.id=id', 'project.a=a',
        'type.a=DOUBLE[3]')
    ORDER BY id
)
TO FILE '/srv/export/from_csv.parquet' FORMAT PARQUET;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/from_csv.parquet', 'format=parquet')
ORDER BY id;

COPY (
    SELECT id, a FROM READ('/srv/export/sensor.h5', 'format=hdf5',
        'group=/')
    ORDER BY id
)
TO FILE '/srv/export/from_hdf5.npz' FORMAT NPZ;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/from_hdf5.npz', 'format=npz',
    'arrays_as_columns=true')
ORDER BY id;

COPY (
    SELECT id, a FROM READ('/srv/export/sensor.parquet', 'format=parquet')
    ORDER BY id
)
TO FILE '/srv/export/from_parquet.csv' FORMAT CSV;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/from_parquet.csv', 'format=csv',
    'header=true', 'null_values=NULL',
    'project.id=id', 'project.a=a',
    'type.a=DOUBLE[3]')
ORDER BY id;
