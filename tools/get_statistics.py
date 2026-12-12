
import json
import math

import pandas as pd
from langchain_core.tools import tool

from schemas.tool_result import ToolResult, ToolError
from tools.utils_pilotage.utils import read_reg, type_columns
from tools.utils_pilotage.exceptions import (
    DatasetNotFoundError,
    InvalidDatasetPathError,
    UnsupportedDatasetFormatError,
)


def json_safe(value):
    """Convert pandas / NumPy scalars to JSON-compatible values."""

    if isinstance(value, dict):
        return {
            str(key): json_safe(item)
            for key, item in value.items()
        }

    if isinstance(value, (list, tuple)):
        return [json_safe(item) for item in value]

    if value is None:
        return None

    if isinstance(value, (pd.Timestamp, pd.Timedelta)):
        return str(value)

    if value is pd.NA or value is pd.NaT:
        return None

    if hasattr(value, "item"):
        value = value.item()

    if isinstance(value, float) and not math.isfinite(value):
        return None

    return value


@tool
def get_statistics(dataset_id: str) -> str:
    """
    Calculate descriptive statistics for all dataset columns.

    Numerical columns:
    mean, median, std, min, max.

    Categorical columns:
    unique count, mode, top 5 frequencies.
    """

    def failure(code: str, message: str) -> str:
        return ToolResult(
            status="error",
            tool_name="get_statistics",
            data={},
            error=ToolError(
                code=code,
                message=message
            )
        ).model_dump_json()

    # 1. Load dataset
    try:
        df = read_reg(dataset_id)

    except DatasetNotFoundError as e:
        return failure("DATASET_NOT_FOUND", str(e))

    except FileNotFoundError:
        return failure(
            "DATASET_FILE_NOT_FOUND",
            f"Dataset file for '{dataset_id}' not found"
        )

    except InvalidDatasetPathError:
        return failure(
            "INVALID_DATASET_PATH",
            "Invalid dataset path"
        )

    except UnsupportedDatasetFormatError:
        return failure(
            "UNSUPPORTED_FILE_FORMAT",
            "Unsupported dataset format"
        )

    # 2. Detect column types
    column_types = type_columns(df)

    numerical_columns = column_types["numerical_columns"]
    categorical_columns = column_types["categorical_columns"]

    statistics = {
        "numerical_statistics": {},
        "categorical_statistics": {}
    }

    # 3. Numerical statistics
    for column in numerical_columns:
        s = df[column]

        statistics["numerical_statistics"][column] = {
            "mean": json_safe(s.mean()),
            "median": json_safe(s.median()),
            "std": json_safe(s.std()),
            "min": json_safe(s.min()),
            "max": json_safe(s.max())
        }

    # 4. Categorical statistics
    for column in categorical_columns:
        s = df[column]

        mode_values = s.mode()

        top_frequencies = [
            {
                "value": json_safe(value),
                "count": int(count)
            }
            for value, count in s.value_counts().head(5).items()
        ]

        statistics["categorical_statistics"][column] = {
            "unique_count": int(s.nunique()),
            "mode": (
                json_safe(mode_values.iloc[0])
                if not mode_values.empty else None
            ),
            "top_frequencies": top_frequencies
        }

    # 5. Structured success response
    return ToolResult(
        status="success",
        tool_name="get_statistics",
        data={
            "dataset_id": dataset_id,
            "row_count": len(df),
            "column_count": len(df.columns),
            "statistics": statistics
        },
        error=None
    ).model_dump_json()
