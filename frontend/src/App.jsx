import { useState } from "react";

// 后端地址：自动去掉末尾多余的斜杠，并补齐 https://
const rawApiUrl = (import.meta.env.VITE_API_URL || "http://localhost:8000")
  .trim()
  .replace(/\/+$/, "");
const API_URL = /^https?:\/\//i.test(rawApiUrl) ? rawApiUrl : `https://${rawApiUrl}`;

export default function App() {
  const [helloMsg, setHelloMsg] = useState("（还没点按钮）");
  const [name, setName] = useState("");
  const [reply, setReply] = useState("");
  const [error, setError] = useState("");

  // 动作 1：向后端 GET 要数据
  async function getHello() {
    setError("");
    setHelloMsg("正在请求后端（Render 免费版首次唤醒可能需要 20~40 秒）...");
    try {
      const res = await fetch(`${API_URL}/api/hello`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setHelloMsg(data.message);
    } catch (err) {
      setHelloMsg("请求失败");
      setError(`请求 ${API_URL}/api/hello 失败：${err.message}`);
    }
  }

  // 动作 2：向后端 POST 发数据
  async function sendName() {
    setError("");
    setReply("正在发送给后端...");
    try {
      const res = await fetch(`${API_URL}/api/greet`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name || "朋友" }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setReply(data.reply);
    } catch (err) {
      setReply("请求失败");
      setError(`请求 ${API_URL}/api/greet 失败：${err.message}`);
    }
  }

  return (
    <div style={{ padding: 40, fontFamily: "sans-serif", lineHeight: 2 }}>
      <h1>最简前后端分离 Demo</h1>
      <p style={{ color: "#666", fontSize: 14 }}>
        当前前端连接的后端地址：<code>{API_URL}</code>
      </p>

      {error && (
        <p style={{ color: "red", background: "#fee", padding: "8px 12px", borderRadius: 6 }}>
          {error}
        </p>
      )}

      {/* 实验 1：GET */}
      <div>
        <button onClick={getHello}>1. 点我向后端要数据（GET）</button>
        <p>后端返回：{helloMsg}</p>
      </div>

      <hr />

      {/* 实验 2：POST */}
      <div>
        <input
          placeholder="输入你的名字"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button onClick={sendName} style={{ marginLeft: 8 }}>
          2. 发送给后端（POST）
        </button>
        <p>后端回复：{reply}</p>
      </div>
    </div>
  );
}
