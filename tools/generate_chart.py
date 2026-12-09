
import numpy as np
import pandas as pd

from langchain_core.tools import tool

from schemas.tool_result import ToolResult, ToolError
from tools.utils_pilotage.utils import read_reg
from tools.utils_pilotage.exceptions import (
    DatasetNotFoundError,
    InvalidDatasetPathError,
    UnsupportedDatasetFormatError,
)


SUPPORTED_CHARTS = {
    "bar", "line", "scatter",
    "histogram", "boxplot", "pie"
}

MAX_POINTS = 200


@tool
def generate_chart(
    dataset_id: str,
    chart_type: str,
    x_column: str,
    y_column: str | None = None
) -> str:
    """
    Prepare structured chart data for a React frontend.

    Supported types:
    bar, line, scatter, histogram, boxplot, pie.

    Bar with y_column: mean of y grouped by x.
    Bar/pie without y_column: category counts.
    Line/scatter require x_column and y_column.
    Histogram/boxplot use a numeric x_column.

    Returns a JSON ToolResult, not an image.
    """

    def failure(code: str, message: str) -> str:
        return ToolResult(
            status="error",
            tool_name="generate_chart",
            data={},
            error=ToolError(
                code=code,
                message=message
            )
        ).model_dump_json()

    # 1. Validate chart type
    if chart_type not in SUPPORTED_CHARTS:
        return failure(
            "INVALID_CHART_TYPE",
            f"Unsupported chart type: {chart_type}"
        )

    # 2. Load dataset
    try:
        df = read_reg(dataset_id)

    except DatasetNotFoundError as e:
        return failure("DATASET_NOT_FOUND", str(e))

    except FileNotFoundError:
        return failure(
            "DATASET_FILE_NOT_FOUND",
            "Dataset file not found"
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

    # 3. Validate columns
    if x_column not in df.columns:
        return failure(
            "COLUMN_NOT_FOUND",
            f"Unknown column: {x_column}"
        )

    if y_column is not None and y_column not in df.columns:
        return failure(
            "COLUMN_NOT_FOUND",
            f"Unknown column: {y_column}"
        )

    if chart_type in {"line", "scatter"} and y_column is None:
        return failure(
            "MISSING_Y_COLUMN",
            f"{chart_type} requires a y_column"
        )

    if chart_type in {"histogram", "boxplot"} and y_column is not None:
        return failure(
            "INVALID_Y_COLUMN",
            f"{chart_type} only uses x_column"
        )

    # 4. Prepare chart data
    points = []
    x_axis = x_column
    y_axis = y_column
    extra = {}

    if chart_type == "bar":
        if y_column is not None:
            if not pd.api.types.is_numeric_dtype(df[y_column]):
                return failure(
                    "INVALID_COLUMN_TYPE",
                    f"{y_column} must be numeric"
                )

            grouped = (
                df.groupby(x_column, dropna=False)[y_column]
                .mean()
                .dropna()
                .sort_values(ascending=False)
                .head(15)
            )
            y_axis = y_column
        else:
            grouped = df[x_column].value_counts(
                dropna=False
            ).head(15)
            y_axis = "count"

        points = [
            {
                x_column: str(key),
                y_axis: float(value)
            }
            for key, value in grouped.items()
        ]

    elif chart_type in {"line", "scatter"}:
        if not pd.api.types.is_numeric_dtype(df[y_column]):
            return failure(
                "INVALID_COLUMN_TYPE",
                f"{y_column} must be numeric"
            )

        data = df[[x_column, y_column]].dropna()

        # Limit response size sent to the LLM.
        if len(data) > MAX_POINTS:
            indices = np.linspace(
                0, len(data) - 1, MAX_POINTS,
                dtype=int
            )
            data = data.iloc[indices]

        points = [
            {
                x_column: str(row[0]),
                y_column: float(row[1])
            }
            for row in data.itertuples(
                index=False, name=None
            )
        ]

    elif chart_type == "histogram":
        values = pd.to_numeric(
            df[x_column], errors="coerce"
        ).replace([np.inf, -np.inf], np.nan).dropna()

        if values.empty:
            return failure(
                "NO_NUMERIC_DATA",
                "No numeric data available"
            )

        counts, edges = np.histogram(values, bins=20)

        x_axis = "bin"
        y_axis = "count"

        points = [
            {
                "bin": (
                    f"{edges[i]:.2f}–{edges[i + 1]:.2f}"
                ),
                "count": int(counts[i]),
                "bin_start": float(edges[i]),
                "bin_end": float(edges[i + 1])
            }
            for i in range(len(counts))
        ]

    elif chart_type == "boxplot":
        values = pd.to_numeric(
            df[x_column], errors="coerce"
        ).replace([np.inf, -np.inf], np.nan).dropna()

        if values.empty:
            return failure(
                "NO_NUMERIC_DATA",
                "No numeric data available"
            )

        q1 = float(values.quantile(0.25))
        median = float(values.median())
        q3 = float(values.quantile(0.75))

        iqr = q3 - q1
        lower = q1 - 1.5 * iqr
        upper = q3 + 1.5 * iqr

        whisker_values = values[
            (values >= lower) & (values <= upper)
        ]

        points = [{
            "column": x_column,
            "min": float(whisker_values.min()),
            "q1": q1,
            "median": median,
            "q3": q3,
            "max": float(whisker_values.max()),
            "outlier_count": int(
                ((values < lower) | (values > upper)).sum()
            )
        }]

        x_axis = "column"
        y_axis = "value"

    elif chart_type == "pie":
        counts = df[x_column].value_counts(
            dropna=False
        )

        top = counts.head(10)

        points = [
            {
                "category": str(key),
                "count": int(value)
            }
            for key, value in top.items()
        ]

        remaining = int(counts.iloc[10:].sum())

        if remaining > 0:
            points.append({
                "category": "Other",
                "count": remaining
            })

        x_axis = "category"
        y_axis = "count"

    # 5. Empty result
    if not points:
        return failure(
            "EMPTY_CHART",
            "No data available to generate this chart"
        )

    # 6. Structured success response
    result = ToolResult(
        status="success",
        tool_name="generate_chart",
        data={
            "dataset_id": dataset_id,
            "chart_type": chart_type,
            "title": f"{chart_type.title()} - {x_column}",
            "x_axis": x_axis,
            "y_axis": y_axis,
            "data": points,
            "metadata": {
                "source_row_count": len(df),
                "returned_points": len(points),
                "sampled": (
                    chart_type in {"line", "scatter"}
                    and len(df[[x_column, y_column]].dropna())
                    > MAX_POINTS
                )
            }
        },
        error=None
    )

    return result.model_dump_json()
