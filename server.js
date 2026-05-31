const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

app.use(express.static(path.join(__dirname, 'public')));

// 儲存所有學生提交結果
const submissions = new Map(); // studentId -> submission
const dashboards = new Set();  // dashboard WebSocket connections

function broadcast(data) {
  const msg = JSON.stringify(data);
  dashboards.forEach(ws => {
    if (ws.readyState === WebSocket.OPEN) ws.send(msg);
  });
}

wss.on('connection', (ws) => {
  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }

    if (msg.type === 'dashboard_join') {
      dashboards.add(ws);
      // 把目前所有已提交結果推給新加入的儀表板
      ws.send(JSON.stringify({
        type: 'all_submissions',
        submissions: Array.from(submissions.values())
      }));
    }

    if (msg.type === 'submit') {
      const entry = {
        id: msg.id,
        name: msg.name,
        scores: msg.scores,      // [s1..s5] 每維度2~10分
        total: msg.total !== undefined ? msg.total : msg.scores.reduce((a, b) => a + b, 0),
        submittedAt: new Date().toISOString()
      };
      submissions.set(msg.id, entry);

      // 回傳結果給學生
      ws.send(JSON.stringify({ type: 'result', ...entry }));

      // 廣播給所有儀表板
      broadcast({ type: 'new_submission', submission: entry });
    }

    if (msg.type === 'reset_all') {
      submissions.clear();
      broadcast({ type: 'reset' });
    }
  });

  ws.on('close', () => {
    dashboards.delete(ws);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`✅ 伺服器啟動於 http://localhost:${PORT}`);
  console.log(`📊 老師儀表板: http://localhost:${PORT}/dashboard.html`);
  console.log(`📝 學生評測頁: http://localhost:${PORT}`);
});
