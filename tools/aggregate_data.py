import pandas as pd
from langchain_core.tools import tool

from tools.utils_pilotage.utils import read_reg
from tools.get_statistics import json_safe
from schemas.tool_result import ToolResult, ToolError
from tools.utils_pilotage.exceptions import (
    DatasetNotFoundError,
    InvalidDatasetPathError,
    UnsupportedDatasetFormatError
)

@tool
def aggregate_data(
    dataset_id: str,
    column: str,
    operation: str,
    group_by: str | None = None
) -> str:
    """Aggregate a dataset column with optional grouping."""

    operations = {
        "sum", "mean", "median", "min", "max",
        "count", "size", "nunique", "std", "var"
    }

    def failure(code: str, message: str) -> str:
        return ToolResult(
            status="error",
            tool_name="aggregate_data",
            data={},
            error=ToolError(
                code=code,
                message=message
            )
        ).model_dump_json()
    

    # 1. Validate operation
    if operation not in operations:
        return failure(
            "INVALID_OPERATION",
            f"Unsupported operation: {operation}"
        )

    # 2. Load dataset
    try:
        df = read_reg(dataset_id)

    except DatasetNotFoundError as e:
        return failure("DATASET_NOT_FOUND", str(e))

    except FileNotFoundError as e:
        return failure("DATASET_FILE_NOT_FOUND", str(e))

    except InvalidDatasetPathError:
        return failure("INVALID_DATASET_PATH", "Invalid dataset path")

    except UnsupportedDatasetFormatError:
        return failure("UNSUPPORTED_FILE_FORMAT", "Unsupported file format")

    # 3. Validate columns
    if column not in df.columns:
        return failure(
            "COLUMN_NOT_FOUND",
            f"Unknown column: {column}"
        )

    if group_by is not None and group_by not in df.columns:
        return failure(
            "GROUP_COLUMN_NOT_FOUND",
            f"Unknown group column: {group_by}"
        )

    # 4. Validate numeric operations
    numeric_ops = {"sum", "mean", "median", "std", "var"}

    if operation in numeric_ops:
        if not pd.api.types.is_numeric_dtype(df[column]):
            return failure(
                "INVALID_COLUMN_TYPE",
                f"Column '{column}' must be numeric"
            )

    # 5. Execute aggregation
    if group_by is None:
        result = df[column].agg(operation)
        result = result.item() if hasattr(result, "item") else result

        if pd.isna(result):
            result = None

    else:
        grouped = (
            df.groupby(group_by, dropna=False)[column]
            .agg(operation)
        )

        result = {
            str(key): (
                None if pd.isna(value)
                else value.item() if hasattr(value, "item")
                else value
            )
            for key, value in grouped.items()
        }

    # 6. Success result
    return ToolResult(
        status="success",
        tool_name="aggregate_data",
        data={
            "dataset_id": dataset_id,
            "operation": operation,
            "column": column,
            "group_by": group_by,
            "value": json_safe(result)
        },
        error=None
    ).model_dump_json()