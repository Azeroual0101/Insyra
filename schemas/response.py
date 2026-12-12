"""Public API contracts: BI report blocks and independent dashboard advice."""
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StrictInt, StrictFloat, model_validator


Cell = str | int | float | bool | None
ChartType = Literal['bar', 'line', 'scatter', 'histogram', 'boxplot', 'pie']
Aggregation = Literal['sum', 'avg', 'count', 'min', 'max', 'none']


class ResponseModel(BaseModel):
    model_config = ConfigDict(extra='forbid', allow_inf_nan=False)


class TextBlock(ResponseModel):
    type: Literal['text']
    content: str


class MetricBlock(ResponseModel):
    type: Literal['metric']
    label: str
    value: StrictInt | StrictFloat
    unit: str | None = None


class TableData(ResponseModel):
    columns: list[str] = Field(min_length=1)
    rows: list[list[Cell]]

    @model_validator(mode='after')
    def validate_rows(self):
        if any(len(row) != len(self.columns) for row in self.rows):
            raise ValueError('Every table row must match the number of columns')
        return self


class TableBlock(TableData):
    type: Literal['table']


class ChartBlock(ResponseModel):
    type: Literal['chart']
    chart_type: ChartType
    title: str
    x_axis: str
    y_axis: str
    data: list[dict[str, Cell]]


ContentBlock = Annotated[TextBlock | MetricBlock | TableBlock | ChartBlock, Field(discriminator='type')]


class ErrorDetail(ResponseModel):
    code: str
    message: str


class AgentResponse(ResponseModel):
    status: Literal['success', 'partial', 'error']
    blocks: list[ContentBlock]
    errors: list[ErrorDetail] = Field(default_factory=list)


# The formatter selects server-built blocks rather than regenerating numerical data.
class BIFormatPlan(ResponseModel):
    message: str
    block_indices: list[int]
    # Optional qualitative table, e.g. explaining the meaning of column names.
    explanation_table: TableData | None = None


class ChartRecommendation(ResponseModel):
    title: str
    chart_type: ChartType
    x_axis: str | None
    y_axis: str | None
    aggregation: Aggregation
    reason: str

    @model_validator(mode='after')
    def validate_axes(self):
        if not self.x_axis or not self.x_axis.strip():
            raise ValueError('A recommendation requires a dataset column on the X axis')
        if self.chart_type in ('line', 'scatter') and not self.y_axis:
            raise ValueError('Line and scatter require a Y column')
        if self.chart_type in ('histogram', 'boxplot') and self.y_axis is not None:
            raise ValueError('Histogram and boxplot use only X')
        if self.chart_type in ('scatter', 'histogram', 'boxplot') and self.aggregation != 'none':
            raise ValueError('Scatter, histogram and boxplot use aggregation none')
        if self.chart_type in ('bar', 'pie', 'line') and self.y_axis is None and self.aggregation != 'count':
            raise ValueError('Without Y, use count for category charts')
        return self


class AssistantTable(TableData):
    title: str


class AssistantResponse(ResponseModel):
    response_type: Literal['text', 'table', 'recommendations']
    message: str
    table: AssistantTable | None = None
    recommendations: list[ChartRecommendation] = Field(default_factory=list)

    @model_validator(mode='after')
    def validate_content(self):
        expected = 'table' if self.table is not None else 'recommendations' if self.recommendations else 'text'
        if self.response_type != expected:
            raise ValueError(f'response_type must be {expected}')
        if not self.message.strip() and not self.table and not self.recommendations:
            raise ValueError('The response is empty')
        return self
