from tools.utils_pilotage.utils import scoped_registry
from pathlib import Path
from langchain_core.tools import tool
import json 
from schemas.tool_result import ToolResult, ToolError




@tool
def list_datasets() -> str:
    
    """List all available datasets registered in the system, including
    uploaded CSV files and generated Parquet datasets.
    Return their unique identifiers and filenames.
    Use this tool whenever the user asks which datasets are available.
    """    

    def failure(code: str, message: str) -> str:
        return ToolResult(
            status="error",
            tool_name="list_datasets",
            data={},
            error=ToolError(
                code=code,
                message=message
            )
        ).model_dump_json()
    
    try:
        registry = scoped_registry()
        result = ToolResult(
            status = "success",
            tool_name = "list_datasets",
            data=registry,
            error=None
            )
        return result.model_dump_json()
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

