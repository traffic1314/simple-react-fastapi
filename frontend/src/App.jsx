import { useState } from "react";

// 后端地址：本地是 localhost:8000；部署到 Render 时自动读取环境变量并补齐 https://
const rawApiUrl = (import.meta.env.VITE_API_URL || "http://localhost:8000").trim();
const API_URL = /^https?:\/\//i.test(rawApiUrl) ? rawApiUrl : `https://${rawApiUrl}`;

export default function App() {
  const [helloMsg, setHelloMsg] = useState("（还没点按钮）");
  const [name, setName] = useState("");
  const [reply, setReply] = useState("");

  // 动作 1：向后端 GET 要数据
  async function getHello() {
    const res = await fetch(`${API_URL}/api/hello`);
    const data = await res.json();
    setHelloMsg(data.message);
  }

  // 动作 2：向后端 POST 发数据
  async function sendName() {
    const res = await fetch(`${API_URL}/api/greet`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = await res.json();
    setReply(data.reply);
  }

  return (
    <div style={{ padding: 40, fontFamily: "sans-serif", lineHeight: 2 }}>
      <h1>最简前后端分离 Demo</h1>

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
