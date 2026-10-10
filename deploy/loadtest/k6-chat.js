/* global __ENV, __VU, __ITER, open */
// Load test: N virtual users sign in, open Socket.IO (raw engine.io v4 protocol) and send
// messages into one shared group. Use it to size api replicas.
//
//   k6 run -e BASE=https://messenger.example.com -e USERS_FILE=users.json -e CONVERSATION=<groupId> deploy/loadtest/k6-chat.js
//
// users.json: [{ "email": "...", "password": "..." }, ...]  (members of the group's org)
import http from 'k6/http';
import ws from 'k6/ws';
import { check, sleep } from 'k6';
import { Counter, Trend } from 'k6/metrics';

const BASE = __ENV.BASE || 'http://localhost:8080';
const CONVERSATION = __ENV.CONVERSATION;
const users = JSON.parse(open(__ENV.USERS_FILE || './users.json'));
const acked = new Counter('messages_acked');
const ackLatency = new Trend('message_ack_ms', true);

export const options = {
  scenarios: {
    chat: { executor: 'ramping-vus', startVUs: 0, stages: [{ duration: '1m', target: users.length }, { duration: '3m', target: users.length }, { duration: '30s', target: 0 }] },
  },
  thresholds: { message_ack_ms: ['p(95)<500'] },
};

export default function () {
  const u = users[(__VU - 1) % users.length];
  const res = http.post(`${BASE}/api/auth/sign-in/email`, JSON.stringify(u), {
    headers: { 'content-type': 'application/json', origin: BASE },
  });
  check(res, { 'signed in': (r) => r.status === 200 });
  const cookie = Object.entries(res.cookies).map(([k, v]) => `${k}=${v[0].value}`).join('; ');
  const url = `${BASE.replace(/^http/, 'ws')}/socket.io/?EIO=4&transport=websocket`;

  ws.connect(url, { headers: { cookie, origin: BASE } }, (socket) => {
    let ackId = 0;
    const pending = {};
    socket.on('message', (msg) => {
      if (msg === '2') return socket.send('3'); // ping/pong
      if (msg.startsWith('0')) return socket.send('40'); // open -> connect namespace
      const m = msg.match(/^43(\d+)(.*)$/); // ack
      if (m && pending[m[1]]) {
        ackLatency.add(Date.now() - pending[m[1]]);
        acked.add(1);
        delete pending[m[1]];
      }
    });
    socket.setInterval(() => {
      if (!CONVERSATION) return;
      const id = ackId++;
      pending[id] = Date.now();
      const payload = { uid: `${__VU}-${__ITER}-${id}-${Date.now()}`, conversationId: CONVERSATION, type: 'text', text: 'load test' };
      socket.send(`42${id}${JSON.stringify(['message:send', payload])}`);
    }, 5000);
    socket.setTimeout(() => socket.close(), 60_000);
  });
  sleep(1);
}
