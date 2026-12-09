from typing import Any, Literal
from pydantic import BaseModel, Field


class ToolError(BaseModel):
    code: str
    message: str


class ToolResult(BaseModel):
    status: Literal["success", "error"]
    tool_name: str
    data: dict[str, Any] = Field(default_factory=dict)
    error: ToolError | None = None