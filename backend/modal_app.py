"""
Modal Serverless GPU + FastAPI 异步仿真后端模板（modal_app.py）

架构亮点（超级省钱）：
1. FastAPI 接口层跑在极便宜的 CPU 容器上：前端每 1 秒轮询进度完全不烧 GPU 钱！
2. 仿真计算层（run_gpu_simulation）跑在按秒计费的 NVIDIA GPU 容器上（如 L4 / T4 / A10G）：
   通过 .spawn() 后台启动，算完自动销毁 GPU 停止计费，闲时 0 费用！
3. 进度存在 Modal 内置的云端持久化字典（modal.Dict）里：无需自己装 Redis/数据库，重启不丢。
"""

import time
import uuid
import modal
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

app = modal.App("sionna-rt-demo")

# 1. 云端持久化字典：用来在 FastAPI(CPU) 和 仿真任务(GPU) 之间共享实时进度
task_store = modal.Dict.from_name("sionna-sim-tasks", create_if_missing=True)

# 2. 轻量 CPU 镜像（只跑 FastAPI 接口，启动极快）
web_image = modal.Image.debian_slim(python_version="3.11").pip_install(
    "fastapi[standard]"
)

# 3. GPU 仿真镜像（真正跑 Sionna RT 时，把下面注释里的 sionna-rt / tensorflow 取消注释即可）
gpu_image = (
    modal.Image.from_registry(
        "nvidia/cuda:12.4.1-runtime-ubuntu22.04",
        add_python="3.11",
    )
    .apt_install("llvm")
    .pip_install(
        "numpy",
        # 正式跑 Sionna RT 时取消下面注释（不同版本按 Sionna 官方文档指定）：
        # "tensorflow[and-cuda]",
        # "sionna-rt",
    )
)


# ============================================================
# A. GPU 后台仿真函数（按秒计费，不调用时不花一分钱）
# ============================================================
@app.function(
    image=gpu_image,
    # gpu="T4",  # 绑卡后取消注释即可开启 GPU（如 "T4" / "L4" / "A10G"）
    timeout=1800,  # 单次仿真最长允许 30 分钟
)
def run_gpu_simulation(task_id: str, name: str, steps: int):
    started_at = time.time()

    def update(progress: float, stage: str, status: str = "running", error: str = ""):
        task_store[task_id] = {
            "id": task_id,
            "name": name,
            "steps": steps,
            "progress": round(progress, 1),
            "stage": stage,
            "status": status,
            "elapsed": round(time.time() - started_at, 1),
            "error": error,
        }

    try:
        update(5, "GPU 容器已启动，正在加载场景...")
        # TODO: 在这里替换成你的 Sionna RT 场景加载代码，例如：
        # import sionna.rt as rt
        # scene = rt.load_scene(rt.scene.munich)
        time.sleep(1)

        for i in range(steps):
            # TODO: 在这里替换成你的单步光线追踪计算，例如：
            # paths = scene.compute_paths(...)
            time.sleep(1)
            pct = 5 + ((i + 1) / steps) * 90
            update(pct, f"GPU 光线追踪计算中：第 {i + 1}/{steps} 批")

        update(100, "仿真完成！结果已就绪", status="completed")
    except Exception as exc:
        update(0, "仿真出错", status="failed", error=str(exc))


# ============================================================
# B. FastAPI 入口层（跑在 CPU 上，专门接 React 请求与查进度）
# ============================================================
web_app = FastAPI(title="Modal GPU + FastAPI 仿真控制台")

web_app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # 上线后可改成你的 Render 前端域名
    allow_methods=["*"],
    allow_headers=["*"],
)


class SimRequest(BaseModel):
    name: str = Field(default="", max_length=40)
    steps: int = Field(default=10, ge=1, le=500, description="模拟分批计算的步数")


@web_app.get("/")
def root():
    return {"status": "ok", "message": "Modal FastAPI 后端运行中！访问 /docs 查看接口"}


@web_app.post("/api/simulations")
def start_simulation(req: SimRequest):
    task_id = uuid.uuid4().hex[:8]
    name = req.name.strip() or f"仿真任务 #{task_id}"

    initial_state = {
        "id": task_id,
        "name": name,
        "steps": req.steps,
        "progress": 0.0,
        "stage": "已提交，正在唤醒 GPU 容器...",
        "status": "running",
        "elapsed": 0.0,
        "error": "",
    }
    task_store[task_id] = initial_state

    # 关键：.spawn() 异步在云端拉起 GPU 函数，不阻塞当前 HTTP 请求！
    run_gpu_simulation.spawn(task_id, name, req.steps)
    return initial_state


@web_app.get("/api/simulations")
def list_simulations():
    items = list(task_store.values())
    return {"simulations": items}


@web_app.get("/api/simulations/{task_id}")
def get_simulation(task_id: str):
    if task_id not in task_store:
        raise HTTPException(status_code=404, detail="找不到该仿真任务")
    return task_store[task_id]


@web_app.delete("/api/simulations/{task_id}")
def delete_simulation(task_id: str):
    if task_id in task_store:
        del task_store[task_id]
    return {"deleted": task_id}


# 把 FastAPI 暴露成 Modal 的公网 HTTPS 接口
@app.function(image=web_image)
@modal.asgi_app()
def fastapi_app():
    return web_app
