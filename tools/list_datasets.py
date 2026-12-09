from pathlib import Path
from langchain_core.tools import tool
import json 
from schemas.tool_result import ToolResult, ToolError
BASE_DIR = Path(__file__).resolve().parent

REG_DIR = BASE_DIR.parent / "register" / "reg.json"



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
        with open(REG_DIR, "r", encoding="utf-8") as f:
            registry = json.load(f)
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

