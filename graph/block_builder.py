# graph/block_builder.py

from schemas.response import (
    TableBlock,
    MetricBlock,
    ChartBlock,
)


def build_blocks(tool_result: dict):

    tool_name = tool_result["tool_name"]
    data = tool_result.get("data", {})

    if tool_result["status"] != "success":
        return []

    # 1. Résultat d'un filtre : tableau
    if tool_name == "filter_dataset":

        return [
            MetricBlock(
                type="metric",
                label="Nombre de lignes après filtrage",
                value=data["row_count"]
            )
        ]

    # 2. Résultat d'une agrégation : métrique
    if tool_name == "aggregate_data":
        return [
            MetricBlock(
                type="metric",
                label=data["column"],
                value=data["value"]
            )
        ]

    # 3. Résultat d'un graphique : graphique
    if tool_name == "generate_chart":
        return [
            ChartBlock(
                type="chart",
                chart_type=data["chart_type"],
                title=data["title"],
                x_axis=data["x_axis"],
                y_axis=data["y_axis"],
                data=data["data"]
            )
        ]

    if tool_name == "get_statistics":

        numerical = data["statistics"]["numerical_statistics"]

        return [
            TableBlock(
                type="table",
                columns=[
                    "Colonne",
                    "Moyenne",
                    "Médiane",
                    "Écart-type",
                    "Minimum",
                    "Maximum"
                ],
                rows=[
                    [
                        column,
                        stats["mean"],
                        stats["median"],
                        stats["std"],
                        stats["min"],
                        stats["max"]
                    ]
                    for column, stats in numerical.items()
                ]
            )
        ]

    return []