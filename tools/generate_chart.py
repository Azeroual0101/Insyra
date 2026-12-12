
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
    y_column: str | None = None,
    aggregation: str | None = None
) -> str:
    """
    Prepare structured chart data for a React frontend.

    Supported types:
    bar, line, scatter, histogram, boxplot, pie.

    Bar/pie: sum, avg, count, min, max; without y_column use count.
    Line: group by x with sum, avg, count, min, max; none for raw points.
    Scatter: numeric x and y, aggregation none.
    Set aggregation explicitly when requested; avg and mean are equivalent.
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

    if y_column is not None and x_column == y_column:
        return failure("INVALID_AXES", "X and Y must be different columns")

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

    # Preserve old defaults for existing callers, but honor explicit aggregation.
    aggregation = {"mean": "avg"}.get(aggregation, aggregation)
    if aggregation is None:
        aggregation = ("count" if y_column is None else "avg") if chart_type == "bar" else ("count" if chart_type == "pie" and y_column is None else "sum" if chart_type == "pie" else "none")
    if aggregation not in {"sum", "avg", "count", "min", "max", "none"}:
        return failure("INVALID_AGGREGATION", "Unsupported aggregation")
    if chart_type in {"scatter", "histogram", "boxplot"} and aggregation != "none":
        return failure("INVALID_AGGREGATION", f"{chart_type} requires aggregation none")
    if chart_type in {"bar", "pie"} and aggregation == "none":
        return failure("INVALID_AGGREGATION", f"{chart_type} requires an aggregation")
    if aggregation in {"sum", "avg", "min", "max"} and (y_column is None or not pd.api.types.is_numeric_dtype(df[y_column])):
        return failure("INVALID_COLUMN_TYPE", "This aggregation requires a numeric Y column")
    if chart_type == "scatter" and not pd.api.types.is_numeric_dtype(df[x_column]):
        return failure("INVALID_COLUMN_TYPE", "Scatter requires a numeric X column")

    points = []
    x_axis = x_column
    y_axis = y_column
    sampled = False
    limited = False

    if chart_type in {"bar", "pie", "line"} and aggregation != "none":
        data = df.replace([np.inf, -np.inf], np.nan).dropna(subset=[x_column])
        groups = data.groupby(x_column, sort=False, observed=True)
        if aggregation == "count":
            grouped = groups.size() if y_column is None else groups[y_column].count()
            y_axis = "count" if y_column is None else f"count({y_column})"
        else:
            grouped = groups[y_column].agg({"avg": "mean"}.get(aggregation, aggregation)) if aggregation != "sum" else groups[y_column].sum(min_count=1)
            y_axis = f"{aggregation}({y_column})"
        grouped = grouped.dropna()
        if chart_type == "line":
            grouped = grouped.sort_index()
            if len(grouped) > MAX_POINTS:
                grouped = grouped.iloc[np.linspace(0, len(grouped)-1, MAX_POINTS, dtype=int)]
                sampled = True
        elif chart_type == "bar":
            limited = len(grouped) > 15
            grouped = grouped.sort_values(ascending=False).head(15)
        else:
            if (grouped < 0).any() or grouped.sum() <= 0:
                return failure("INVALID_PIE_VALUES", "Pie requires nonnegative values and a positive total")
            grouped = grouped.sort_values(ascending=False)
            if len(grouped) > 10:
                if aggregation not in {"sum", "count"}:
                    return failure("TOO_MANY_CATEGORIES", "Pie with this aggregation supports at most 10 categories")
                rest = grouped.iloc[10:].sum()
                grouped = grouped.iloc[:10]
                label = "Other"
                while label in grouped.index:
                    label += " (remaining)"
                grouped.loc[label] = rest
        if y_axis == x_axis:
            y_axis = f"value_{y_axis}"
        points = [{x_axis: str(k), y_axis: float(v)} for k, v in grouped.items()]

    elif chart_type in {"line", "scatter"}:
        if not pd.api.types.is_numeric_dtype(df[y_column]):
            return failure("INVALID_COLUMN_TYPE", f"{y_column} must be numeric")
        data = df[[x_column, y_column]].replace([np.inf, -np.inf], np.nan).dropna()
        if chart_type == "line":
            data = data.sort_values(x_column, kind="stable")
        if len(data) > MAX_POINTS:
            data = data.iloc[np.linspace(0, len(data)-1, MAX_POINTS, dtype=int)]
            sampled = True
        points = [{x_column: float(x) if chart_type == "scatter" else str(x), y_column: float(y)} for x, y in data.itertuples(index=False, name=None)]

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
            "title": f"{chart_type.title()} - {x_column}" + (f" / {y_axis}" if y_axis else ""),
            "aggregation": aggregation,
            "x_axis": x_axis,
            "y_axis": y_axis,
            "data": points,
            "metadata": {
                "source_row_count": len(df),
                "returned_points": len(points),
                "sampled": sampled,
                "limited": limited
            }
        },
        error=None
    )

    return result.model_dump_json()
