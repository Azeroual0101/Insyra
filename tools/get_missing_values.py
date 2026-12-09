
from langchain_core.tools import tool

from schemas.tool_result import ToolResult, ToolError
from tools.utils_pilotage.utils import read_reg
from tools.utils_pilotage.exceptions import (
    DatasetNotFoundError,
    InvalidDatasetPathError,
    UnsupportedDatasetFormatError,
)


@tool
def get_missing_values(dataset_id: str) -> str:
    """
    Identify missing values in each column of a dataset.

    Returns missing counts, percentages and total missing values.
    """

    def failure(code: str, message: str) -> str:
        return ToolResult(
            status="error",
            tool_name="get_missing_values",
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

    # 2. Calculate missing values
    row_count = len(df)

    missing_counts = df.isna().sum()

    missing_values = {
        col: {
            "count": int(missing_counts[col]),
            "percentage": (
                round(int(missing_counts[col]) / row_count * 100, 2)
                if row_count > 0 else 0.0
            )
        }
        for col in df.columns
    }

    # 3. Build data
    data = {
        "dataset_id": dataset_id,
        "row_count": row_count,
        "total_missing": int(missing_counts.sum()),
        "missing_values": missing_values
    }

    # 4. Return structured result
    return ToolResult(
        status="success",
        tool_name="get_missing_values",
        data=data,
        error=None
    ).model_dump_json()
