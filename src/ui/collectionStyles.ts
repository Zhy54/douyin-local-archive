// Shadow DOM keeps Douyin's global button and typography rules out of the panel.
export const panelStyles = `
:host{all:initial;position:fixed;right:16px;bottom:16px;z-index:2147483600;color-scheme:dark;color:#f7f7fa;font:14px/1.45 system-ui,"Microsoft YaHei",sans-serif}
*{box-sizing:border-box}
section,.launch{background:#1c1c23;border:1px solid #ffffff20;box-shadow:0 6px 28px #0006}
section{width:min(408px,calc(100vw - 32px));max-height:calc(100dvh - 32px);display:flex;flex-direction:column;gap:10px;border-radius:15px;padding:16px;overflow:auto;overscroll-behavior:contain}
section>*{flex:none}
header,.line,.actions,.range,.row,label{display:flex;align-items:center;gap:8px}
header,.line{justify-content:space-between;flex-wrap:wrap}
header{border-bottom:1px solid #ffffff18;padding-bottom:10px}
header>div{flex:1;min-width:0}
header small{letter-spacing:2px;color:#ff809c;font-weight:600}
strong{font-size:17px;display:block;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
button,input{font:inherit;color:inherit}
button{background:#33333d;border:1px solid transparent;padding:6px 11px;cursor:pointer;border-radius:7px;font-size:13px;font-weight:600;white-space:nowrap}
button:hover:not(:disabled){filter:brightness(1.18)}
button:disabled{opacity:.52;cursor:default}
button:focus-visible,a:focus-visible,input:focus-visible{outline:2px solid #ffa6ba;outline-offset:1px}
.launch{border-radius:20px;padding:8px 15px;background:#d91f4a;color:white}
.primary{background:#dd244e;color:white;padding:9px 13px;flex-grow:1;font-size:14px}
.accent{color:#ffb3c4;background:#542c3c}
a,.link{color:#ff91ab;font-size:13px;background:none;text-decoration:none;padding:0 3px}
a:hover,.link:hover{text-decoration:underline}
.actions{flex-wrap:wrap}
.range input{flex:1;min-width:0;background:#141418;border:1px solid #ffffff26;padding:6px 10px;border-radius:6px}
.rows{flex:1 1 auto;max-height:min(39dvh,360px);min-height:76px;overflow:auto;background:#16161c;border-radius:8px;overscroll-behavior:contain;scrollbar-width:thin}
.row{font-size:13px;min-height:40px;padding:8px 10px;gap:6px;border-top:1px solid #ffffff0e}
.row:first-child{border:none}
label{cursor:pointer}
label.row:hover{background:#ffffff0a}
input[type=checkbox]{accent-color:#ef365d;flex:none;width:16px;height:16px;margin:0}
.num{color:#b7b7c8;min-width:2ch;font-variant-numeric:tabular-nums}
.desc{min-width:0;flex:1;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
small,.hint,.ok,.warn{font-size:12px}
small.warn{display:block}
.hint{color:#bebecb;overflow-wrap:anywhere}
.ok{color:#6be4b4}
.warn{color:#ffc77a;overflow-wrap:anywhere}
.line b{font-size:14px}
.line span{font-size:12px;color:#c4c4d0}
.destination{display:grid;gap:5px;font-size:13px}
progress{width:100%;accent-color:#fb4167;height:8px}
@media(max-width:380px){section{padding:10px;gap:8px}.actions{gap:4px}button{padding:6px 8px}.row{padding:8px 6px}}
`
