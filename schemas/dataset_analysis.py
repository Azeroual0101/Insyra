
from pydantic import BaseModel, Field
from typing import Any


class ColumnInfo(BaseModel):
    name: str
    dtype: str
    semantic_type: str | None = None
    unique_count: int | None = None
    missing_count: int = 0
    sample_values: list[Any] = Field(default_factory=list)
    statistics: dict[str, Any] = Field(default_factory=dict)


class DatasetOverview(BaseModel):
    dataset_id: str
    row_count: int
    column_count: int
    columns: list[ColumnInfo]


class CorrelationInfo(BaseModel):
    column_1: str
    column_2: str
    coefficient: float


class DatasetAnalysisContext(BaseModel):
    overview: DatasetOverview
    correlations: list[CorrelationInfo] = Field(default_factory=list)
    data_quality: dict[str, Any] = Field(default_factory=dict)
    preview: list[dict[str, Any]] = Field(default_factory=list)
