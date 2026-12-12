
from langchain_core.tools import tool

from pathlib import Path
import json

from schemas.tool_result import ToolError, ToolResult

from tools.utils_pilotage.utils import read_reg, type_columns
from tools.utils_pilotage.exceptions import (
    DatasetNotFoundError,
    InvalidDatasetPathError,
    UnsupportedDatasetFormatError,
)

from tools.get_statistics import get_statistics, json_safe
from tools.get_missing_values import get_missing_values


ROOT_DIR = Path(__file__).resolve().parent.parent
REG_DIR = ROOT_DIR / "register" / "reg.json"


def get_dataset_preview(df, limit=5):
    return df.head(limit).to_dict(orient="records")


def get_correlation_analysis(df):
    return df.corr(numeric_only=True).round(3).to_dict()


@tool
def analyse_data(dataset_id: str) -> str:
    """Analyze a dataset and prepare insights for chart recommendations."""

    def failure(code: str, message: str) -> str:
        return ToolResult(
            status="error",
            tool_name="analyse_data",
            data={},
            error=ToolError(code=code, message=message)
        ).model_dump_json()

    # 1. Read dataset
    try:
        df = read_reg(dataset_id)

    except DatasetNotFoundError as e:
        return failure("DATASET_NOT_FOUND", str(e))

    except FileNotFoundError:
        return failure("INVALID_DATASET_PATH", "Invalid dataset path")

    except InvalidDatasetPathError:
        return failure("INVALID_DATASET_PATH", "Invalid dataset path")

    except UnsupportedDatasetFormatError:
        return failure("UNSUPPORTED_FILE_FORMAT", "Unsupported dataset format")

    except Exception:
        return failure("DATASET_READ_ERROR", "Unable to read dataset")

    # 2. Read registry
    try:
        with REG_DIR.open("r", encoding="utf-8") as f:
            registry = json.load(f)

        filename = registry.get(dataset_id)

        if filename is None:
            return failure("DATASET_NOT_FOUND", f"Unknown dataset: {dataset_id}")

    except FileNotFoundError:
        return failure("REGISTRY_NOT_FOUND", "Dataset registry not found")

    except json.JSONDecodeError:
        return failure("INVALID_REGISTRY", "Registry contains invalid JSON")

    except Exception:
        return failure("REGISTRY_READ_ERROR", "Unable to read dataset registry")

    # 3. Dataset overview and column types
    try:
        types = type_columns(df)

        overview = {
            "name": Path(filename).name,
            "dataset_id": dataset_id,
            "row_count": int(df.shape[0]),
            "column_count": int(df.shape[1]),
            "columns": df.columns.tolist(),
            "dtypes": df.dtypes.astype(str).to_dict(),
            "column_types": types
        }

    except Exception:
        return failure("DATASET_OVERVIEW_ERROR", "Unable to analyze dataset structure")

    # 4. Statistical analysis
    try:
        statistics_result = json.loads(
            get_statistics.invoke({"dataset_id": dataset_id})
        )

        if statistics_result.get("status") != "success":
            return failure("STATISTICS_ANALYSIS_ERROR", "Unable to calculate statistics")

        statistics = statistics_result.get("data", {})

    except Exception:
        return failure("STATISTICS_ANALYSIS_ERROR", "Statistics analysis failed")

    # 5. Missing values analysis
    try:
        missing_result = json.loads(
            get_missing_values.invoke({"dataset_id": dataset_id})
        )

        if missing_result.get("status") != "success":
            return failure("MISSING_VALUES_ANALYSIS_ERROR", "Unable to analyze missing values")

        missing = missing_result.get("data", {})

    except Exception:
        return failure("MISSING_VALUES_ANALYSIS_ERROR", "Missing values analysis failed")

    # 6. Correlation analysis
    try:
        correlations = get_correlation_analysis(df)

    except Exception:
        return failure("CORRELATION_ANALYSIS_ERROR", "Unable to calculate correlations")

    # 7. Dataset preview
    try:
        preview = get_dataset_preview(df)

    except Exception:
        return failure("DATASET_PREVIEW_ERROR", "Unable to generate dataset preview")

    # 8. Final result
    infos = {
        "dataset_overview": overview,
        "statistics": statistics,
        "missing_values": missing,
        "correlations": correlations,
        "preview": preview
    }

    return ToolResult(
        status="success",
        tool_name="analyse_data",
        data=json_safe(infos),
        error=None
    ).model_dump_json()
