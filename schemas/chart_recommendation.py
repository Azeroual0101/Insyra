from pydantic import BaseModel, Field
from typing import Any

class ChartRecommendation(BaseModel):
    title: str
    chart_type: str
    description: str
    x_axis: str | None = None
    y_axis: str | None = None
    aggregation: str | None = None
    reason: str

class AssistantResponse(BaseModel):
    message: str
    recommendations: list[ChartRecommendation] = Field(
        default_factory=list
    )