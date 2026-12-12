from langchain_groq import ChatGroq
from langchain_core.messages import HumanMessage, ToolMessage, AIMessage
from tools.analyse_data import analyse_data
from dotenv import load_dotenv

from schemas.tool_result import ToolResult
import os

load_dotenv()

api_key = os.getenv("GROQ_API_KEY")

if not api_key:
    raise ValueError("Api is missing")

groq = ChatGroq(
    model="openai/gpt-oss-20b",
    temperature=0,
    api_key=api_key

)
groq_with_tools = groq.bind_tools([analyse_data])

message = []
while True:
    usr = input("USR : ")
    message.append(HumanMessage(content=usr))
    response = groq_with_tools.invoke(message)
    message.append(response)


    for tool_call in response.tool_calls:
        if tool_call["name"] == "analyse_data":
            result = analyse_data.invoke(tool_call["args"])
            message.append(
                ToolMessage(
                    content=result,
                    tool_call_id=tool_call["id"]
                )
            )

    for mes in message :
        if not isinstance(mes, ToolMessage):
            break
        resul = ToolResult.model_validate_json(mes.content)

        val_res = []
        val_res.append(resul.model_dump())
        print(val_res)

    
    if response.tool_calls:
        res = groq_with_tools.invoke(message)
        message.append(res)
        print("AI :", res.content)
        
    else:
        print("AI :", response.content)
