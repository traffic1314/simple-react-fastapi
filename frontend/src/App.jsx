import { useCallback, useEffect, useState } from "react";

// 后端地址：自动去掉末尾多余的斜杠，并补齐 https://
const rawApiUrl = (import.meta.env.VITE_API_URL || "http://localhost:8000")
  .trim()
  .replace(/\/+$/, "");
const API_URL = /^https?:\/\//i.test(rawApiUrl) ? rawApiUrl : `https://${rawApiUrl}`;

const STATUS_MAP = {
  running: { text: "云端运行中", color: "#2563eb", bg: "#dbeafe" },
  completed: { text: "仿真完成", color: "#059669", bg: "#d1fae5" },
  failed: { text: "运行失败", color: "#dc2626", bg: "#fee2e2" },
};

export default function App() {
  const [name, setName] = useState("");
  const [steps, setSteps] = useState("10");
  const [simulations, setSimulations] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // 拉取所有仿真任务进度
  const fetchSimulations = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/simulations`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setSimulations(data.simulations || []);
      setError("");
    } catch (err) {
      setError(`获取仿真列表失败（${API_URL}）：${err.message}`);
    }
  }, []);

  useEffect(() => {
    fetchSimulations();
  }, [fetchSimulations]);

  // 只要有任意仿真任务处于 running 状态，就每 1 秒自动轮询 Modal 后端
  const hasRunning = simulations.some((item) => item.status === "running");
  useEffect(() => {
    if (!hasRunning) return;
    const timerId = setInterval(fetchSimulations, 1000);
    return () => clearInterval(timerId);
  }, [hasRunning, fetchSimulations]);

  // 提交新的云端仿真任务
  async function handleStart(e) {
    e.preventDefault();
    const numSteps = Number(steps);
    if (!Number.isInteger(numSteps) || numSteps < 1) {
      setError("请输入大于等于 1 的整数步数");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const res = await fetch(`${API_URL}/api/simulations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, steps: numSteps }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setName("");
      await fetchSimulations();
    } catch (err) {
      setError(`提交仿真任务失败：${err.message}`);
    } finally {
      setSubmitting(false);
    }
  }

  // 删除任务记录
  async function handleDelete(id) {
    try {
      const res = await fetch(`${API_URL}/api/simulations/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await fetchSimulations();
    } catch (err) {
      setError(`删除失败：${err.message}`);
    }
  }

  return (
    <div style={styles.page}>
      <div style={styles.topRow}>
        <div>
          <h1 style={{ margin: "0 0 6px" }}>云端仿真监控台（Render + Modal）</h1>
          <p style={{ margin: 0, color: "#64748b", fontSize: 13 }}>
            后端地址：<code>{API_URL}</code> · 轮询：
            <strong>{hasRunning ? "每 1 秒同步中" : "已暂停（无运行中任务）"}</strong>
          </p>
        </div>
        <button type="button" onClick={fetchSimulations} style={styles.refreshBtn}>
          手动刷新
        </button>
      </div>

      {error && <div style={styles.errorBox}>{error}</div>}

      {/* 提交新仿真任务表单 */}
      <form onSubmit={handleStart} style={styles.card}>
        <div style={styles.formRow}>
          <input
            type="text"
            placeholder="仿真名称（可选，如：慕尼黑场景光线追踪）"
            value={name}
            onChange={(e) => setName(e.target.value)}
            style={{ ...styles.input, flex: 2 }}
          />
          <input
            type="number"
            min="1"
            max="500"
            placeholder="计算步数"
            value={steps}
            onChange={(e) => setSteps(e.target.value)}
            style={{ ...styles.input, flex: 1 }}
            required
          />
          <button type="submit" disabled={submitting} style={styles.primaryBtn}>
            {submitting ? "提交中..." : "启动云端仿真"}
          </button>
        </div>

        <div style={styles.quickRow}>
          <span style={{ fontSize: 13, color: "#64748b" }}>快捷步数：</span>
          {[5, 10, 20, 50].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setSteps(String(n))}
              style={styles.chipBtn}
            >
              {n} 步
            </button>
          ))}
        </div>
      </form>

      {/* 多任务实时进度列表 */}
      <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 20 }}>
        {simulations.length === 0 ? (
          <div style={styles.empty}>
            还没有仿真任务。点击上方“启动云端仿真”，可同时提交多个任务实时监控！
          </div>
        ) : (
          simulations.map((sim) => {
            const badge = STATUS_MAP[sim.status] || STATUS_MAP.running;
            return (
              <div key={sim.id} style={styles.card}>
                <div style={styles.cardHeader}>
                  <div>
                    <strong style={{ fontSize: 16 }}>{sim.name}</strong>
                    <span style={{ marginLeft: 8, fontSize: 12, color: "#94a3b8" }}>
                      #{sim.id}
                    </span>
                    <span
                      style={{
                        marginLeft: 10,
                        padding: "2px 8px",
                        borderRadius: 999,
                        fontSize: 12,
                        fontWeight: 600,
                        color: badge.color,
                        background: badge.bg,
                      }}
                    >
                      {badge.text}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDelete(sim.id)}
                    style={styles.deleteBtn}
                  >
                    删除
                  </button>
                </div>

                {/* 当前执行阶段 */}
                <p style={{ margin: "0 0 10px", fontSize: 14, color: "#334155" }}>
                  当前阶段：<strong>{sim.stage || "准备中..."}</strong>
                </p>

                {/* 进度条 */}
                <div style={styles.barTrack}>
                  <div
                    style={{
                      ...styles.barFill,
                      width: `${sim.progress}%`,
                      background:
                        sim.status === "completed"
                          ? "#10b981"
                          : sim.status === "failed"
                            ? "#ef4444"
                            : "#2563eb",
                    }}
                  />
                </div>

                <div style={styles.metaRow}>
                  <span>
                    进度：<strong>{sim.progress}%</strong>（共 {sim.steps} 批）
                  </span>
                  <span>
                    已耗时：<strong>{sim.elapsed}s</strong>
                  </span>
                </div>

                {sim.error && (
                  <p style={{ margin: "8px 0 0", fontSize: 13, color: "#dc2626" }}>
                    错误详情：{sim.error}
                  </p>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

const styles = {
  page: {
    maxWidth: 760,
    margin: "36px auto",
    padding: "0 20px",
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif',
    color: "#0f172a",
  },
  topRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
    flexWrap: "wrap",
    marginBottom: 18,
  },
  refreshBtn: {
    padding: "7px 14px",
    background: "#f8fafc",
    border: "1px solid #cbd5e1",
    borderRadius: 8,
    fontSize: 13,
    cursor: "pointer",
  },
  card: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: 12,
    padding: 16,
    boxShadow: "0 4px 12px rgba(15,23,42,0.04)",
  },
  errorBox: {
    background: "#fef2f2",
    color: "#b91c1c",
    border: "1px solid #fecaca",
    padding: "10px 14px",
    borderRadius: 8,
    marginBottom: 16,
    fontSize: 14,
  },
  formRow: {
    display: "flex",
    gap: 10,
    flexWrap: "wrap",
  },
  input: {
    padding: "10px 12px",
    border: "1px solid #cbd5e1",
    borderRadius: 8,
    fontSize: 14,
  },
  primaryBtn: {
    padding: "10px 18px",
    background: "#2563eb",
    color: "#fff",
    border: "none",
    borderRadius: 8,
    fontWeight: 600,
    cursor: "pointer",
  },
  quickRow: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
    flexWrap: "wrap",
  },
  chipBtn: {
    padding: "4px 10px",
    background: "#f1f5f9",
    border: "1px solid #cbd5e1",
    borderRadius: 999,
    fontSize: 12,
    cursor: "pointer",
  },
  cardHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  deleteBtn: {
    padding: "4px 10px",
    background: "#fef2f2",
    color: "#dc2626",
    border: "1px solid #fecaca",
    borderRadius: 6,
    fontSize: 12,
    cursor: "pointer",
  },
  barTrack: {
    width: "100%",
    height: 12,
    background: "#e2e8f0",
    borderRadius: 999,
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    transition: "width 0.35s ease",
  },
  metaRow: {
    display: "flex",
    justifyContent: "space-between",
    marginTop: 8,
    fontSize: 13,
    color: "#475569",
  },
  empty: {
    textAlign: "center",
    padding: 36,
    color: "#64748b",
    border: "1px dashed #cbd5e1",
    borderRadius: 12,
  },
};
