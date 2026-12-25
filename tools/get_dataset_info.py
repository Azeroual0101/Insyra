from tools.utils_pilotage.utils import scoped_registry

from pathlib import Path
import json

from langchain_core.tools import tool

from schemas.tool_result import ToolResult, ToolError
from tools.utils_pilotage.utils import read_reg
from tools.utils_pilotage.exceptions import (
    DatasetNotFoundError,
    InvalidDatasetPathError,
    UnsupportedDatasetFormatError,
)




@tool
def get_dataset_info(dataset_id: str) -> str:
    """Return dataset schema, dimensions and column data types."""

    def failure(code: str, message: str) -> str:
        return ToolResult(
            status="error",
            tool_name="get_dataset_info",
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

    # 2. Read dataset name
    try:
        registry = scoped_registry()

        filename = registry.get(dataset_id)

        if filename is None:
            return failure(
                "DATASET_NOT_FOUND",
                f"Unknown dataset: {dataset_id}"
            )

    except FileNotFoundError:
        return failure(
            "REGISTRY_NOT_FOUND",
            "Dataset registry not found"
        )

    except json.JSONDecodeError:
        return failure(
            "INVALID_REGISTRY",
            "Dataset registry contains invalid JSON"
        )

    # 3. Build dataset information
    infos = {
        "name": Path(filename).name,
        "dataset_id": dataset_id,
        "row_count": int(df.shape[0]),
        "column_count": int(df.shape[1]),
        "columns": df.columns.tolist(),
        "dtypes": df.dtypes.astype(str).to_dict()
    }

    # 4. Return structured result
    return ToolResult(
        status="success",
        tool_name="get_dataset_info",
        data=infos,
        error=None
    ).model_dump_json()
