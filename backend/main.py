import time
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

app = FastAPI(title="多任务计时器 API")

# 允许前端（React）跨域访问后端
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# 内存存储所有计时器任务（key 为任务 ID）
timers: dict[int, dict] = {}
next_id = 1


class TimerCreate(BaseModel):
    name: str = Field(default="", max_length=40)
    duration: int = Field(..., ge=1, le=86400, description="计时长度（秒），1~86400")


def serialize_timer(t: dict) -> dict:
    """根据当前时间实时计算某个计时器的已用时间、剩余时间和百分比进度"""
    now = t["stopped_at"] if t["stopped_at"] is not None else time.time()
    elapsed = min(max(0.0, now - t["started_at"]), float(t["duration"]))
    remaining = max(0.0, float(t["duration"]) - elapsed)
    progress = round((elapsed / t["duration"]) * 100, 1)

    if t["stopped_at"] is not None:
        status = "stopped"
    elif remaining <= 0:
        status = "completed"
    else:
        status = "running"

    return {
        "id": t["id"],
        "name": t["name"],
        "duration": t["duration"],
        "elapsed": round(elapsed, 1),
        "remaining": round(remaining, 1),
        "progress": progress,
        "status": status,
    }


@app.get("/")
def root():
    return {"status": "ok", "message": "多任务计时器 FastAPI 后端运行中！请访问 /docs"}


# 1. 创建并启动一个新计时器
@app.post("/api/timers")
def create_timer(data: TimerCreate):
    global next_id
    timer_id = next_id
    next_id += 1

    name = data.name.strip() or f"计时器 #{timer_id}"
    timer = {
        "id": timer_id,
        "name": name,
        "duration": data.duration,
        "started_at": time.time(),
        "stopped_at": None,
    }
    timers[timer_id] = timer
    return serialize_timer(timer)


# 2. 获取所有计时器的实时进度
@app.get("/api/timers")
def list_timers():
    items = [serialize_timer(t) for t in reversed(list(timers.values()))]
    return {"timers": items}


# 3. 手动停止某个正在运行的计时器
@app.post("/api/timers/{timer_id}/stop")
def stop_timer(timer_id: int):
    timer = timers.get(timer_id)
    if not timer:
        raise HTTPException(status_code=404, detail="找不到该计时器")
    if timer["stopped_at"] is None:
        timer["stopped_at"] = time.time()
    return serialize_timer(timer)


# 4. 删除某个计时器
@app.delete("/api/timers/{timer_id}")
def delete_timer(timer_id: int):
    if timer_id not in timers:
        raise HTTPException(status_code=404, detail="找不到该计时器")
    del timers[timer_id]
    return {"deleted": timer_id}
