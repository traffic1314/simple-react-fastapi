import { useCallback, useEffect, useState } from "react";

// 后端地址：自动去掉末尾多余的斜杠，并补齐 https://
const rawApiUrl = (import.meta.env.VITE_API_URL || "http://localhost:8000")
  .trim()
  .replace(/\/+$/, "");
const API_URL = /^https?:\/\//i.test(rawApiUrl) ? rawApiUrl : `https://${rawApiUrl}`;

const STATUS_MAP = {
  running: { text: "计时中", color: "#2563eb", bg: "#dbeafe" },
  completed: { text: "已完成", color: "#059669", bg: "#d1fae5" },
  stopped: { text: "已停止", color: "#64748b", bg: "#e2e8f0" },
};

export default function App() {
  const [name, setName] = useState("");
  const [duration, setDuration] = useState("15");
  const [timers, setTimers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // 从后端拉取全部计时器最新进度
  const fetchTimers = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/timers`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setTimers(data.timers || []);
      setError("");
    } catch (err) {
      setError(`获取计时器失败（${API_URL}）：${err.message}`);
    }
  }, []);

  // 页面刚打开时先拉取一次
  useEffect(() => {
    fetchTimers();
  }, [fetchTimers]);

  // 只要有任意一个计时器处于 running 状态，就每 500ms 轮询一次后端进度
  const hasRunning = timers.some((t) => t.status === "running");
  useEffect(() => {
    if (!hasRunning) return;
    const intervalId = setInterval(fetchTimers, 500);
    return () => clearInterval(intervalId);
  }, [hasRunning, fetchTimers]);

  // 提交表单：让后端启动一个新的计时器
  async function handleStartTimer(e) {
    e.preventDefault();
    const seconds = Number(duration);
    if (!Number.isInteger(seconds) || seconds < 1) {
      setError("请输入大于等于 1 的整数秒数");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API_URL}/api/timers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, duration: seconds }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setName("");
      await fetchTimers();
    } catch (err) {
      setError(`创建计时器失败：${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  // 手动停止计时器
  async function handleStop(id) {
    try {
      const res = await fetch(`${API_URL}/api/timers/${id}/stop`, { method: "POST" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await fetchTimers();
    } catch (err) {
      setError(`停止失败：${err.message}`);
    }
  }

  // 删除计时器
  async function handleDelete(id) {
    try {
      const res = await fetch(`${API_URL}/api/timers/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await fetchTimers();
    } catch (err) {
      setError(`删除失败：${err.message}`);
    }
  }

  return (
    <div style={styles.page}>
      <h1 style={{ margin: "0 0 6px" }}>多任务云端计时器</h1>
      <p style={{ margin: "0 0 20px", color: "#64748b", fontSize: 14 }}>
        后端地址：<code>{API_URL}</code> · 轮询状态：
        <strong>{hasRunning ? "每 0.5 秒同步中" : "已暂停（无运行中任务）"}</strong>
      </p>

      {error && <div style={styles.errorBox}>{error}</div>}

      {/* 新建计时器表单 */}
      <form onSubmit={handleStartTimer} style={styles.card}>
        <div style={styles.formRow}>
          <input
            type="text"
            placeholder="任务名称（可选，如：煮鸡蛋）"
            value={name}
            onChange={(e) => setName(e.target.value)}
            style={{ ...styles.input, flex: 2 }}
          />
          <input
            type="number"
            min="1"
            max="86400"
            placeholder="时长（秒）"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            style={{ ...styles.input, flex: 1 }}
            required
          />
          <button type="submit" disabled={loading} style={styles.primaryBtn}>
            {loading ? "启动中..." : "启动计时器"}
          </button>
        </div>

        <div style={styles.quickRow}>
          <span style={{ fontSize: 13, color: "#64748b" }}>快捷时长：</span>
          {[10, 30, 60, 300].map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => setDuration(String(sec))}
              style={styles.chipBtn}
            >
              {sec >= 60 ? `${sec / 60} 分钟` : `${sec} 秒`}
            </button>
          ))}
        </div>
      </form>

      {/* 多任务进度列表 */}
      <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 20 }}>
        {timers.length === 0 ? (
          <div style={styles.empty}>还没有计时器，在上面输入秒数启动一个（可以连续启动多个）！</div>
        ) : (
          timers.map((t) => {
            const badge = STATUS_MAP[t.status] || STATUS_MAP.stopped;
            return (
              <div key={t.id} style={styles.card}>
                <div style={styles.timerHeader}>
                  <div>
                    <strong style={{ fontSize: 16 }}>
                      #{t.id} {t.name}
                    </strong>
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

                  <div style={{ display: "flex", gap: 8 }}>
                    {t.status === "running" && (
                      <button
                        type="button"
                        onClick={() => handleStop(t.id)}
                        style={styles.stopBtn}
                      >
                        停止
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDelete(t.id)}
                      style={styles.deleteBtn}
                    >
                      删除
                    </button>
                  </div>
                </div>

                {/* 进度条 */}
                <div style={styles.barTrack}>
                  <div
                    style={{
                      ...styles.barFill,
                      width: `${t.progress}%`,
                      background: t.status === "completed" ? "#10b981" : "#2563eb",
                    }}
                  />
                </div>

                <div style={styles.timerMeta}>
                  <span>
                    已用 <strong>{t.elapsed}s</strong> / 总计 <strong>{t.duration}s</strong>
                  </span>
                  <span>
                    剩余 <strong>{t.remaining}s</strong>（{t.progress}%）
                  </span>
                </div>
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
    maxWidth: 720,
    margin: "36px auto",
    padding: "0 20px",
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif',
    color: "#0f172a",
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
  timerHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  stopBtn: {
    padding: "4px 10px",
    background: "#fffbeb",
    color: "#b45309",
    border: "1px solid #fde68a",
    borderRadius: 6,
    fontSize: 12,
    cursor: "pointer",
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
    transition: "width 0.3s ease",
  },
  timerMeta: {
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
