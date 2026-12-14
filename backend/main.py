from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI()

# 允许前端（React）跨域访问后端
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # 学习阶段先放行所有前端地址
    allow_methods=["*"],
    allow_headers=["*"],
)


# 首页欢迎信息（直接访问后端网址时不再显示 Not Found）
@app.get("/")
def root():
    return {"status": "ok", "message": "FastAPI 后端运行中！请访问 /api/hello 或 /docs"}


# 接口 1：前端“取数据”（GET）
@app.get("/api/hello")
def say_hello():
    return {"message": "你好！这句话是 FastAPI 后端返回给你的"}


# 定义前端传过来的数据格式
class NameInput(BaseModel):
    name: str


# 接口 2：前端“发数据给后端处理”（POST）
@app.post("/api/greet")
def greet_user(data: NameInput):
    return {"reply": f"后端收到啦！欢迎你，{data.name}！"}
