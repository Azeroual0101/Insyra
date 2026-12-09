
import json
import uuid
from pathlib import Path

import pandas as pd
from langchain_core.tools import tool

from schemas.tool_result import ToolResult, ToolError

from tools.utils_pilotage.utils import read_reg
from tools.utils_pilotage.exceptions import (
    DatasetNotFoundError,
    InvalidDatasetPathError,
    UnsupportedDatasetFormatError,
)


ROOT_DIR = Path(__file__).resolve().parent.parent

DATA_DIR = ROOT_DIR / "data"
REG_DIR = ROOT_DIR / "register" / "reg.json"


OPERATORS = {
    "eq": lambda s, v: s == v,
    "ne": lambda s, v: s != v,
    "gt": lambda s, v: s > v,
    "gte": lambda s, v: s >= v,
    "lt": lambda s, v: s < v,
    "lte": lambda s, v: s <= v,
    "in": lambda s, v: s.isin(v),
    "not_in": lambda s, v: ~s.isin(v),
    "between": lambda s, v: s.between(v[0], v[1]),
    "is_null": lambda s, v: s.isna(),
    "not_null": lambda s, v: s.notna(),
}


@tool
def filter_dataset(
    dataset_id: str,
    conditions: list[dict]
) -> str:
    """
    Filter a dataset using AND conditions and save
    the result as a new Parquet dataset.

    Supported operators:
    eq, ne, gt, gte, lt, lte,
    in, not_in, between, is_null, not_null.

    Each condition contains:
    - column: str
    - operator: str
    - value: optional
    """

    def failure(code: str, message: str) -> str:
        return ToolResult(
            status="error",
            tool_name="filter_dataset",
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

    # 2. Validate conditions
    if not conditions:
        return failure(
            "EMPTY_CONDITIONS",
            "At least one condition is required"
        )

    mask = pd.Series(True, index=df.index)

    # 3. Apply filters
    for index, condition in enumerate(conditions):

        if not isinstance(condition, dict):
            return failure(
                "INVALID_CONDITION",
                f"Condition {index + 1} must be an object"
            )

        column = condition.get("column")
        operator = condition.get("operator")
        value = condition.get("value")

        if not isinstance(column, str) or column not in df.columns:
            return failure(
                "COLUMN_NOT_FOUND",
                f"Unknown column: {column}"
            )

        if operator not in OPERATORS:
            return failure(
                "INVALID_OPERATOR",
                f"Unsupported operator: {operator}"
            )

        if operator in ("in", "not_in", "between"):
            if not isinstance(value, list):
                return failure(
                    "INVALID_VALUE_TYPE",
                    f"Operator '{operator}' requires a list"
                )

        if operator == "between" and len(value) != 2:
            return failure(
                "INVALID_RANGE",
                "Operator 'between' requires exactly two values"
            )

        if operator not in ("is_null", "not_null"):
            if value is None:
                return failure(
                    "MISSING_VALUE",
                    f"Operator '{operator}' requires a value"
                )

        # 4. Execute condition
        try:
            condition_mask = OPERATORS[operator](
                df[column], value
            )

            mask = mask & condition_mask

        except (TypeError, ValueError) as e:
            return failure(
                "FILTER_EXECUTION_ERROR",
                f"Cannot apply '{operator}' on '{column}': {e}"
            )

    # 5. Create filtered dataset
    filtered_df = df.loc[mask].copy()

    # 6. Generate unique dataset ID
    new_id = f"ds_{uuid.uuid4().hex[:12]}"

    relative_path = f"temporary/{new_id}.parquet"

    output_path = DATA_DIR / relative_path

    # 7. Save filtered dataset
    output_path.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    filtered_df.to_parquet(
        output_path,
        index=False
    )

    # 8. Register the new dataset
    try:
        with REG_DIR.open("r", encoding="utf-8") as f:
            registry = json.load(f)

        registry[new_id] = relative_path

        with REG_DIR.open("w", encoding="utf-8") as f:
            json.dump(registry, f, indent=4)

    except (FileNotFoundError, json.JSONDecodeError):
        output_path.unlink(missing_ok=True)

        return failure(
            "REGISTRY_ERROR",
            "Unable to update dataset registry"
        )

    # 9. Return structured result
    return ToolResult(
        status="success",
        tool_name="filter_dataset",
        data={
            "source_dataset_id": dataset_id,
            "filtered_dataset_id": new_id,
            "row_count": len(filtered_df),
            "column_count": len(filtered_df.columns),
            "conditions": conditions
        },
        error=None
    ).model_dump_json()
