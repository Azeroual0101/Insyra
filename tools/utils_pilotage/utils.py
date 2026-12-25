import pandas as pd 
from tools.utils_pilotage.exceptions import (
    DatasetNotFoundError,
    InvalidDatasetPathError,
    UnsupportedDatasetFormatError
)



from io import BytesIO
from storage import db


def read_reg(dataset_id: str) -> pd.DataFrame:
    try:
        item = db.dataset(db.scoped_owner(), dataset_id, content=True)
    except db.NotFound as e:
        raise DatasetNotFoundError("Unknown dataset") from e
    if item['format'] == 'csv':
        return pd.read_csv(BytesIO(item['content']))
    if item['format'] == 'parquet':
        return pd.read_parquet(BytesIO(item['content']))
    raise UnsupportedDatasetFormatError("Unsupported file format")


def scoped_registry():
    return {item['id']: item['name'] for item in db.datasets(db.scoped_owner())}


def type_columns(df: pd.DataFrame) -> dict:
    return {
        "numerical_columns": df.select_dtypes(
            include="number"
        ).columns.tolist(),

        "categorical_columns": df.select_dtypes(
            include=["object", "category", "string", "bool"]
        ).columns.tolist()
    }




