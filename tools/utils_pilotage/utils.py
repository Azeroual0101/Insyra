from pathlib import Path
import pandas as pd 
import json 
from tools.utils_pilotage.exceptions import (
    DatasetNotFoundError,
    InvalidDatasetPathError,
    UnsupportedDatasetFormatError
)



BASE_DIR = Path(__file__).resolve().parent

DAT_DIR = BASE_DIR.parent.parent / "data"
REG_DIR = BASE_DIR.parent.parent / "register" / "reg.json"



def read_reg(dataset_id: str) -> pd.DataFrame:

    with open(REG_DIR, "r", encoding="utf-8") as f:
        registry = json.load(f)

    # 1. Vérifier que le dataset existe dans le registre
    if dataset_id not in registry:
        raise DatasetNotFoundError(
            f"Unknown dataset: {dataset_id}"
        )

    # 2. Construire le chemin
    data_root = DAT_DIR.resolve()
    path = (data_root / registry[dataset_id]).resolve()

    # 3. Vérifier la sécurité du chemin
    if not path.is_relative_to(data_root):
        raise InvalidDatasetPathError(
            "Invalid dataset path"
        )

    # 4. Vérifier l'existence du fichier
    if not path.is_file():
        raise FileNotFoundError(
            f"Dataset not found: {dataset_id}"
        )

    # 5. Charger le fichier selon son format
    if path.suffix.lower() == ".csv":
        return pd.read_csv(path)

    if path.suffix.lower() == ".parquet":
        return pd.read_parquet(path)

    # 6. Format non supporté
    raise UnsupportedDatasetFormatError(
        "Unsupported file format"
    )


def type_columns(df: pd.DataFrame) -> dict:
    return {
        "numerical_columns": df.select_dtypes(
            include="number"
        ).columns.tolist(),

        "categorical_columns": df.select_dtypes(
            include=["object", "category", "string", "bool"]
        ).columns.tolist()
    }




