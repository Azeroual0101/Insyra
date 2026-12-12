
from typing import Annotated, Literal

from pydantic import BaseModel, Field, StrictInt, StrictFloat


class TextBlock(BaseModel):
    type: Literal["text"]
    content: str


class MetricBlock(BaseModel):
    type: Literal["metric"]
    label: str
    value: StrictInt | StrictFloat
    unit: str | None = None


class TableBlock(BaseModel):
    type: Literal["table"]
    columns: list[str]
    rows: list[list[str | int | float | bool | None]]


class ChartBlock(BaseModel):
    type: Literal["chart"]
    chart_type: Literal[
        "bar",
        "line",
        "scatter",
        "histogram",
        "boxplot",
        "pie"
    ]
    title: str
    x_axis: str
    y_axis: str
    data: list[
        dict[str, str | int | float | bool | None]
    ]


ContentBlock = Annotated[
    TextBlock | MetricBlock | TableBlock | ChartBlock,
    Field(discriminator="type")
]


class ErrorDetail(BaseModel):
    code: str
    message: str


class AgentResponse(BaseModel):
    status: Literal["success", "partial", "error"]
    blocks: list[ContentBlock]
    errors: list[ErrorDetail] = Field(default_factory=list)



# Pydantic of our Assistante BI 

class ChartRecommendation(BaseModel):
    title: str
    chart_type: Literal[
        "bar", "line", "scatter", "histogram", "boxplot", "pie"
    ]
    x_axis: str
    y_axis: str
    aggregation: Literal["sum", "avg", "count", "min", "max", "none"]
    reason: str


class AssistantResponse(BaseModel):
    message:str
    recommendations: list[ChartRecommendation] = Field(default_factory=list)