'use strict';
// Mochi's chat in the island (like Coucou): drop Mochi on something on your screen and the island opens here,
// with what he looked at in a little pill on top ("● Chrome · Wat is een API?"). Ask, and ask on: the
// conversation stays until you start a new one. Without anything picked it is just a chat with Mochi.
// Mochi sits bottom left (drawn on the canvas behind this page), the questions are pills on the right,
// his answers plain text on the left. The answers come from the AI in Settings → AI (buddy-main.cjs).
// Talking: the microphone (or Ctrl+Alt+Space) starts Windows' own voice typing in the chat field; when you stop talking
// your question goes by itself, and Mochi reads his answer out loud with a Windows voice (Settings → General → Mochi talks).
(function robotChat() {
  const api = window.mau;
  if (!api?.buddyAsk) return;
  const root = document.createElement('section'); root.id = 'mau-chat'; document.body.appendChild(root);
  const style = document.createElement('style'); style.textContent = `
#mau-chat{position:absolute;z-index:60;display:none;color:#f2f2f4;font:12.5px/1.5 Inter, "Segoe UI",sans-serif;pointer-events:auto}
#mau-chat *{box-sizing:border-box}
#mau-chat .cr-top{position:absolute;left:16px;right:12px;top:4px;height:28px;display:flex;align-items:center;gap:8px}
#mau-chat .cr-ctx{flex:0 1 auto;min-width:0;display:flex;align-items:center;gap:7px;padding:4px 11px;border-radius:999px;background:rgba(255,255,255,.08);font-size:11.5px;font-weight:600;color:#e8e8ef;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#mau-chat .cr-ctx i{width:7px;height:7px;border-radius:50%;background:#5ee07a;box-shadow:0 0 6px #5ee07a;flex:none}
#mau-chat .cr-ctx button{border:0;background:transparent;color:#9a9aa6;cursor:pointer;font-size:12px;padding:0 0 0 4px}
#mau-chat .cr-ctx img{width:30px;height:19px;object-fit:cover;border-radius:5px;cursor:zoom-in;flex:none;box-shadow:0 0 0 1px rgba(255,255,255,.25)}
#mau-chat .cr-ctx span{overflow:hidden;text-overflow:ellipsis}
#mau-chat .cr-via{flex:none;font-size:10.5px;color:#8a8a96;border:0;background:transparent;padding:0;font-family:inherit}
#mau-chat .cr-via.off{color:#ffb4a8;cursor:pointer;text-decoration:underline}
#mau-chat .cr-via.cr-plus{color:#ffd66b}
#mau-chat .cr-write{margin:8px 0 2px;padding:7px 10px;border-radius:10px;background:rgba(255,255,255,.06);color:#d6d6de;font-size:11.5px;white-space:pre-wrap;max-height:84px;overflow:hidden}
#mau-chat .cr-wchips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
#mau-chat .cr-wchips .cr-row{height:28px}
#mau-chat .cr-pick{flex:none;display:flex;padding:2px;border-radius:999px;background:rgba(255,255,255,.07)}
#mau-chat .cr-pick button{border:0;border-radius:999px;padding:3px 10px;background:transparent;color:#9a9aa6;font:600 11px Inter, "Segoe UI", sans-serif;cursor:pointer;display:flex;align-items:center;gap:5px}
#mau-chat .cr-pick button i{width:7px;height:7px;border-radius:50%;background:var(--c)}
#mau-chat .cr-pick button.on{background:rgba(255,255,255,.16);color:#fff}
#mau-chat .cr-fix{display:inline-block;margin-top:6px;border:0;border-radius:999px;padding:5px 12px;background:#fff;color:#111;font:700 11.5px Inter, "Segoe UI", sans-serif;cursor:pointer}
#mau-chat .cr-new{margin-left:auto;flex:none;border:0;border-radius:999px;padding:4px 11px;background:rgba(255,255,255,.08);color:#c9c9d2;font:600 11px Inter, "Segoe UI", sans-serif;cursor:pointer}
#mau-chat .cr-new:hover{background:rgba(255,255,255,.14);color:#fff}
#mau-chat .cr-msgs{position:absolute;left:20px;right:16px;top:40px;bottom:68px;overflow:auto;display:flex;flex-direction:column;gap:12px;padding-right:4px;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.15) transparent}
#mau-chat .cr-me{align-self:flex-end;max-width:70%;text-align:right;font-weight:500;font-size:13px;color:rgba(255,255,255,.5)}
#mau-chat .cr-ai{align-self:flex-start;max-width:100%;font:17px/1.48 Inter, "Segoe UI",sans-serif;letter-spacing:-.1px;color:#fff;user-select:text}
#mau-chat .cr-ai p{margin:0 0 9px}#mau-chat .cr-ai p:last-child{margin-bottom:0}
#mau-chat .cr-ai ul,#mau-chat .cr-ai ol{margin:2px 0 7px;padding-left:18px}#mau-chat .cr-ai li{margin:2px 0}
#mau-chat .cr-ai code{font:13px "Cascadia Code",Consolas,monospace;background:rgba(255,255,255,.1);border-radius:7px;padding:2px 7px;color:#fff}
#mau-chat .cr-ai pre{margin:6px 0 9px;padding:10px 13px;border-radius:12px;background:rgba(255,255,255,.07);font:12.5px/1.5 "Cascadia Code",Consolas,monospace;color:#fff;white-space:pre-wrap;user-select:text}
#mau-chat .cr-err{color:#ffb4a8}
#mau-chat .cr-wait{align-self:flex-start;display:flex;gap:5px;padding:6px 2px}
#mau-chat .cr-wait i{width:6px;height:6px;border-radius:50%;background:#fff;animation:crb 1s infinite}
#mau-chat .cr-wait i:nth-child(2){animation-delay:.15s}#mau-chat .cr-wait i:nth-child(3){animation-delay:.3s}
@keyframes crb{0%,100%{opacity:.3;transform:none}50%{opacity:1;transform:translateY(-3px)}}
#mau-chat .cr-fixes{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-direction:column;gap:5px}
#mau-chat .cr-fixes li{background:rgba(255,255,255,.06);border-radius:10px;padding:6px 9px;font-size:11.5px}
#mau-chat .cr-fixes del{color:#ff8f8f}#mau-chat .cr-fixes ins{color:#9be37a;text-decoration:none}
#mau-chat .cr-fixes small{display:block;color:#8a8a96}
#mau-chat .cr-steps{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-direction:column;gap:4px}
#mau-chat .cr-steps li{display:flex;flex-wrap:wrap;gap:7px;align-items:baseline;background:rgba(255,255,255,.06);border-radius:10px;padding:5px 9px;font-size:11.5px;color:#d6d6de}
#mau-chat .cr-steps li b{width:10px;flex:none;color:#8a8a96}#mau-chat .cr-steps li.ok b{color:#9be37a}#mau-chat .cr-steps li.fail b{color:#ff8f8f}
#mau-chat .cr-steps li.busy{background:rgba(255,255,255,.12)}#mau-chat .cr-steps li.busy b{color:#fff}
#mau-chat .cr-steps pre{flex-basis:100%;margin:2px 0 0;white-space:pre-wrap;word-break:break-all;font:11px Consolas,monospace;color:#c9c9d1}
#mau-chat .cr-act{margin-top:10px;border:0;border-radius:999px;padding:8px 15px;background:#fff;color:#141416;font:600 12.5px Inter, "Segoe UI", sans-serif;cursor:pointer}
#mau-chat .cr-chips{position:absolute;left:16px;right:16px;bottom:66px;display:flex;flex-wrap:wrap;gap:8px}
#mau-chat .cr-chips button{border:0;border-radius:999px;padding:7px 14px;background:rgba(255,255,255,.1);color:#fff;font:600 12.5px Inter, "Segoe UI",sans-serif;cursor:pointer}
#mau-chat .cr-chips button:hover{background:rgba(255,255,255,.15)}
#mau-chat .cr-input{position:absolute;left:12px;right:12px;bottom:10px;height:46px;display:flex;align-items:center;border-radius:23px;background:rgba(255,255,255,.09);box-shadow:inset 0 0 0 1px rgba(255,255,255,.07)}
#mau-chat .cr-input:focus-within{box-shadow:inset 0 0 0 1px rgba(255,255,255,.24)}
#mau-chat .cr-input input{flex:1;min-width:0;height:100%;border:0;background:transparent;color:#fff;font:14px Inter, "Segoe UI",sans-serif;padding:0 12px;outline:none;user-select:text;caret-color:#fff;caret-animation:manual}
#mau-chat .cr-in.cr-me{animation:crme .32s cubic-bezier(.2,1.3,.4,1) both}#mau-chat .cr-in.cr-ai{animation:crai .45s cubic-bezier(.2,.9,.3,1) both}
@keyframes crme{from{opacity:0;transform:translate(14px,6px) scale(.92)}to{opacity:1;transform:none}}@keyframes crai{from{opacity:0;transform:translateY(8px);filter:blur(3px)}to{opacity:1;transform:none;filter:none}}
#mau-chat .cr-done{display:inline-flex;align-items:center;gap:6px;margin-bottom:6px;padding:3px 10px 3px 8px;border-radius:999px;background:rgba(126,230,162,.14);color:#8ff0b0;font-size:11.5px;font-weight:700;animation:crpop .5s cubic-bezier(.3,1.6,.5,1) both}
@keyframes crpop{0%{opacity:0;transform:scale(.6)}100%{opacity:1;transform:none}}
#mau-chat .cr-diff{margin:8px 0 2px;border-radius:10px;overflow:hidden;box-shadow:inset 0 0 0 1px rgba(255,255,255,.08);background:rgba(0,0,0,.28)}
#mau-chat .cr-file{padding:5px 10px;font-size:11px;font-weight:600;color:#c9c9d6;background:rgba(255,255,255,.05)}
#mau-chat .cr-diff pre{margin:0;padding:4px 10px;font:11.5px/1.5 "Cascadia Code",Consolas,monospace;white-space:pre-wrap;user-select:text}
#mau-chat .cr-diff .cr-del{background:rgba(255,92,92,.13);color:#ffb1aa}#mau-chat .cr-diff .cr-add{background:rgba(126,230,162,.13);color:#a9f5c4}
#mau-chat .cr-ask{margin-top:9px;font-weight:600}
#mau-chat .cr-yn{display:flex;gap:6px;margin-top:2px}#mau-chat .cr-yn .cr-act{margin-top:6px}
#mau-chat .cr-no{margin-top:6px;border:0;border-radius:999px;padding:6px 13px;background:rgba(255,255,255,.09);color:#e8e8ef;font:600 11.5px Inter, "Segoe UI", sans-serif;cursor:pointer}
#mau-chat .cr-wait span{margin-left:6px;font-size:13px;color:rgba(255,255,255,.7)}
#mau-chat .cr-chips button.cr-hot{background:#fff;color:#141416}
#mau-chat .cr-input input::placeholder{color:#8a8a96}
#mau-chat .cr-input button{width:32px;height:32px;margin-right:7px;border:0;border-radius:50%;background:#fff;color:#111;font:700 14px Inter, "Segoe UI", sans-serif;cursor:pointer;flex:none}
#mau-chat .cr-input button:disabled{opacity:.4;cursor:default}
#mau-chat .cr-shot{position:absolute;inset:40px 14px 12px 14px;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;background:rgba(10,10,18,.94);border-radius:14px;cursor:zoom-out}
#mau-chat .cr-shot img{max-width:100%;max-height:calc(100% - 24px);border-radius:8px;box-shadow:0 0 0 1px rgba(255,255,255,.2)}
#mau-chat .cr-shot small{color:#a9a9b6;font-size:11px}
#mau-chat .cr-eyes{flex:none;display:flex;gap:6px;padding-left:18px}
#mau-chat .cr-eyes i{width:7px;height:10px;border-radius:50%;background:#e3ffd4;box-shadow:0 0 8px rgba(190,255,200,.7)}
#mau-chat.cr-busy .cr-eyes i{animation:crlook 1.2s ease-in-out infinite}
@keyframes crlook{0%,100%{transform:translateX(0)}30%{transform:translateX(-2px)}70%{transform:translateX(2px)}}
#mau-chat .cr-keys{display:inline-flex;gap:7px;vertical-align:middle;margin:3px 0}
#mau-chat kbd.cr-key{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-width:40px;height:36px;padding:0 13px;border-radius:11px;background:rgba(255,255,255,.13);box-shadow:inset 0 -2px 0 rgba(0,0,0,.35),inset 0 0 0 1px rgba(255,255,255,.08);font:600 14px Inter, "Segoe UI",sans-serif;color:#fff}
#mau-chat kbd.cr-key svg{width:13px;height:13px}
#mau-chat .cr-hello{display:flex;flex-direction:column;gap:6px;margin-top:6px}
#mau-chat .cr-hello b{font:600 26px/1.15 Inter, "Segoe UI",sans-serif;letter-spacing:-.5px;color:#fff}
#mau-chat .cr-hello span{font-size:14px;color:rgba(255,255,255,.55)}
/* ---- the island's own look (like iMessage and the Dynamic Island): your question in a grey bubble, the answer big and white ---- */
#mau-chat{font-family:Inter,"Segoe UI",sans-serif}
#mau-chat .cr-top{left:16px;right:16px;top:2px;height:30px}
#mau-chat .cr-ctx{background:#1c1c1e;padding:5px 12px;font-size:13px}
#mau-chat .cr-via{font-size:13px;color:#8e8e93}
#mau-chat .cr-pick{background:#1c1c1e}
#mau-chat .cr-pick button{font-size:13px;color:#8e8e93;padding:4px 12px}
#mau-chat .cr-pick button.on{background:#3a3a3c;color:#fff}
#mau-chat .cr-new{background:#2c2c2e;color:#fff;font-size:13px;padding:5px 12px}
#mau-chat .cr-new:hover{background:#3a3a3c}
#mau-chat .cr-msgs{left:16px;right:16px;top:40px;bottom:62px;gap:14px}
#mau-chat .cr-me{max-width:70%;padding:8px 14px;border-radius:18px;background:#2c2c2e;color:#fff;font-size:15px;line-height:20px;font-weight:400;text-align:left}
#mau-chat .cr-ai{font:17px/24px Inter,"Segoe UI",sans-serif;letter-spacing:-.3px;color:#fff}
#mau-chat .cr-ai code{background:#2c2c2e;border-radius:6px}
#mau-chat .cr-ai pre{background:#1c1c1e;border-radius:12px}
#mau-chat kbd.cr-key{height:32px;min-width:34px;padding:0 12px;border-radius:8px;background:#2c2c2e;box-shadow:inset 0 -2px 0 #000;font-size:15px}
#mau-chat .cr-hello b{font-size:26px;font-weight:650;letter-spacing:-.35px}
#mau-chat .cr-hello span{font-size:15px;color:#8e8e93}
#mau-chat .cr-chips{left:16px;right:16px;bottom:62px}
#mau-chat .cr-chips button{background:#1c1c1e;color:#fff;font:500 15px Inter,"Segoe UI",sans-serif;padding:8px 14px}
#mau-chat .cr-chips button:hover{background:#2c2c2e}
#mau-chat .cr-chips button:active,#mau-chat .cr-new:active{transform:scale(.97);transition:transform .1s ease-out}
#mau-chat .cr-chips button.cr-hot{background:#fff;color:#000}
#mau-chat .cr-input{left:16px;right:16px;bottom:8px;height:44px;border-radius:22px;background:#1c1c1e;box-shadow:none}
#mau-chat .cr-input:focus-within{box-shadow:none;background:#2c2c2e}
#mau-chat .cr-input input{font:15px Inter,"Segoe UI",sans-serif}
#mau-chat .cr-input input::placeholder{color:#8e8e93}
#mau-chat .cr-input button{width:32px;height:32px;margin-right:6px;background:#fff;color:#000}
#mau-chat .cr-eyes{padding-left:16px}
#mau-chat .cr-eyes i{width:6px;height:9px;box-shadow:none;background:#effff0}
#mau-chat .cr-act{background:#fff;color:#000;font:600 15px Inter,"Segoe UI",sans-serif;padding:10px 16px}
#mau-chat .cr-no{background:#2c2c2e;font:600 15px Inter,"Segoe UI",sans-serif;padding:10px 16px}
#mau-chat .cr-wait i{background:#8e8e93}
#mau-chat .cr-wait span{color:#8e8e93;font-size:15px}
/* v3, calm: grey buttons with a white symbol, the likely one white; rounded rectangles instead of pills */
#mau-chat .cr-chips{gap:8px}
#mau-chat .cr-chips button{display:inline-flex;align-items:center;gap:7px;height:36px;padding:0 14px 0 11px;border-radius:10px;background:#1c1c1e;color:#fff;font:600 14px Inter,"Segoe UI",sans-serif}
#mau-chat .cr-chips button:hover{background:#2c2c2e}
#mau-chat .cr-chips button svg{flex:none;color:#fff;opacity:.8}
#mau-chat .cr-chips button.cr-hot{background:#fff;color:#000}
#mau-chat .cr-chips button.cr-hot svg{color:#000}
#mau-chat .cr-hello b{font-size:28px;font-weight:700;letter-spacing:-.5px}
#mau-chat .cr-input{border-radius:12px}
#mau-chat .cr-input button{border-radius:8px;background:#fff;color:#000}
#mau-chat .cr-input button:hover{background:#e5e5ea}
#mau-chat .cr-me{border-radius:16px}
/* compact (notch-app size) */
#mau-chat .cr-hello b{font-size:19px;letter-spacing:-.2px}
#mau-chat .cr-hello span{font-size:12px}
#mau-chat .cr-chips{bottom:50px;gap:6px}
#mau-chat .cr-chips button{height:28px;padding:0 10px 0 8px;font-size:12px;border-radius:8px;gap:5px}
#mau-chat .cr-chips button svg{width:13px;height:13px}
#mau-chat .cr-input{height:36px;bottom:6px;border-radius:10px}
#mau-chat .cr-input input{font-size:13px}
#mau-chat .cr-input button{width:26px;height:26px;margin-right:5px;border-radius:7px}
#mau-chat .cr-msgs{top:30px;bottom:50px;gap:10px}
#mau-chat .cr-me{font-size:13px;line-height:18px;padding:6px 12px;border-radius:14px}
#mau-chat .cr-ai{font-size:14px;line-height:20px;letter-spacing:-.1px}
#mau-chat kbd.cr-key{height:24px;min-width:26px;padding:0 8px;border-radius:6px;font-size:12px}
#mau-chat .cr-via{font-size:11px}
#mau-chat .cr-new{font-size:11px;padding:3px 10px}
#mau-chat .cr-wait span{font-size:13px}
#mau-chat .cr-act,#mau-chat .cr-no,#mau-chat .cr-new{border-radius:10px}
/* v9 start: Mochi's eyes in the middle (on the canvas), a greeting under them, the choices in one row */
#mau-chat{pointer-events:none}
#mau-chat > *{pointer-events:auto}
#mau-chat .cr-top{pointer-events:none}
#mau-chat .cr-top > *{pointer-events:auto}
#mau-chat .cr-msgs:empty{display:none}
#mau-chat .cr-start{position:absolute;left:16px;right:16px;top:76px;display:flex;flex-direction:column;align-items:center;text-align:center;pointer-events:none;animation:cr-up .35s cubic-bezier(.2,.8,.2,1) both}
@keyframes cr-up{from{opacity:0;transform:translateY(6px)}}
#mau-chat .cr-start > b{font-size:17px;line-height:22px;font-weight:600;letter-spacing:-.25px;color:#fff;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#mau-chat .cr-start > span{margin-top:2px;font-size:12px;line-height:16px;color:#8e8e93}
#mau-chat .cr-list{display:flex;justify-content:center;gap:8px;margin-top:16px;max-width:100%;pointer-events:auto}
#mau-chat .cr-row{flex:none;display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 12px 0 10px;border:0;border-radius:10px;background:#1c1c1e;color:#fff;font:500 12.5px Inter,"Segoe UI",sans-serif;white-space:nowrap;cursor:pointer;transition:background .15s}
#mau-chat .cr-row:hover{background:#2c2c2e}
#mau-chat .cr-row:active{transform:scale(.97);transition:transform .1s ease-out}
#mau-chat .cr-row svg{flex:none;color:var(--k)}
#mau-chat .cr-row.cr-hot{background:#fff;color:#000;font-weight:600}
#mau-chat .cr-row.cr-hot svg{color:#000}
#mau-chat .cr-input{left:16px;right:16px;bottom:6px;height:36px;border-radius:18px;background:#1c1c1e}
#mau-chat .cr-input:focus-within{background:#2c2c2e}
#mau-chat .cr-input input{padding:0 14px;font-size:13px}
#mau-chat .cr-input button{width:28px;height:28px;margin-right:4px;border-radius:50%;background:#fff;color:#000;font-weight:700}
#mau-chat .cr-input button:hover{background:#e5e5ea}
#mau-chat .cr-via{font-size:11px;color:#8e8e93}
#mau-chat .cr-new{height:24px;padding:0 10px;border-radius:8px;background:#1c1c1e;color:#fff;font-size:11px}
#mau-chat .cr-new:hover{background:#2c2c2e}
#mau-chat .cr-me{background:#2c2c2e;color:#fff}
#mau-chat .cr-input .cr-mic{width:28px;height:28px;margin-right:2px;padding:0;border-radius:50%;background:transparent;color:#fff;display:grid;place-items:center;opacity:.85}
#mau-chat .cr-input .cr-mic:hover{background:#3a3a3c;opacity:1}
#mau-chat .cr-input .cr-mic svg{width:15px;height:15px}
#mau-chat .cr-input .cr-mic.on{background:#ff453a;opacity:1;animation:crmic 1.3s ease-in-out infinite}
@keyframes crmic{0%,100%{box-shadow:0 0 0 0 rgba(255,69,58,.55)}50%{box-shadow:0 0 0 7px rgba(255,69,58,0)}}
#mau-chat .cr-input.cr-listen{background:#2c2c2e;box-shadow:inset 0 0 0 1px rgba(255,69,58,.45)}
@media (prefers-reduced-motion: reduce){#mau-chat .cr-input .cr-mic.on{animation:none}}
/* beta 128: the chats as tabs, the eye chip, ↓ to the newest, copy buttons, links, the locked state (launch mode) */
#mau-chat .cr-tabs{flex:1 1 auto;min-width:0;display:flex;align-items:center;gap:4px;overflow:hidden}
#mau-chat .cr-tabw{flex:0 1 auto;min-width:0;display:inline-flex;align-items:center;height:24px;border-radius:8px;background:#1c1c1e}
#mau-chat .cr-tabw.on{background:#3a3a3c}
#mau-chat .cr-tab{min-width:0;max-width:118px;height:24px;padding:0 9px;border:0;border-radius:8px;background:transparent;color:#8e8e93;font:600 11px Inter,"Segoe UI",sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}
#mau-chat .cr-tabw.on .cr-tab{color:#fff}
#mau-chat .cr-tabw:hover .cr-tab{color:#fff}
#mau-chat .cr-tabx{flex:none;width:18px;height:18px;margin-right:3px;padding:0;border:0;border-radius:5px;background:transparent;color:#8e8e93;font:600 13px/1 Inter,"Segoe UI",sans-serif;cursor:pointer}
#mau-chat .cr-tabx:hover{background:#48484a;color:#fff}
#mau-chat .cr-tabplus{flex:none;width:24px;padding:0;background:#1c1c1e;color:#fff;font-size:14px}
#mau-chat .cr-tabplus:hover{background:#2c2c2e}
#mau-chat .cr-see{flex:none;display:inline-flex;align-items:center;gap:5px;max-width:132px;height:24px;margin-left:6px;padding:0 8px;border:0;border-radius:12px;background:#2c2c2e;color:#8e8e93;font:600 11px Inter,"Segoe UI",sans-serif;white-space:nowrap;cursor:pointer}
#mau-chat .cr-see.on{color:#e8e8ef}
#mau-chat .cr-see span{overflow:hidden;text-overflow:ellipsis}
#mau-chat .cr-see svg{flex:none;width:13px;height:13px}
#mau-chat .cr-see img{width:24px;height:15px;object-fit:cover;border-radius:4px;cursor:zoom-in;flex:none}
#mau-chat .cr-see .cr-dot{flex:none;width:6px;height:6px;border-radius:50%;background:#5ee07a}
#mau-chat .cr-see button{border:0;background:transparent;color:#8e8e93;padding:0 0 0 2px;font-size:11px;cursor:pointer}
#mau-chat .cr-down{position:absolute;right:20px;bottom:50px;z-index:3;width:28px;height:28px;border:0;border-radius:50%;background:#3a3a3c;color:#fff;font:700 14px Inter,"Segoe UI",sans-serif;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.45);opacity:0;pointer-events:none;transform:translateY(4px);transition:opacity .15s,transform .15s}
#mau-chat .cr-down.show{opacity:1;pointer-events:auto;transform:none}
#mau-chat .cr-down:hover{background:#48484a}
#mau-chat.cr-fresh .cr-down{display:none}
#mau-chat .cr-ai .cr-h{font-weight:700;margin-top:4px}
#mau-chat .cr-ai i{font-style:italic}
#mau-chat .cr-link{color:#64d2ff;text-decoration:underline;text-underline-offset:2px;cursor:pointer;word-break:break-all}
#mau-chat .cr-code{position:relative}
#mau-chat .cr-code .cr-copy{position:absolute;top:5px;right:5px}
#mau-chat .cr-copy{border:0;border-radius:6px;padding:2px 8px;background:#2c2c2e;color:#c9c9d2;font:600 10.5px Inter,"Segoe UI",sans-serif;cursor:pointer}
#mau-chat .cr-copy:hover{background:#3a3a3c;color:#fff}
#mau-chat .cr-acopy{display:inline-flex;align-items:center;gap:4px;margin-top:6px;background:transparent;color:#8e8e93;padding:2px 6px 2px 2px}
#mau-chat .cr-acopy svg{width:12px;height:12px}
#mau-chat .cr-full{position:absolute;inset:34px 14px 52px 14px;z-index:4;display:flex;flex-direction:column;gap:6px;padding:12px;border-radius:14px;background:rgba(18,18,20,.97);box-shadow:inset 0 0 0 1px rgba(255,255,255,.08);overflow:auto}
#mau-chat .cr-full b{font-size:13px;font-weight:600;color:#fff}
#mau-chat .cr-full .cr-row{justify-content:space-between;width:100%;height:30px;padding:0 10px}
#mau-chat .cr-full .cr-row small{color:#8e8e93;font-size:11px}
#mau-chat .cr-full .cr-yn{margin-top:4px}
#mau-chat .cr-lock{position:absolute;left:16px;right:16px;top:70px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px}
#mau-chat .cr-lock b{font-size:17px;line-height:22px;font-weight:600;color:#fff}
#mau-chat .cr-lock span{max-width:380px;font-size:12px;line-height:16px;color:#8e8e93}
#mau-chat .cr-lock .cr-act{margin-top:10px;font-size:13px;padding:8px 16px}`;
  document.head.appendChild(style);

  const esc = s => String(s ?? '').replace(/[&<>"]/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[x]));
  // the answer as safe HTML (chat-core.js, beta 128: also links that only go to http(s), headings, *italic*, a copy button
  // on code); everything from the AI is escaped first, so no HTML of its own can ever get in
  const core = window.__mauChatCore;
  const md = text => core ? core.md(text, { copy: L().copy }) : esc(text);

  // context: what Mochi looked at ({ app, title, word, picture }) or null; messages: { who: 'me' | 'ai', ... }
  let waitingFix = false, waitingType = '';
  let context = null, messages = [], waiting = false, visible = false, holdUntil = 0, zoom = false, readFrom = false, toEnd = false;
  // Mochi's chats (beta 128, mochi-chats.cjs in main): up to four, kept on this PC. chatId: the open one; chatList: the tabs;
  // fullPick: the "which one may go?"
  // choice at four. Scrolling: pinned = you are at the newest; opening = the chat or a tab just opened (→ the newest).
  let chatId = '', chatList = [], chatsReady = false, fullPick = false, lastSaved = '', saveTimer = null;
  let pinned = true, scrollPos = 0, opening = false;
  // launch mode (secret until launch day; mochi-plus-main.cjs): without a plan the assistant is part of Plus (a calm locked state,
  // nothing goes to any AI); off for everyone but the test PC, and then nothing here changes
  let launch = false;
  const lockedNow = () => launch && !plusState?.on;
  const COPY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>';
  // Which AI answers: the ones connected in Mau → Verbindingen (Claude Code → Claude, Codex → Codex).
  // { agents: [{ id, name }], current } — null until asked. Two connected: a little switch in the top bar.
  let aiState = null;
  // talking: listening (Windows' voice typing is writing in the field), what it wrote so far and when, whether the question
  // that is on its way was spoken (then the answer is read out loud), and Mochi's voice while it plays
  let listening = false, listenAt = 0, heard = '', heardAt = 0, spoken = false, voice = null, talkLevel = 0, toldTyping = false, toldVoice = false, sayCtx = null;
  // beta 129 (the user, after typing "test" and getting "I can't talk out loud yet…"): voiceTurn = the question on its way was
  // SPOKEN (microphone, Ctrl+Alt+Space, voice typing); only then does Mochi talk back (or the setting says Always), and the
  // "no voice on your PC" tip shows at most once, ever, after a spoken question
  let voiceTurn = false;
  try { toldVoice = localStorage.getItem('mau:toldVoice') === '1'; } catch {}
  const mayTalk = byVoice => { const pref = window.__mauPrefs?.().mochiVoice || 'voice'; return pref === 'always' || (pref === 'voice' && byVoice === true); };
  // the answer while Mochi Plus writes it (buddy-main.cjs → mochi:delta, beta 129): liveRid = the question it belongs to
  let askSeq = 0, liveRid = '', liveMsg = null, deltaTimer = null;
  // Settings → Mochi sees which app you have open (beta 129: no eye in the chat anymore, it is simply on unless you turn it off)
  const seesPref = () => window.__mauPrefs?.().aiSees !== false;
  const MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>';
  const AI_DOT = { claudecode: '#d97757', codex: '#3b82f6' };
  const refreshAi = () => api.buddyAi?.().then(n => { if (n?.current) window.__mauAiNow = n.current; if (JSON.stringify(n) !== JSON.stringify(aiState)) { aiState = n; render(); } }).catch(() => {});
  // Mochi Plus (mochi-plus-main.cjs): { on, plan, left } — on: Mochi answers with his own AI, left: his energy this month in %
  let plusState = null;
  const refreshPlus = () => api.mochiPlus?.().then(p => { const n = p?.on ? { on: true, plan: p.plan, left: p.left } : null; const l = p?.launch === true;
    const moved = l !== launch; if (moved) { launch = l; window.__mauLaunchSet?.(l); } // (launch mode: his default name becomes "AI", mau-fun.js)
    if (JSON.stringify(n) !== JSON.stringify(plusState) || moved) { plusState = n; render(); } }).catch(() => {});
  // Dutch or English, like the rest of the island (Instellingen → Taal)
  const WORDS = {
    nl: { chips: [['explain', 'Leg uit'], ['spelling', 'Klopt mijn spelling?'], ['translate', 'Vertaal'], ['summary', 'Vat samen']],
      seen: 'Dit heeft Mochi gezien', part: 'Dit stukje scherm', forget: 'Niet meer naar kijken', which: 'Welke AI antwoordt', gives: 'Deze AI geeft de antwoorden',
      connect: 'Verbind Claude Code of Codex', fresh: 'Nieuw gesprek', sent: 'Dit heeft Mochi gezien en naar de AI gestuurd · klik om te sluiten',
      login: 'Log in met ChatGPT', openCx: 'Open Verbindingen', clean: 'Ik zie geen fouten. Netjes! 🎉', toWord: '✓ Zet in Word (als wijzigingen)',
      more: 'Ga verder…', about: 'Vraag iets over wat hier staat…', any: 'Vraag Mochi iets…', hello: 'Wat kan ik voor je doen?', helloSub: 'Vraag iets, of kies hieronder.', sees: a => `Ik zie ${a}. Wat wil je weten?`, label: 'Je vraag aan Mochi', send: 'Versturen',
      wrong: 'Er ging iets mis.', browser: 'Kijk in je browser…', loggedIn: 'Gelukt! Stel je vraag nog een keer. 🎉', noLogin: 'Inloggen lukte niet.', fixChip: 'Los het op', fixMore: 'Los het voor me op', fixed: p => `Opgelost in ${p}`, fixing: p => `Mochi zoekt de fix in ${p}…`, thinking: 'Even kijken…',
      mayI: f => `Mag ik ${f} aanpassen?`, yes: '✓ Ja, pas het aan', no: 'Nee', saidYes: 'Ja, doe maar', saidNo: 'Nee, laat maar', noChange: 'Oké, ik verander niks.', typing: f => `Mochi typt in ${f}…`, line: n => `regel ${n}`,
      listening: 'Ik luister… praat maar', talk: 'Praat met Mochi', stopTalk: 'Stop met luisteren', hush: 'Stil',
      noTyping: 'Ik hoorde niks. Zie je geen microfoon-balkje van Windows? Zet **spraak-typen** aan in Windows-instellingen → Tijd en taal → Spraak, of druk zelf op `Win + H` in dit veld.',
      noVoice: 'Ik kan nog niet hardop praten: er staat geen Nederlandse stem op je pc. Voeg er een toe in Windows-instellingen → Tijd en taal → Spraak → Stemmen toevoegen.',
      noVoiceIn: n => `Dit kan ik niet hardop zeggen: er staat geen ${n} stem op je pc. Voeg er een toe in Windows-instellingen → Tijd en taal → Spraak → Stemmen toevoegen.`,
      voiceNames: { nl: 'Nederlandse', en: 'Engelse', es: 'Spaanse', pt: 'Portugese', de: 'Duitse', fr: 'Franse', hi: 'Hindi' },
      inWord: 'Bezig in Word…', applied: (a, t) => `${a} van de ${t} verbeteringen staan in Word, als wijzigingen. Klik in Word op Accepteren of Weigeren.`, failed: 'Dat lukte niet.',
      cmd: { pause: '⏸ Muziek op pauze', play: '▶ Muziek speelt weer', next: '⏭ Volgend nummer', previous: '⏮ Vorig nummer', louder: n => `🔊 Harder: ${n}%`, softer: n => `🔉 Zachter: ${n}%`,
        mute: '🔇 Geluid uit', unmute: '🔊 Geluid weer aan', open: n => `↗ Ik open ${n} voor je`, unknown: n => `${n} ken ik nog niet. Zet het bij Instellingen → Apps → Je eigen apps, dan open ik het voortaan.`,
        timer: m => `⏱ Timer van ${m} min loopt`, timerStop: '⏹ Timer gestopt', page: '👀 Hier is het' },
      doAsk: 'Mag ik dit doen? Klik, of zeg "ja".', doYes: '✓ Ja, doe maar',
      whatWrite: 'Wat moet ik schrijven? Ik typ het zelf in je document.', agentStop: '■ Stop',
      plusVia: (plan, left) => `⚡ Mochi ${plan === 'pro' ? 'Pro' : 'Plus'}${left == null ? '' : ` · ${left}%`}`, plusTitle: 'Mochi\'s eigen AI · zijn energie voor deze maand',
      writeWhat: 'Wat moet ik met deze tekst doen? Kies, of typ het zelf.', writeChips: [['neat', '✨ Netter maken'], ['short', '✂️ Korter'], ['en', '🇬🇧 Naar Engels'], ['nl', '🇳🇱 Naar Nederlands']],
      writeBusy: 'Mochi herschrijft je tekst…', writeDone: '✓ Staat er weer in, op dezelfde plek.', writeEmpty: 'Ik zag geen geselecteerde tekst. Selecteer eerst tekst in een app en druk dan op de sneltoets.',
      writeGone: 'Ik heb te lang gewacht, je klembord staat er weer zoals het was.', writeCancel: 'Laat maar',
      hearing: 'Even luisteren…', learning: p => `Mochi leert luisteren… ${p}% (eenmalig, ±170 MB)`, noHear: 'Ik verstond je niet. Probeer het nog eens, iets dichter bij de microfoon.', hearFail: 'Luisteren lukte niet:',
      learnPill: 'Mochi leert luisteren… eenmalig', missPill: 'Niet verstaan, probeer het nog eens', failPill: 'Luisteren lukte niet',
      closeChat: 'Sluit dit gesprek', fullTitle: 'Je hebt al 4 gesprekken. Welke mag dicht?', fullOldest: 'Sluit de oudste', fullCancel: 'Laat maar',
      copy: 'Kopieer', copied: 'Gekopieerd', toNewest: 'Naar het nieuwste bericht', msgs: n => `${n} berichten`,
      lockTitle: 'Mochi zit in Plus', lockSub: 'Chatten, praten en "doe het" horen bij Plus. Het eiland, je muziek, focus en de rest blijven gratis.', lockBtn: 'Bekijk Plus' },
    en: { chips: [['explain', 'Explain'], ['spelling', 'Check my spelling'], ['translate', 'Translate'], ['summary', 'Summarize']],
      seen: 'This is what Mochi saw', part: 'This part of the screen', forget: 'Stop looking at this', which: 'Which AI answers', gives: 'This AI gives the answers',
      connect: 'Connect Claude Code or Codex', fresh: 'New chat', sent: 'Mochi saw this and sent it to the AI · click to close',
      login: 'Sign in with ChatGPT', openCx: 'Open Connections', clean: 'No mistakes. Nice! 🎉', toWord: '✓ Put in Word (as changes)',
      more: 'Continue…', about: 'Ask about what is here…', any: 'Ask Mochi something…', hello: 'What can I do for you?', helloSub: 'Ask anything, or pick one below.', sees: a => `I see ${a}. What do you want to know?`, label: 'Your question for Mochi', send: 'Send',
      wrong: 'Something went wrong.', browser: 'Check your browser…', loggedIn: 'Done! Ask your question again. 🎉', noLogin: 'Signing in did not work.', fixChip: 'Fix it', fixMore: 'Fix it for me', fixed: p => `Fixed in ${p}`, fixing: p => `Mochi is finding the fix in ${p}…`, thinking: 'Taking a look…',
      mayI: f => `May I change ${f}?`, yes: '✓ Yes, fix it', no: 'No', saidYes: 'Yes, go ahead', saidNo: 'No, leave it', noChange: 'Okay, I won\'t change anything.', typing: f => `Mochi is typing in ${f}…`, line: n => `line ${n}`,
      listening: 'Listening… go ahead', talk: 'Talk to Mochi', stopTalk: 'Stop listening', hush: 'Quiet',
      noTyping: "I didn't hear anything. Don't see Windows' microphone bar? Turn on **voice typing** in Windows Settings → Time & language → Speech, or press `Win + H` in this field yourself.",
      noVoice: "I can't talk out loud yet: there is no English voice on your PC. Add one in Windows Settings → Time & language → Speech → Add voices.",
      noVoiceIn: n => `I can't say this out loud: there is no voice for ${n} on your PC. Add one in Windows Settings → Time & language → Speech → Add voices.`,
      voiceNames: { nl: 'Dutch', en: 'English', es: 'Spanish', pt: 'Portuguese', de: 'German', fr: 'French', hi: 'Hindi' },
      inWord: 'Working in Word…', applied: (a, t) => `${a} of the ${t} fixes are in Word, as changes. Click Accept or Reject in Word.`, failed: 'That did not work.',
      cmd: { pause: '⏸ Music paused', play: '▶ Music is playing again', next: '⏭ Next song', previous: '⏮ Previous song', louder: n => `🔊 Louder: ${n}%`, softer: n => `🔉 Softer: ${n}%`,
        mute: '🔇 Sound off', unmute: '🔊 Sound back on', open: n => `↗ Opening ${n} for you`, unknown: n => `I don't know ${n} yet. Add it in Settings → Apps → Your own apps and I'll open it from now on.`,
        timer: m => `⏱ ${m} min timer started`, timerStop: '⏹ Timer stopped', page: '👀 Here it is' },
      doAsk: 'May I do this? Click, or say "yes".', doYes: '✓ Yes, go ahead',
      whatWrite: 'What should I write? I will type it into your document myself.', agentStop: '■ Stop',
      plusVia: (plan, left) => `⚡ Mochi ${plan === 'pro' ? 'Pro' : 'Plus'}${left == null ? '' : ` · ${left}%`}`, plusTitle: 'Mochi\'s own AI · his energy for this month',
      writeWhat: 'What should I do with this text? Pick one, or type it yourself.', writeChips: [['neat', '✨ Make it neater'], ['short', '✂️ Shorter'], ['en', '🇬🇧 To English'], ['nl', '🇳🇱 To Dutch']],
      writeBusy: 'Mochi is rewriting your text…', writeDone: '✓ It is back in, in the same place.', writeEmpty: "I didn't see any selected text. Select text in an app first, then press the shortcut.",
      writeGone: 'I waited too long, your clipboard is back as it was.', writeCancel: 'Never mind',
      hearing: 'Listening back…', learning: p => `Mochi is learning to listen… ${p}% (one time, about 170 MB)`, noHear: "I didn't catch that. Try again, a little closer to the mic.", hearFail: 'Listening did not work:',
      learnPill: 'Mochi is learning to listen… one time', missPill: "Didn't catch that, try again", failPill: 'Listening did not work',
      closeChat: 'Close this chat', fullTitle: 'You already have 4 chats. Which one can go?', fullOldest: 'Close the oldest', fullCancel: 'Never mind',
      copy: 'Copy', copied: 'Copied', toNewest: 'To the newest message', msgs: n => `${n} messages`,
      lockTitle: 'Mochi is part of Plus', lockSub: 'Chatting, talking and "do it" are part of Plus. The island, your music, focus and the rest stay free.', lockBtn: 'See Plus' }
  };
  const L = () => WORDS[window.__mauPrefs?.().lang === 'en' ? 'en' : 'nl'];
  // The language Mochi answers in: the one you just SPOKE (speech-main.cjs says which), else the island's. (11 Nov: the user
  // spoke Dutch to an island set to English and got English back.) Typing goes back to the island's; the AI itself also
  // answers in the language you clearly write in (buddy-main.cjs).
  let saidIn = '';
  const islandLang = () => window.__mauPack?.code() || (window.__mauPrefs?.().lang === 'en' ? 'en' : 'nl');
  const replyLang = () => saidIn || islandLang();
  const R = () => WORDS[saidIn === 'nl' || saidIn === 'en' ? saidIn : ''] || L(); // his own short words in that language too

  function render() {
    const keep = root.querySelector('input')?.value || '', focused = document.activeElement === root.querySelector('input');
    if (lockedNow()) return renderLocked();
    const photo = context?.picture ? `<img src="${esc(context.picture)}" data-do="zoom" alt="" title="${L().seen}">` : '';
    // what Mochi looks at, in the field: what you dropped him on (✕ = stop). The window in front of you goes along by itself
    // (beta 129: "that eye should simply be automatic"; Settings → Mochi sees which app you have open turns it off)
    const pill = context ? `<span class="cr-see on" title="${esc(L().seen)}"><i class="cr-dot"></i>${photo}<span>${esc(context.app || L().part)}</span><button type="button" data-do="forget" title="${L().forget}" aria-label="${L().forget}">✕</button></span>` : '';
    const showTabs = chatsReady && (chatList.length > 1 || messages.length > 0);
    const tabs = showTabs ? `<div class="cr-tabs" role="tablist">${chatList.map(c => { const on = c.id === chatId, name = (on ? core?.titleOf(messages) : c.title) || L().fresh;
      return `<span class="cr-tabw${on ? ' on' : ''}"><button type="button" role="tab" aria-selected="${on}" class="cr-tab" data-chat="${esc(c.id)}" title="${esc(name)}">${esc(name)}</button>${chatList.length > 1 || (on && messages.length) ? `<button type="button" class="cr-tabx" data-close="${esc(c.id)}" title="${esc(L().closeChat)}" aria-label="${esc(L().closeChat)}">×</button>` : ''}</span>`; }).join('')}<button type="button" class="cr-tab cr-tabplus" data-do="newchat" title="${esc(L().fresh)}" aria-label="${esc(L().fresh)}">+</button></div>` : '';
    const full = fullPick ? `<div class="cr-full"><b>${esc(L().fullTitle)}</b>${chatList.map(c => `<button type="button" class="cr-row" data-replace="${esc(c.id)}"><span>${esc((c.id === chatId ? core?.titleOf(messages) : c.title) || L().fresh)}</span><small>${esc(L().msgs(c.id === chatId ? messages.length : c.count || 0))}</small></button>`).join('')}<div class="cr-yn"><button type="button" class="cr-act" data-do="replace-oldest">${esc(L().fullOldest)}</button><button type="button" class="cr-no" data-do="full-cancel">${esc(L().fullCancel)}</button></div></div>` : '';
    const agents = aiState?.agents || [];
    const via = plusState?.on ? `<span class="cr-via cr-plus" title="${esc(L().plusTitle)}">${esc(L().plusVia(plusState.plan, plusState.left))}</span>` // Mochi Plus: his own AI and its energy
      : !aiState ? '' : agents.length > 1
      ? `<div class="cr-pick" title="${L().which}">${agents.map(a => `<button type="button" data-ai="${a.id}" class="${a.id === aiState.current ? 'on' : ''}" style="--c:${AI_DOT[a.id]}"><i></i>${esc(a.name)}</button>`).join('')}</div>`
      : agents.length ? (messages.length || waiting ? `<span class="cr-via" title="${L().gives}">via ${esc(agents[0].name)}</span>` : '')
      : `<button type="button" class="cr-via off" data-do="setup">${L().connect}</button>`;
    const quiet = voice ? `<button type="button" class="cr-new" data-do="hush">■ ${L().hush}</button>` : '';
    const ctx = `<div class="cr-top">${tabs}${showTabs ? '' : '<span style="flex:1"></span>'}${via}${quiet}</div>`;
    const shot = zoom && context?.picture ? `<div class="cr-shot" data-do="zoom"><img src="${esc(context.picture)}" alt=""><small>${L().sent}</small></div>` : '';
    const lastAnswer = [...messages].reverse().find(m => m.who === 'ai' && !m.error);
    const msgs = messages.map((m, i) => {
      const fresh = m.fresh ? ' cr-in' : ''; m.fresh = false;
      if (m.who === 'me') return `<div class="cr-me${fresh}">${esc(m.text)}</div>`;
      if (m.error) {
        const fix = m.fix === 'login' ? `<button type="button" class="cr-fix" data-do="login">${L().login}</button>`
          : m.fix === 'connect' ? `<button type="button" class="cr-fix" data-do="setup">${L().openCx}</button>` : '';
        return `<div class="cr-ai cr-err">${esc(m.error)}${fix ? '<br>' + fix : ''}</div>`;
      }
      let html = md(m.text || '');
      if (m.steps?.length) { // "Mochi, do it": the plan, with a tick behind every step that is done
        const mark = st => st.state === 'ok' ? '✓' : st.state === 'fail' ? '✗' : st.state === 'busy' ? '…' : '·';
        html += `<ul class="cr-steps">${m.steps.map(st => `<li class="${st.state}"><b>${mark(st)}</b>${esc(st.text)}${st.command ? `<pre>${esc(st.command)}</pre>` : ''}${st.out ? `<pre>${esc(st.out)}</pre>` : ''}</li>`).join('')}</ul>`;
        if (m.ask && !m.decided) html += `<div class="cr-ask">${esc(L().doAsk)}</div><div class="cr-yn"><button type="button" class="cr-act" data-do="do-yes">${L().doYes}</button><button type="button" class="cr-no" data-do="do-no">${L().no}</button></div>`;
      }
      if (m.agent && m.live) html += `<div class="cr-yn"><button type="button" class="cr-no" data-do="agent-stop">${L().agentStop}</button></div>`; // Mochi Plus: stop him
      if (m.write) { // Mochi Plus, "write anywhere": the text you selected, and what he can do with it
        html += `<div class="cr-write">${esc(m.write.preview)}${m.write.chars > m.write.preview.length ? '…' : ''}</div>`;
        if (m.write.state === 'pick') html += `<div class="cr-wchips">${L().writeChips.map(([k, label]) => `<button type="button" class="cr-row" data-write="${k}">${esc(label)}</button>`).join('')}<button type="button" class="cr-no" data-write="cancel">${esc(L().writeCancel)}</button></div>`;
      }
      if (m.fixes) {
        html += m.fixes.length ? `<ul class="cr-fixes">${m.fixes.map(f => `<li>p. ${esc(f.page ?? '?')} · <del>${esc(f.find)}</del> → <ins>${esc(f.replace)}</ins>${f.why ? `<small>${esc(f.why)}</small>` : ''}</li>`).join('')}</ul>` : `<div>${L().clean}</div>`;
        if (m.fixes.length && !m.applied) html += `<button type="button" class="cr-act" data-do="apply">${L().toWord}</button>`;
        if (m.applied) html += `<div style="margin-top:6px;color:#9be37a">${esc(m.applied)}</div>`;
      }
      const diff = list => `<div class="cr-diff">${list.map(c => `<div class="cr-file">${esc(c.file)} · ${esc(L().line(c.line))}</div><pre class="cr-del">- ${esc(c.find)}</pre><pre class="cr-add">+ ${esc(c.replace)}</pre>`).join('')}</div>`;
      if (m.plan) {
        html += diff(m.plan.changes);
        if (!m.decided) html += `<div class="cr-ask">${esc(L().mayI([...new Set(m.plan.changes.map(c => c.file.split('/').pop()))].join(', ')))}</div><div class="cr-yn"><button type="button" class="cr-act" data-do="fix-yes">${L().yes}</button><button type="button" class="cr-no" data-do="fix-no">${L().no}</button></div>`;
      }
      if (m.fixed) html = `<div class="cr-done">✓ ${esc(L().fixed(m.project || ''))}</div>` + html + (m.changes?.length ? diff(m.changes) : '');
      if (m === lastAnswer && context?.project && !m.fixed && !m.fixes && !m.plan && !waiting) html += `<button type="button" class="cr-act" data-kind="fix">${L().fixMore}</button>`;
      if (m.text && !m.write && !m.live && String(m.text).length > 40) html += `<div><button type="button" class="cr-copy cr-acopy" data-copy="${i}" title="${esc(L().copy)}">${COPY}<span>${esc(L().copy)}</span></button></div>`; // (copy the whole answer)
      return `<div class="cr-ai${fresh}">${html}</div>`;
    }).join('') + (hearText ? `<div class="cr-wait"><i></i><i></i><i></i><span>${esc(hearText)}</span></div>` : '') + (waiting && !liveMsg ? `<div class="cr-wait"><i></i><i></i><i></i><span>${esc(waitingType ? L().typing(waitingType) : waitingFix ? L().fixing(context?.project || '') : L().thinking)}</span></div>` : '');
    const chipList = context?.project ? [L().chips[0], ['fix', L().fixChip], ...L().chips.slice(1, 3)] : L().chips;
    const CHIP = { explain: ['#0091ff', '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.8V16h5v-.3c0-.7.4-1.4 1-1.8A6 6 0 0 0 12 3z"/>'],
      spelling: ['#30d158', '<path d="m4 12.5 4 4L18 6"/><path d="M14 18h6"/>'], translate: ['#00d2e0', '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'],
      summary: ['#bf5af2', '<path d="M5 6h14M5 12h14M5 18h8"/>'], fix: ['#ff9230', '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17v3h3l5.3-5.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>'] };
    // the start: Mochi's own eyes big in the middle (drawn on the island by __mauDrawChat, so you can grab him and drag him
    // onto something on your screen), the field, and the things he can do in one row
    const rows = chipList.map(([k, label]) => { const [colour, icon] = CHIP[k] || ['#8e8e93', ''];
      return `<button type="button" data-kind="${k}" class="cr-row${k === 'fix' ? ' cr-hot' : ''}" style="--k:${colour}"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">${icon}</svg>${label}</button>`; }).join('');
    const chips = !messages.length && !waiting ? `<div class="cr-start"><div class="cr-list">${rows}</div></div>` : '';
    const placeholder = firstThought() ? esc(messages[0].text || '') : listening ? L().listening : messages.length ? L().more : context?.app ? esc(L().sees(context.app)) : context ? L().about : L().any;
    root.innerHTML = `${ctx}${shot}${full}<div class="cr-msgs">${msgs}</div>${chips}<button type="button" class="cr-down" data-do="down" title="${esc(L().toNewest)}" aria-label="${esc(L().toNewest)}">↓</button>
      <div class="cr-input${listening ? ' cr-listen' : ''}">${pill}<input type="text" maxlength="2000" placeholder="${placeholder}" aria-label="${L().label}"><button type="button" class="cr-mic${listening ? ' on' : ''}" data-do="talk" title="${listening ? L().stopTalk : L().talk}" aria-label="${listening ? L().stopTalk : L().talk}" aria-pressed="${listening}">${MIC}</button><button type="button" data-do="send" ${waiting ? 'disabled' : ''} aria-label="${L().send}">↑</button></div>`;
    root.classList.toggle('cr-busy', waiting); root.classList.toggle('cr-fresh', firstThought() || (!messages.length && !waiting));
    const input = root.querySelector('input'); input.value = keep; if (focused) input.focus();
    // Where the chat lands (chat-core.js nextScroll, beta 128; the user: "when you open the chat you must see the bottom"): opening
    // it or a tab → the newest; your question → it at the top with the answer under it; something to answer (yes/no) → the bottom;
    // were you at the newest, you stay there; reading higher up, nothing jumps and ↓ brings you down
    const list = root.querySelector('.cr-msgs'), mine = [...list.querySelectorAll('.cr-me')].pop();
    const decide = messages.some(x => ((x.ask || x.plan) && !x.decided) || x.write?.state === 'pick');
    const next = core ? core.nextScroll({ open: opening, readFrom: readFrom && Boolean(mine), end: (toEnd && (pinned || decide)) || (waiting && pinned), pinned, prevTop: scrollPos,
      mineTop: mine ? mine.offsetTop : null, scrollHeight: list.scrollHeight, clientHeight: list.clientHeight }) : list.scrollHeight;
    list.scrollTop = next;
    if (list.clientHeight) { scrollPos = list.scrollTop; pinned = core ? core.atBottom(list.scrollTop, list.scrollHeight, list.clientHeight) : true; }
    list.addEventListener('scroll', onScroll, { passive: true });
    showDown();
    readFrom = false; toEnd = false; if (list.clientHeight) opening = false;
    saveChat();
  }
  function onScroll(e) { const l = e.currentTarget; if (!l.clientHeight) return; scrollPos = l.scrollTop; pinned = core ? core.atBottom(l.scrollTop, l.scrollHeight, l.clientHeight) : true; showDown(); }
  function showDown() { root.querySelector('.cr-down')?.classList.toggle('show', !pinned && messages.length > 0); }
  // the calm "part of Plus" state (launch mode without a plan): no field, no chips, one button to the Plus page
  function renderLocked() {
    root.innerHTML = `<div class="cr-lock"><b>${esc(L().lockTitle)}</b><span>${esc(L().lockSub)}</span><button type="button" class="cr-act" data-do="plus-page">${esc(L().lockBtn)}</button></div>`;
    root.classList.remove('cr-busy'); root.classList.add('cr-fresh');
  }

  // ---- the chats (beta 128): load, save (a moment after the last change), switch, new, close; only on this PC ----
  function applyChats(st, { keepMessages = false } = {}) {
    if (!st?.chats) return;
    chatList = st.chats;
    if (!keepMessages || st.current !== chatId) {
      messages = (Array.isArray(st.messages) ? st.messages : []).map(m => ({ ...m, ...(m.steps ? { steps: m.steps.map(x => ({ ...x })), finished: true } : {}) }));
      lastSaved = JSON.stringify(plainMessages()); context = null; zoom = false; fullPick = false;
    }
    chatId = st.current; chatsReady = true;
  }
  const plainMessages = () => messages.filter(m => !m.write && !m.nosave && (m.who === 'me' || m.who === 'ai'))
    .map(m => ({ who: m.who, text: String(m.text || ''), ...(m.error ? { error: String(m.error) } : {}), ...(m.steps?.length ? { steps: m.steps.map(x => ({ text: x.text, state: x.state })) } : {}) }));
  function saveChat(now = false) {
    if (!chatsReady || !chatId) return;
    clearTimeout(saveTimer);
    const go = () => { const list = plainMessages(), j = JSON.stringify(list); if (j === lastSaved) return; lastSaved = j; api.mochiChatsSave?.(chatId, list);
      const c = chatList.find(x => x.id === chatId); if (c) { c.title = core?.titleOf(list) || ''; c.count = list.length; } };
    if (now) go(); else saveTimer = setTimeout(go, 400);
  }
  async function openChat(st) { if (!st) return; applyChats(st); opening = true; render(); setTimeout(() => root.querySelector('input')?.focus(), 60); }
  async function newChat() { if (waiting) return; saveChat(true); const st = await api.mochiChatsNew?.().catch(() => null); if (!st) return; if (st.full) { fullPick = true; render(); return; } openChat(st); }
  api.mochiChats?.().then(st => { applyChats(st); opening = true; render(); }).catch(() => {});
  // the answer while it is being written (beta 129, Mochi Plus streams it): it grows under your question, drawn at most every
  // 60 ms; when the whole answer is in, ask() puts the real one in its place (with its copy button)
  api.onMochiDelta?.(ev => {
    if (!ev || !waiting || !liveRid || ev.rid !== liveRid) return;
    const words = String(ev.text || ''); if (!words) return;
    if (!liveMsg) { liveMsg = { who: 'ai', text: '', live: true, nosave: true, fresh: true }; messages.push(liveMsg); }
    liveMsg.text = words;
    if (!deltaTimer) deltaTimer = setTimeout(() => { deltaTimer = null; if (liveMsg) render(); }, 60);
  });
  // Settings → "Mochi sees which app you have open" goes to main right away (and with every question)
  api.mochiSeePref?.(seesPref());
  setTimeout(refreshPlus, 16000); setInterval(refreshPlus, 600000); // (launch mode and Plus, also before the chat was ever opened)

  async function ask(kind, text) {
    if (waiting) return;
    if (lockedNow()) { render(); return; } // launch mode without a plan: nothing goes to any AI
    if (!spoken) saidIn = ''; // typed or a chip: the island's language again
    hush(); const byVoice = spoken || voiceTurn; spoken = false;
    const label = text || (kind === 'fix' ? L().fixChip : L().chips.find(([k]) => k === kind)?.[1])?.replace(/^\p{Extended_Pictographic}\S*\s/u, '') || '';
    const history = core ? core.history(messages) : messages.filter(m => !m.error).map(m => ({ who: m.who, text: String(m.text || '').slice(0, 2000) })).slice(-8); // (this chat's earlier turns)
    messages.push({ who: 'me', text: label, fresh: true }); waiting = true; waitingFix = kind === 'fix'; render();
    const rid = 'q' + (++askSeq) + '-' + Date.now(); liveRid = rid; liveMsg = null; // (his words come in under this id while he writes)
    window.__mauChime?.('send');
    window.__mauFeel?.('focus', 60000);
    let r;
    try { r = await api.buddyAsk(kind, text, history, replyLang(), { see: seesPref(), rid }); } catch (e) { r = { ok: false, error: String(e?.message || e) }; }
    const streamed = Boolean(liveMsg); // (the streamed words make way for the whole answer, without fading in a second time)
    if (liveMsg) { const at = messages.indexOf(liveMsg); if (at >= 0) messages.splice(at, 1); }
    liveRid = ''; liveMsg = null; clearTimeout(deltaTimer); deltaTimer = null;
    waiting = false; readFrom = true; holdUntil = performance.now() + 10000; shineUntil = performance.now() + 4000; // stay open a moment so you see the answer
    if (r?.ok && r.plan) { toEnd = true; holdUntil = performance.now() + 30000; } // waiting for your yes
    if (r?.locked) { messages.pop(); launch = true; plusState = null; render(); return; } // (main said: part of Plus)
    messages.push(r?.ok ? { who: 'ai', text: r.answer || '', fixes: r.word ? r.fixes || [] : null, fixed: !!r.fixed, project: r.project || '', plan: r.plan || null, fresh: !streamed } : { who: 'ai', error: r?.error || L().wrong, fix: r?.fix || '', fresh: true });
    waitingFix = false; refreshPlus(); // (his energy after this answer)
    if (r?.ok && r.fixed) { window.__mauCelebrate?.('fix', 70); window.__mauFeel?.('heart', 2600); } // a fix landed: fanfare, confetti, a jump
    else { window.__mauChime?.(r?.ok ? 'reply' : 'error'); window.__mauFeel?.(r?.ok ? 'heart' : 'sad', 1800); }
    render();
    if (r?.ok && r.answer && mayTalk(byVoice)) say(r.answer, { asked: byVoice });
  }

  root.addEventListener('click', async e => {
    const a = e.target.closest('a.cr-link'); // a link in an answer: your browser (http/https only, main checks again), never this window
    if (a) { e.preventDefault(); const url = core?.safeLink(a.getAttribute('data-link')); if (url) api.mochiOpenLink?.(url); return; }
    if (e.target.closest('[data-do="zoom"]')) { zoom = !zoom; render(); return; }
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.kind) { voiceTurn = false; return ask(b.dataset.kind, ''); } // (a chip is clicked, not said)
    const act = b.dataset.do, input = root.querySelector('input');
    if (b.dataset.copy != null || b.dataset.copycode) { // copy an answer, or one code block
      const text = b.dataset.copycode ? b.parentElement.querySelector('pre')?.textContent || '' : core?.plain(messages[+b.dataset.copy]?.text) || '';
      api.mochiCopy?.(text); const label = b.querySelector('span') || b; const was = label.textContent; label.textContent = L().copied; setTimeout(() => { label.textContent = was; }, 1300); return;
    }
    if (b.dataset.chat) { if (waiting || b.dataset.chat === chatId) return; saveChat(true); openChat(await api.mochiChatsSelect?.(b.dataset.chat).catch(() => null)); return; }
    if (b.dataset.close) { if (waiting) return; saveChat(true); const st = await api.mochiChatsClose?.(b.dataset.close).catch(() => null); if (st) { const moved = st.current !== chatId; applyChats(st, { keepMessages: true }); if (moved) opening = true; render(); } return; }
    if (b.dataset.replace) { fullPick = false; openChat(await api.mochiChatsNew?.(true, b.dataset.replace).catch(() => null)); return; }
    if (act === 'replace-oldest') { fullPick = false; openChat(await api.mochiChatsNew?.(true).catch(() => null)); return; }
    if (act === 'full-cancel') { fullPick = false; render(); return; }
    if (act === 'newchat' || act === 'new') { newChat(); return; }
    if (act === 'down') { const l = root.querySelector('.cr-msgs'); if (l) { l.scrollTop = l.scrollHeight; pinned = true; scrollPos = l.scrollTop; showDown(); } return; }
    if (act === 'plus-page') { api.settingsOpen?.('plus'); return; }
    if (act === 'talk') { if (listening) stopListening(); else listen(); return; }
    if (act === 'do-yes' || act === 'do-no') { decide(act === 'do-yes'); return; }
    if (act === 'agent-stop') { api.mochiAgentStop?.(); return; }
    if (b.dataset.write) { writePick(b.dataset.write, ''); return; }
    if (act === 'hush') { hush(); return; }
    if (act === 'send') { const text = input.value.trim(); if (text) { input.value = ''; typed(text); } }
    if (act === 'forget') { context = null; zoom = false; api.buddyForget?.(); render(); }
    if (act === 'setup') api.settingsOpen?.('connect');
    if (b.dataset.ai) { aiState = await api.buddyUseAi?.(b.dataset.ai) || aiState; if (aiState?.current) window.__mauAiNow = aiState.current; render(); } // (the AI tab at the bottom follows it, icons-ui.js)
    if (act === 'login') {
      b.disabled = true; b.textContent = L().browser;
      const r = await api.buddyLogin?.();
      messages.push(r?.ok ? { who: 'ai', text: L().loggedIn } : { who: 'ai', error: r?.error || L().noLogin });
      render();
    }
    if (act === 'fix-yes' || act === 'fix-no') {
      const m = [...messages].reverse().find(x => x.plan && !x.decided); if (!m || waiting) return;
      m.decided = true;
      if (act === 'fix-no') { api.buddyCancelFix?.(); messages.push({ who: 'me', text: L().saidNo, fresh: true }, { who: 'ai', text: L().noChange, fresh: true }); window.__mauChime?.('reply'); render(); return; }
      messages.push({ who: 'me', text: L().saidYes, fresh: true }); waiting = true; waitingType = m.plan.changes[0]?.file.split('/').pop() || ''; render();
      window.__mauChime?.('send'); window.__mauFeel?.('focus', 60000);
      let r; try { r = await api.buddyApplyFix(); } catch (err) { r = { ok: false, error: String(err?.message || err) }; }
      waiting = false; waitingType = ''; readFrom = true; holdUntil = performance.now() + 12000; shineUntil = performance.now() + 4000;
      messages.push(r?.ok ? { who: 'ai', text: r.answer || '', fixed: true, project: r.project || '', changes: r.changes || [], fresh: true } : { who: 'ai', error: r?.error || L().wrong, fresh: true });
      if (r?.ok) { window.__mauCelebrate?.('fix', 70); window.__mauFeel?.('heart', 2600); } else { window.__mauChime?.('error'); window.__mauFeel?.('sad', 1800); }
      render(); return;
    }
    if (act === 'apply') {
      b.disabled = true; b.textContent = L().inWord;
      const r = await api.buddyApply();
      const m = [...messages].reverse().find(x => x.fixes);
      if (m) m.applied = r?.ok ? L().applied(r.applied, r.total) : r?.error || L().failed;
      render();
    }
  });
  root.addEventListener('auxclick', e => { if (e.target.closest('a.cr-link')) e.preventDefault(); }); // (no middle click into this window)
  root.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); const text = e.target.value.trim(); if (text) { e.target.value = ''; typed(text); } }
  });
  // typing keeps the island open and clickable (like the other pages with a text field)
  root.addEventListener('focusin', () => { projectInputFocused = true; sendInteractive(true); });
  root.addEventListener('focusout', () => { setTimeout(() => { projectInputFocused = root.contains(document.activeElement); }, 0); });

  // Mochi dropped on something: the island opens here with what he saw (buddy-main.cjs).
  api.onBuddyChat?.(async ctx => {
    if (writing()) api.mochiWriteCancel?.(); // (a new chat: a text that was waiting for your choice goes back as it was)
    refreshPlus();
    if (messages.length && chatsReady) { saveChat(true); const st = await api.mochiChatsNew?.().catch(() => null); if (st && !st.full) applyChats(st); } // what he looked at gets its own chat (four full: it goes on in this one)
    if (!chatsReady) messages = [];
    context = ctx && ctx.app !== undefined ? ctx : null; waiting = false; zoom = false; holdUntil = performance.now() + 15000; opening = true;
    if (ctx?.ai && typeof ctx.ai === 'object') aiState = ctx.ai;
    if (context?.word && context.plus) messages.push({ who: 'ai', text: L().whatWrite, fresh: true }); // Mochi Plus: he writes in Word himself
    setView('chat'); setMode('expanded'); render();
    setTimeout(() => root.querySelector('input')?.focus(), 350);
  });

  // ---- the chat uses the whole island (no card in it); shared with the Claude Code page (ai-monitor-ui.js) ----
  function firstThought() { return waiting && messages.length === 1; } // his eyes stay big until the first answer is there
  function stageRect(area) { return { x: area.x - 16, y: area.y - 2, width: area.width + 32, height: Math.max(80, area.height + 4) }; } // the page keeps 16px inside: lines up with the frame
  window.__mauStageRect = stageRect;
  // Places a DOM page on the stage (8px in from the island's edge; the page keeps 16px inside, so 24 like the header).
  window.__mauPlaceOnStage = (el, area) => window.__mauPage.place(el, stageRect(area));
  // While Mochi thinks, a soft white light moves along the bottom of the island; it fades out when he answers.
  let shineUntil = 0, ring = 0;
  const baseBackdrop = window.__mauIslandBackdrop;
  window.__mauIslandBackdrop = (x, w, h, r) => {
    baseBackdrop?.(x, w, h, r);
    ring += ((waiting && currentView === 'chat' ? 1 : 0) - ring) * 0.08;
    if (ring < 0.01) return;
    ctx.save(); islandPath(x, 0, w, h, r); ctx.clip();
    ctx.globalAlpha = ring * 0.62; ctx.filter = 'blur(28px)'; ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(x + w * (0.5 + 0.34 * Math.sin(performance.now() / 900)), h + 8, 210, 37, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };
  window.__mauChatShine = () => { shineUntil = performance.now() + 4000; };
  const bigMochi = () => currentView === 'chat' && mode === 'expanded' && visible && (lockedNow() || firstThought() || (!messages.length && !waiting));
  window.__mauMochiBig = bigMochi; // the header leaves its own little eyes out then (there is only one Mochi)
  window.__mauDrawChat = () => {
    hit.ghost = null;
    window.__mauTintIsland = '#ffffff'; window.__mauTintAt = performance.now(); window.__mauTintStrength = 0.28; window.__mauTintTall = 0.8; // a soft white light, like his thinking
    if (bigMochi() && root.style.left) {
      const cx = parseFloat(root.style.left) + root.offsetWidth / 2, cy = parseFloat(root.style.top) + 24;
      const look = firstThought() ? performance.now() / 520 : 0; // while he thinks he looks around
      window.__mauIslandEyes?.(cx + 7 * Math.sin(look), cy - 3 * Math.abs(Math.sin(look)), 2.8);
      hit.ghost = { x: cx - 46, y: cy - 28, width: 92, height: 56 };
    }
  };
  // V3 look of the start: the eyes on top, the field in the middle, the things he can do under it
  const startStyle = document.createElement('style'); startStyle.textContent = `
#mau-chat.cr-fresh .cr-input{left:62px;right:62px;top:64px;bottom:auto;height:50px;border-radius:17px;background:#101012;box-shadow:inset 0 0 0 1px rgba(255,255,255,.14)}
#mau-chat.cr-fresh .cr-input input{font-size:13.5px;font-weight:500;padding:0 16px}
#mau-chat.cr-fresh .cr-input input::placeholder{color:rgba(255,255,255,.62)}
#mau-chat.cr-fresh .cr-input button{width:34px;height:34px;margin-right:8px;border-radius:50%}
#mau-chat.cr-fresh .cr-input .cr-mic{width:28px;height:28px;background:transparent;color:rgba(255,255,255,.75)}
#mau-chat.cr-fresh .cr-msgs,#mau-chat.cr-fresh .cr-new{display:none}
#mau-chat .cr-start{top:128px}
#mau-chat .cr-list{margin-top:0;gap:7px}
#mau-chat .cr-row{height:34px;padding:0 14px;border-radius:11px;background:rgba(255,255,255,.13);font:600 12.5px Inter,"Segoe UI",sans-serif}
#mau-chat .cr-row:hover{background:rgba(255,255,255,.2)}
#mau-chat .cr-row svg{display:none}`;
  document.head.appendChild(startStyle);

  // for videos and tests: show a conversation (and Mochi thinking) without asking a real AI
  window.__mauChatDemo = ({ list, thinking } = {}) => { if (list) messages = list.map(m => ({ ...m })); waiting = Boolean(thinking); render(); };

  // ---- talking ----
  // Mochi listens himself (speech-main.cjs, 11 Nov 2026): the microphone is recorded here at 16 kHz, a short quiet after
  // you spoke ends it, and Whisper inside Mau (hear.html, on the GPU or the CPU) turns it into text. Only when there is
  // no microphone for Mau does Windows' voice typing (Win+H) still try, the old way.
  let rec = null, hearText = '';
  async function listen({ inPill = false } = {}) {
    if (listening || hearText || (pill && !inPill)) return; // already listening, or busy with what you said / the model coming in
    hush();
    // the first time the model comes in FIRST (with how far it is) and only then Mochi listens, by himself: talking while it
    // came in gave two answers at once a minute later (11 Nov). Later it only wakes up from the cache while you talk.
    if (api.mochiHearPrepare && !(await api.mochiHearReady?.().catch(() => null))?.ready) {
      if (inPill) pillTo('learning', { label: L().learnPill });
      const p = await prepareHearing();
      if (!p?.ok) {
        messages.push({ who: 'ai', error: R().hearFail + ' ' + (p?.error || R().wrong), fresh: true }); readFrom = true; render();
        if (inPill) { pillTo('reply', { text: R().failPill, bad: true }); pillEnd(3500); }
        return;
      }
      if (inPill ? !pill : currentView !== 'chat' || mode !== 'expanded') return; // you went somewhere else meanwhile
    } else api.mochiHearPrepare?.()?.catch(() => {});
    listening = true; listenAt = heardAt = performance.now(); heard = ''; holdUntil = performance.now() + 30000;
    if (inPill) pillTo('listen'); else render();
    window.__mauChime?.('pop');
    try { await record(); }
    catch { // no microphone for us: Windows' voice typing, in the chat's field
      rec = null; if (!listening) return;
      if (inPill) { pillGone(); setView('chat'); setMode('expanded'); await new Promise(r => setTimeout(r, 380)); }
      root.querySelector('input')?.focus(); api.mochiListen?.();
    }
  }
  async function record() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    if (!listening) { stream.getTracks().forEach(t => t.stop()); return; }
    const ac = new AudioContext({ sampleRate: 16000 }), src = ac.createMediaStreamSource(stream), proc = ac.createScriptProcessor(2048, 1, 1);
    const an = ac.createAnalyser(); an.fftSize = 512; src.connect(an); // how loud, every frame (the pill's sound wave)
    const r = rec = { stream, ac, proc, an, buf: new Float32Array(512), chunks: [], floor: 0, n: 0, speaking: false, quietSince: 0, startedAt: performance.now() };
    proc.onaudioprocess = e => {
      if (rec !== r) return;
      const x = e.inputBuffer.getChannelData(0), t = performance.now(); r.chunks.push(new Float32Array(x));
      let sum = 0; for (let i = 0; i < x.length; i++) sum += x[i] * x[i];
      const rms = Math.sqrt(sum / x.length); talkLevel = Math.max(talkLevel, Math.min(1, rms * 14)); // his eyes hear you
      // how loud the room is: the QUIETEST moment of the first ~0.6 s (you may already be talking then: with the loudest one
      // your own voice counted as the room and nothing was heard after it)
      if (r.n++ < 5) r.floor = r.n === 1 ? rms : Math.min(r.floor, rms);
      // a voice: well above the room; quiet again: nearly as low as the room (Windows' auto gain lifts a silent room to about
      // 0.015 on the user's laptop, so "quiet" is never zero and the old rule waited the full 20 s), with a gap between the two
      const loud = rms > Math.max(0.01, r.floor * 3), calm = rms < Math.max(0.008, r.floor * 1.8);
      r.top = Math.max(r.top || 0, rms); r.sum = (r.sum || 0) + rms;
      if (loud) { r.speaking = true; r.quietSince = 0; heardAt = t; holdUntil = t + 30000; }
      else if (r.speaking && calm && !r.quietSince) r.quietSince = t;
      else if (!calm) r.quietSince = 0;
      if ((r.speaking && r.quietSince && t - r.quietSince > 900) || t - r.startedAt > 12000 || (!r.speaking && t - r.startedAt > 8000)) heardIt();
    };
    src.connect(proc); proc.connect(ac.destination);
  }
  // your voice right now, 0..1, above the room's own sound
  function micLevel() {
    const r = rec; if (!r?.an) return 0;
    r.an.getFloatTimeDomainData(r.buf); let sum = 0; for (const v of r.buf) sum += v * v;
    return Math.min(1, Math.sqrt(Math.max(0, Math.sqrt(sum / r.buf.length) - r.floor)) * 2.2);
  }
  function stopRecording() { const r = rec; rec = null; if (r) try { r.proc.disconnect(); r.stream.getTracks().forEach(t => t.stop()); r.ac.close(); } catch {} return r; }
  // the first time you talk: the model comes once (about 170 MB, or 80 without a fitting GPU), with how far it is in the chat
  // (shown right away and the whole time, and the island stays open meanwhile: a user saw nothing while it came in, 11 Nov)
  let preparing = null;
  function prepareHearing() {
    if (preparing) return preparing;
    hearText = L().learning(0); holdUntil = performance.now() + 120000; render();
    // only the number changes, in place: drawing the whole chat again at every step made it flash (11 Nov)
    const off = api.onMochiHearProgress?.(p => {
      if (pill?.stage === 'learning') pill.progress = p.got / Math.max(1, p.total);
      if (hearText !== L().hearing) { hearText = L().learning(Math.round(100 * p.got / Math.max(1, p.total))); holdUntil = performance.now() + 120000; const s = root.querySelector('.cr-wait span'); if (s) s.textContent = hearText; else render(); }
    });
    preparing = (api.mochiHearPrepare?.() || Promise.resolve({ ok: false })).finally(() => {
      preparing = null; try { off?.(); } catch {}
      if (hearText && hearText !== L().hearing) { hearText = ''; render(); } // ready while you still talk: the bar goes
    });
    return preparing;
  }
  // you stopped talking (or pressed the microphone again): your words → text → a command, Jarvis, or an answer
  async function heardIt() {
    const r = stopRecording(); if (!r) return;
    listening = false;
    const inPill = Boolean(pill);
    if (!r.speaking) return missed(inPill);
    let len = 0; for (const c of r.chunks) len += c.length;
    const pcm = new Int16Array(len); let o = 0;
    for (const c of r.chunks) for (let i = 0; i < c.length; i++) pcm[o++] = Math.max(-32768, Math.min(32767, Math.round(c[i] * 32767)));
    hearText = L().hearing; holdUntil = performance.now() + 60000; if (inPill) pillTo('hear'); else render();
    let said = '', error = '', lang = '';
    try {
      if (!(await api.mochiHearReady?.())?.ready) { hearText = L().learning(0); render(); const p = await prepareHearing(); if (!p?.ok) error = p?.error || L().wrong; }
      if (!error) {
        hearText = L().hearing; render();
        const res = await api.mochiHear?.(pcm.buffer, islandLang(), { floor: +r.floor.toFixed(4), top: +(r.top || 0).toFixed(4), avg: +((r.sum || 0) / Math.max(1, r.n)).toFixed(4), ended: r.quietSince ? 'quiet' : 'max time' });
        if (res?.ok) { said = String(res.text || '').trim(); lang = res.lang || ''; } else error = res?.error || L().wrong;
      }
    } catch (e) { error = String(e?.message || e); }
    hearText = '';
    if (error) {
      messages.push({ who: 'ai', error: R().hearFail + ' ' + error, fresh: true }); readFrom = true; render();
      if (inPill) { pillTo('reply', { text: R().failPill, bad: true }); pillEnd(3500); }
      return;
    }
    if (!said) return missed(inPill);
    saidIn = lang; // he answers in the language you spoke
    if (inPill) return pillHeard(said);
    render();
    voiceTurn = true; if (!command(said)) heardDo(said);
  }
  function missed(inPill) {
    if (inPill) { pillTo('reply', { text: R().missPill, bad: true }); pillEnd(2600); return; }
    messages.push({ who: 'ai', text: R().noHear, fresh: true }); readFrom = true; render();
  }
  function stopListening() {
    if (rec) { heardIt(); return; } // the microphone again: stop now and use what you said
    listening = false;
    const input = root.querySelector('input'); if (input && document.activeElement === input) input.blur(); // voice typing stops with it
    render();
  }

  // ---- the shortcut's own island (Ctrl+Alt+Space). The user, 11 Nov: "a listening animation when you press the shortcut,
  // not listening in the normal chat, a whole new animation". The small island becomes a pill in which Mochi's two eyes
  // open up into a sound wave that moves with your voice (ai-monitor-ui.js drawListen); while he works out what you said a
  // light runs along it; then your words; a short command is done right there with his answer in the pill. Only something
  // for the AI (a question, "Mochi, do it") opens the chat, where the steps and the yes / no live. ----
  let pill = null, pillTimer = null, measure = null; // pill: { stage: learning | listen | hear | said | reply, at, text, progress, width, bad }
  const fitWidth = s => { measure ||= document.createElement('canvas').getContext('2d'); measure.font = '600 14px Inter, "Segoe UI", sans-serif';
    return Math.max(236, Math.min(460, Math.ceil(measure.measureText(String(s || '')).width) + 64)); };
  function pillTo(stage, extra = {}) {
    clearTimeout(pillTimer);
    pill = { text: '', progress: pill?.stage === 'learning' ? pill.progress : 0, bad: false, ...extra, stage, at: performance.now() };
    pill.width = stage === 'learning' ? 340 : stage === 'listen' || stage === 'hear' ? 236 : fitWidth(pill.text);
    if (mode === 'rest') setMode('compact', false);
  }
  function pillGone() { clearTimeout(pillTimer); pill = null; window.__mauSettleSize?.(); }
  function pillEnd(ms, then) { clearTimeout(pillTimer); pillTimer = setTimeout(() => { pillGone(); then?.(); }, ms); }
  // what you said, a moment in the pill; a short command is done right there, anything else goes to the chat
  function pillHeard(said) {
    pillTo('said', { text: `“${said}”` });
    window.__mauChime?.('send');
    pillTimer = setTimeout(() => {
      const c = window.__mauVoice?.parse(said), waits = messages.some(x => x.ask && !x.decided);
      if (c && !waits && !(c.do === 'open' && !c.known && !ownApps.has(c.name))) { run(c, said); return; }
      pillGone(); setView('chat'); setMode('expanded');
      setTimeout(() => { voiceTurn = true; if (!command(said)) heardDo(said); }, 380);
    }, 1000);
  }
  // for ai-monitor-ui.js (drawing) and for takes and videos: a voice is faked when there is no microphone (demo)
  const demoVoice = t => (t % 3600 > 2900 ? 0 : Math.abs(Math.sin(t / 170)) * (0.55 + 0.45 * Math.sin(t / 640))); // syllables, then a breath
  window.__mauListenPill = () => pill && { ...pill, level: rec ? micLevel() : pill.demo ? demoVoice(performance.now() - pill.at) : 0 };
  window.__mauListenDemo = (stage, extra = {}) => { if (!stage) return pillGone(); pillTo(stage, { demo: true, ...extra }); };
  const pillMessage = window.__mauCompactMessage; // (a message keeps the island in its medium size)
  window.__mauCompactMessage = () => (pill ? 'listening' : '') || pillMessage?.() || '';
  // every frame while listening: what voice typing wrote; still for a moment → it is your question
  function heardSoFar() {
    const input = root.querySelector('input'), v = input?.value.trim() || '', t = performance.now();
    if (v !== heard) { heard = v; heardAt = t; holdUntil = t + 30000; }
    if (v && t - heardAt > 1700) { input.value = ''; listening = false; input.blur(); voiceTurn = true; if (!command(v)) heardDo(v); }
    else if (!v && t - listenAt > 9000) { // nothing came: voice typing is off or the microphone is
      listening = false; input?.blur();
      if (!toldTyping) { toldTyping = true; messages.push({ who: 'ai', text: L().noTyping, fresh: true }); }
      render();
    }
  }
  // ---- voice commands (voice-commands.js): a short command ("pause", "next", "louder", "open YouTube", "timer 10 minutes")
  // is done right away, without the AI; Mochi says what he did, then shows the page that goes with it or folds back ----
  let mutedAt = null;
  // the names of your own apps (Settings → Apps), as voice-commands.js writes a name: "open <one of them>" is a command
  const ownApps = new Set(), keepApps = list => { ownApps.clear(); for (const l of Array.isArray(list) ? list : []) ownApps.add(window.__mauVoice?.siteKey(l?.name) || ''); };
  api.linksGet?.().then(keepApps).catch(() => {}); api.onLinks?.(keepApps);
  function command(said) {
    if (agentStop(said)) return true;
    const w = String(said || '').trim().replace(/[.!?,]+$/, '');
    if (messages.some(x => x.ask && !x.decided) && (YES.test(w) || NO.test(w))) return decide(YES.test(w)); // a plan waits for your yes or no
    const c = window.__mauVoice?.parse(said); if (!c) return false;
    if (c.do === 'open' && !c.known && !ownApps.has(c.name)) return false; // not one site Mochi knows: the AI works it out

    run(c, said); return true;
  }
  // what a command does, without the chat around it → { reply, then (a page to show), stay }
  async function perform(c) {
    const W = R().cmd, level = async () => (await api.volumeGet?.().catch(() => null))?.volume?.level ?? 50;
    let reply = '', then = null, stay = false;
    try {
      if (c.do === 'music') { await api.spotifyControl?.(c.action); reply = W[c.action]; then = 'spotify'; }
      else if (c.do === 'volume') { const to = Math.max(0, Math.min(100, Math.round(await level() / 5) * 5 + c.step * 15)); await api.volumeSet?.(to); reply = c.step > 0 ? W.louder(to) : W.softer(to); }
      else if (c.do === 'mute') {
        if (c.on) { const now = await level(); if (now > 0) mutedAt = now; await api.volumeSet?.(0); reply = W.mute; }
        else { await api.volumeSet?.(mutedAt || 40); mutedAt = null; reply = W.unmute; }
      } else if (c.do === 'timer') {
        const f = window.__mauFocus;
        if (c.stop) { f?.stop(); reply = W.timerStop; }
        else { const sec = c.min ? c.min * 60 : (window.__mauPrefs?.().focusSec || 1500); f?.start(sec); reply = W.timer(Math.round(sec / 60)); then = 'focus'; }
      } else if (c.do === 'page') { reply = W.page; then = c.view; }
      else if (c.do === 'open') {
        const own = await api.linksGet?.().catch(() => []) || [], key = window.__mauVoice.siteKey;
        const mine = own.find(l => key(l.name) === c.name) || own.find(l => key(l.name).includes(c.name) || c.name.includes(key(l.name)));
        if (mine) { api.linksOpen?.(mine.url || mine.path); reply = W.open(mine.name); }
        else if (c.name === 'spotify') { await api.spotifyControl?.('open'); reply = W.open('Spotify'); }
        else if (await api.voiceOpen?.(c.name)) reply = W.open(c.said);
        else { reply = W.unknown(c.said); stay = true; } // (stays open, so you can read where to add it)
      }
    } catch { reply = R().wrong; }
    return { reply, then, stay };
  }
  async function run(c, said) {
    hush();
    const inPill = Boolean(pill), byVoice = voiceTurn || inPill;
    messages.push({ who: 'me', text: said, fresh: true }); readFrom = true; render(); // (scrolled so you see what you said and his answer)
    const { reply, then, stay } = await perform(c);
    messages.push({ who: 'ai', text: reply, fresh: true }); window.__mauChime?.('reply'); window.__mauFeel?.('happy', 1400);
    holdUntil = performance.now() + 4000; readFrom = true; render();
    if (inPill && stay) { pillGone(); setView('chat'); setMode('expanded'); } // (an unknown site: the chat, to read where to add it)
    if (mayTalk(byVoice)) say(reply.replace(/^[^\p{L}\p{N}]+/u, ''), { free: inPill, asked: byVoice }); // (not the sign in front)
    if (inPill) { if (!stay) { pillTo('reply', { text: reply }); pillEnd(c.do === 'page' ? 900 : 2400, () => { if (c.do === 'page' && then) { setView(then); setMode('expanded'); } }); } return; }
    setTimeout(() => { if (currentView !== 'chat') return; if (then) setView(then); else if (!stay) setMode('rest'); }, 1800);
  }

  // ---- "Mochi, do it" (Jarvis): anything else you say goes to your AI, which answers or makes a plan; Mau does the
  // steps (buddy-main.cjs + jarvis-actions.cjs), one by one, with a tick behind each; a risky step waits for your yes ----
  const ISLAND_DO = { pause: { do: 'music', action: 'pause' }, play: { do: 'music', action: 'play' }, next: { do: 'music', action: 'next' }, previous: { do: 'music', action: 'previous' },
    louder: { do: 'volume', step: 1 }, softer: { do: 'volume', step: -1 }, mute: { do: 'mute', on: true }, unmute: { do: 'mute', on: false }, stop_timer: { do: 'timer', stop: true },
    agenda: { do: 'page', view: 'agenda' }, music: { do: 'page', view: 'spotify' }, home: { do: 'page', view: 'home' }, mail: { do: 'page', view: 'mail' } };
  let doVoice = false; // ("do it" was said: his questions and what he says at the end may be spoken)
  async function jarvis(said) {
    if (waiting) return;
    if (lockedNow()) { render(); return; }
    hush(); const byVoice = voiceTurn; doVoice = byVoice;
    const history = core ? core.history(messages) : messages.filter(m => !m.error).map(m => ({ who: m.who, text: String(m.text || '').slice(0, 2000) })).slice(-8);
    messages.push({ who: 'me', text: said, fresh: true }); waiting = true; readFrom = true; render();
    window.__mauChime?.('send'); window.__mauFeel?.('focus', 60000);
    let r; try { r = await api.mochiDo?.(said, history, replyLang()); } catch (e) { r = { ok: false, error: String(e?.message || e) }; }
    waiting = false; refreshPlus();
    if (r?.locked) { messages.pop(); launch = true; plusState = null; render(); return; }
    if (r?.agent) { // Mochi Plus: the steps came in while he worked (onMochiAgent); now what he says, in the open island
      const live = [...messages].reverse().find(x => x.agent && !x.said);
      if (live) live.said = true;
      if (r.ok && live) live.text = r.say || '';
      else messages.push(r.ok ? { who: 'ai', text: r.say || '', fresh: true } : { who: 'ai', error: r.error || L().wrong, fresh: true });
      if (r.ok) { window.__mauChime?.('reply'); window.__mauFeel?.('happy', 1400); } else { window.__mauChime?.('error'); window.__mauFeel?.('sad', 1800); }
      setView('chat'); setMode('expanded'); holdUntil = performance.now() + 20000; toEnd = true; render();
      if (r.ok && r.say && mayTalk(byVoice)) say(r.say, { asked: byVoice });
      return;
    }
    if (!r?.ok) { messages.push({ who: 'ai', error: r?.error || L().wrong, fix: r?.fix || '', fresh: true }); window.__mauChime?.('error'); window.__mauFeel?.('sad', 1800); readFrom = true; render(); return; }
    const m = { who: 'ai', text: r.say || '', steps: (r.steps || []).map(s => ({ ...s, state: '' })), ask: Boolean(r.ask), fresh: true };
    messages.push(m); holdUntil = performance.now() + (m.ask ? 60000 : 30000); if (m.steps.length) toEnd = true; else readFrom = true; render(); // (the steps and the yes/no in view)
    window.__mauChime?.('reply'); window.__mauFeel?.('happy', 1400);
    if (m.text && mayTalk(byVoice)) say(m.text, { asked: byVoice });
    if (m.steps.length && !m.ask) doSteps(m);
  }
  async function doSteps(m) {
    let page = null;
    for (let i = 0; i < m.steps.length; i++) {
      m.steps[i].state = 'busy'; render();
      const r = await api.mochiDoStep?.(i).catch(() => null);
      if (r?.island) { const c = r.island.what === 'timer' ? { do: 'timer', min: r.island.minutes } : ISLAND_DO[r.island.what]; if (c) { const done = await perform(c); if (c.do === 'page') page = done.then; } }
      m.steps[i].state = r?.ok === false ? 'fail' : 'ok';
      if (r?.note && m.steps[i].command) m.steps[i].out = r.note;
      holdUntil = performance.now() + 8000; toEnd = true; render();
    }
    m.finished = true; toEnd = true; render();
    if (page) setTimeout(() => { if (currentView === 'chat') setView(page); }, 1500);
  }
  function decide(yes) {
    const m = [...messages].reverse().find(x => x.ask && !x.decided); if (!m) return false;
    m.decided = true;
    if (m.agent) { // Mochi Plus asked: your answer goes to him, and the island folds away again so he can go on
      api.mochiAgentAnswer?.(yes); m.ask = false;
      messages.push({ who: 'me', text: yes ? L().saidYes : L().saidNo, fresh: true }); render();
      setTimeout(() => { if (agentLive()) setMode('rest'); }, 700);
      return true;
    }
    if (yes) { api.mochiDoYes?.(); messages.push({ who: 'me', text: L().saidYes, fresh: true }); render(); doSteps(m); }
    else { api.mochiDoNo?.(); messages.push({ who: 'me', text: L().saidNo, fresh: true }, { who: 'ai', text: L().noChange, fresh: true }); readFrom = true; render(); }
    return true;
  }
  // ---- Mochi Plus (test, beta 124; buddy-main.cjs + mochi-plus-main.cjs): Mochi does it himself on the screen. While he works
  // the island stays folded (the screen is his); his steps land here with a tick, a question opens the island for your yes
  // or no, and "stop" (said or typed), the Stop button or Esc stops him ----
  const agentLive = () => messages.some(x => x.agent && x.live);
  const STOP_WORD = /^(?:(?:mochi|hey|hoi)[,\s]+)?(?:stop|stoppen|stop maar|halt|ho|hou op|cancel|annuleer|parar|para|arrête|arrete|stopp|रुको)\b/i;
  function agentStop(text) { if (!agentLive() || !STOP_WORD.test(String(text || '').trim())) return false; api.mochiAgentStop?.(); return true; }
  api.onMochiAgent?.(ev => {
    if (!ev) return;
    if (ev.kind === 'start') { messages.push({ who: 'ai', text: '', steps: [], agent: true, live: true, fresh: true }); toEnd = true; render(); return; }
    const m = [...messages].reverse().find(x => x.agent && x.live); if (!m) return;
    if (ev.kind === 'step') m.steps.push({ text: String(ev.text || ''), state: 'busy' });
    else if (ev.kind === 'step-done') { const s = [...m.steps].reverse().find(x => x.state === 'busy'); if (s) s.state = ev.ok ? 'ok' : 'fail'; }
    else if (ev.kind === 'ask') { // "may I send this?": the island opens for your answer
      m.ask = true; m.decided = false;
      setView('chat'); setMode('expanded'); holdUntil = performance.now() + 120000; window.__mauChime?.('reply');
      if (mayTalk(doVoice)) say(String(ev.text || ''), { asked: doVoice });
    } else if (ev.kind === 'island') { const st = ev.step || {}; const c = st.what === 'timer' ? { do: 'timer', min: st.minutes } : ISLAND_DO[st.what]; if (c) perform(c).catch?.(() => {}); }
    else if (ev.kind === 'end') { m.live = false; m.finished = true; if (m.ask && !m.decided) m.decided = true; }
    toEnd = true; render();
  });
  // typed: like Claude Code, what you type is something to do ("open google en dan yt", "maak een map…"), the same way as
  // spoken; only a plain question ("wat is…", "how do I…", "leg uit…") gets a normal, longer answer, and so does anything
  // about what Mochi looks at on your screen
  const QUESTION = /^(?:(?:hey|hoi|ok|oké|mochi)[,\s]+)*(?:wat|wie|hoe|waarom|wanneer|waar|welke|wat is|leg uit|vertel|klopt|is het|what|who|how|why|when|where|which|explain|tell me|is it|does|do you|qué|cómo|por qué|quién|o que|como|por que|was|wie|warum|wo|wer|quoi|comment|pourquoi|qui|où|क्या|कैसे|क्यों)\b/i;
  // (Mochi Plus on a Word document: what you type is what he writes in it, unless you ask about the spelling or a summary)
  const ABOUT_WORD = /spel|gramm|fouten|summar|samenvat|vertaal|translat|leg uit|explain/i;
  // ---- Mochi Plus, "write anywhere" (buddy-main.cjs writeStart → writePick): you selected text somewhere and pressed the keys ----
  const writing = () => messages.find(x => x.write?.state === 'pick');
  api.onMochiWrite?.(ev => {
    if (!ev) return;
    if (ev.kind === 'pick') {
      context = null; zoom = false; waiting = false;
      messages.push({ who: 'ai', text: L().writeWhat, write: { preview: String(ev.preview || ''), chars: +ev.chars || 0, state: 'pick' }, nosave: true, fresh: true }); toEnd = true;
      if (ev.energy != null && plusState) plusState = { ...plusState, left: ev.energy };
      holdUntil = performance.now() + 90000; setView('chat'); setMode('expanded'); render();
      setTimeout(() => root.querySelector('input')?.focus(), 300);
      return;
    }
    // (need-plus: the keys fired while Plus just went off; Plus is not public yet, so the island says nothing at all, beta 127)
    const text = { empty: L().writeEmpty, gone: L().writeGone }[ev.kind] || (ev.kind === 'error' ? null : '');
    if (text === '') return;
    const m = writing(); if (m) m.write.state = 'done';
    messages.push(text ? { who: 'ai', text, nosave: true, fresh: true } : { who: 'ai', error: ev.error || L().wrong, nosave: true, fresh: true });
    holdUntil = performance.now() + 6000; setView('chat'); setMode('expanded'); readFrom = true; render();
  });
  async function writePick(kind, own) {
    const m = writing(); if (!m || waiting) return;
    m.write.state = kind === 'cancel' ? 'done' : 'busy';
    if (kind === 'cancel') { api.mochiWriteCancel?.(); setMode('rest'); render(); return; }
    if (own) messages.push({ who: 'me', text: own, nosave: true, fresh: true });
    waiting = true; render(); window.__mauChime?.('send');
    let r; try { r = await api.mochiWritePick?.(kind, own); } catch (e) { r = { ok: false, error: String(e?.message || e) }; }
    waiting = false; m.write.state = 'done';
    if (r?.energy != null && plusState) plusState = { ...plusState, left: r.energy };
    messages.push(r?.ok ? { who: 'ai', text: L().writeDone, nosave: true, fresh: true } : { who: 'ai', error: r?.error || L().wrong, nosave: true, fresh: true });
    window.__mauChime?.(r?.ok ? 'reply' : 'error'); window.__mauFeel?.(r?.ok ? 'happy' : 'sad', 1400);
    holdUntil = performance.now() + (r?.ok ? 2500 : 8000); readFrom = true; render();
    if (r?.ok) setTimeout(() => { if (currentView === 'chat' && !waiting) setMode('rest'); }, 1800); // out of the way: the new text is in your window
  }

  // what you SAID (microphone, voice typing): the same routes as typed() (16 Nov: a Word drop + speaking went to the chat)
  function heardDo(said) { voiceTurn = true; if (context?.word && context.plus && !ABOUT_WORD.test(said)) return jarvis(said); if (context) { spoken = true; return ask('free', said); } jarvis(said); }
  function typed(text) { saidIn = ''; voiceTurn = false; if (writing()) return writePick('custom', text); if (agentStop(text)) return; if (context?.word && context.plus && !ABOUT_WORD.test(text)) return jarvis(text); if (context) return ask('free', text); if (command(text)) return; if (QUESTION.test(text) || /\?\s*$/.test(text)) ask('free', text); else jarvis(text); }
  const YES = /^(?:ja|yes|yeah|yep|ok|oké|okay|doe maar|go|go ahead|s[ií]|sim|oui|claro|jawohl|हाँ|haan)$/i, NO = /^(?:nee|no|nope|niet doen|stop|non|nein|não|nao|नहीं|nahi)$/i;
  window.__mauVoiceDo = said => { voiceTurn = true; return command(said) || (jarvis(said), true); }; // (tests and videos: as if you said it)
  // Mochi's voice: words only (no code, links or markdown), a Windows voice of your language, his eyes move with it
  const speakable = t => String(t || '').replace(/```[\s\S]*?```/g, ' ').replace(/`([^`]+)`/g, '$1').replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/^\s*(?:[-•*]|\d+[.)])\s+/gm, '').replace(/https?:\/\/\S+/g, '').replace(/[#>_~|]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 800);
  async function say(text, { free = false, asked = false } = {}) { // free: may go on after the chat closed (the shortcut's own island); asked: the question was spoken
    const words = speakable(text); if (!words) return;
    const r = await api.mochiSpeak?.(words, replyLang()).catch(() => null);
    if (!r?.ok) {
      if (r?.error === 'novoice' && asked && !toldVoice) { toldVoice = true; try { localStorage.setItem('mau:toldVoice', '1'); } catch {} messages.push({ who: 'ai', text: r.lang && r.lang !== islandLang() && L().noVoiceIn ? L().noVoiceIn(L().voiceNames?.[r.lang] || r.lang) : L().noVoice, fresh: true }); render(); } // (the answer's own language: a Dutch answer in an English island)
      return;
    }
    try {
      const ac = sayCtx ||= new AudioContext(), bytes = r.wav;
      const audio = await ac.decodeAudioData(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
      hush();
      const src = ac.createBufferSource(), an = ac.createAnalyser(); an.fftSize = 512; src.buffer = audio;
      src.connect(an); an.connect(ac.destination);
      voice = { src, an, data: new Uint8Array(an.fftSize), free };
      src.onended = () => { if (voice?.src === src) { voice = null; render(); } };
      if (ac.state === 'suspended') await ac.resume();
      src.start(); holdUntil = performance.now() + audio.duration * 1000 + 4000; render();
    } catch { voice = null; }
  }
  function hush() {
    if (!voice) return;
    const v = voice; voice = null; try { v.src.onended = null; v.src.stop(); } catch {}
    render();
  }
  window.__mauTalking = () => talkLevel; // mascot.html: Mochi's eyes
  // Ctrl+Alt+Space (shortcuts-main.cjs → tools-ui.js): Mochi listens in his own small island (the pill above); with the chat
  // already open he listens right there. Pressed again = that was it (it used to start a second recording).
  window.__mauChatTalk = () => {
    if (currentView === 'chat' && mode === 'expanded' && !pill) { holdUntil = performance.now() + 30000; if (listening) stopListening(); else listen(); return; }
    if (pill?.stage === 'listen' && rec) { heardIt(); return; }
    if (pill || hearText || listening) return; // still busy with what you said
    if (mode === 'expanded') setMode('compact', false);
    pillTo('listen'); listen({ inPill: true });
  };

  function loop() {
    const show = currentView === 'chat' && mode === 'expanded';
    const display = show ? 'block' : 'none'; if (root.style.display !== display) root.style.display = display;
    if (show) {
      window.__mauPlaceOnStage(root, contentRect()); // the whole block is Mochi's
      if (waiting || listening || voice || performance.now() < holdUntil) leaveStartedAt = null; // the island does not fold away mid-conversation
      if (listening && !rec) heardSoFar(); // (Windows' voice typing only)
      if (!visible) { opening = true; render(); refreshAi(); refreshPlus(); } // (opened: at the newest message)
    } else if (visible && root.contains(document.activeElement)) { document.activeElement.blur(); projectInputFocused = false; }
    if (!show && ((listening && !pill) || (voice && !voice.free))) { if (!pill) { listening = false; stopRecording(); } hush(); } // the chat closed: quiet, and no more listening (not the shortcut's own island)
    if (voice) { // how loud Mochi is right now (his eyes follow it)
      voice.an.getByteTimeDomainData(voice.data); let sum = 0;
      for (const x of voice.data) { const d = (x - 128) / 128; sum += d * d; }
      talkLevel += (Math.min(1, Math.sqrt(sum / voice.data.length) * 5) - talkLevel) * 0.45;
    } else talkLevel *= 0.8;
    visible = show;
    requestAnimationFrame(loop);
  }
  render();
  requestAnimationFrame(loop);
})();
