/**
 * The upload counter. This runs first on every page, before any other script, and watches every way a page can send data:
 * fetch, XMLHttpRequest, beacons, WebSockets and forms. It adds up the bytes.
 */
export const UPLOAD_WATCH = `(function(){var w=window,s={sent:0,log:[]};w.__sent=s;function size(b){if(b==null)return 0;if(typeof b==='string')return new Blob([b]).size;if(b.size>=0)return b.size;if(b.byteLength>=0)return b.byteLength;if(w.FormData&&b instanceof FormData){var n=0;b.forEach(function(v){n+=size(v)});return n}if(w.URLSearchParams&&b instanceof URLSearchParams)return size(String(b));return 1}
function add(u,b,how){var n=size(b);if(!n)return;s.sent+=n;s.log.push({to:String(u).slice(0,120),bytes:n,how:how});w.dispatchEvent(new Event('sent'))}
var f=w.fetch;if(f)w.fetch=function(i,o){try{var u=i&&i.url||i,b=o&&o.body;if(!b&&i&&i.body)i.clone().blob().then(function(x){add(u,x,'fetch')});else add(u,b,'fetch')}catch(e){}return f.apply(this,arguments)};
var X=w.XMLHttpRequest&&XMLHttpRequest.prototype;if(X){var op=X.open,se=X.send;X.open=function(m,u){this.__to=u;return op.apply(this,arguments)};X.send=function(b){try{add(this.__to,b,'xhr')}catch(e){}return se.apply(this,arguments)}}
var sb=navigator.sendBeacon;if(sb)navigator.sendBeacon=function(u,b){try{add(u,b,'beacon')}catch(e){}return sb.apply(navigator,arguments)};
var W=w.WebSocket&&WebSocket.prototype;if(W){var ws=W.send;W.send=function(b){try{add(this.url,b,'socket')}catch(e){}return ws.apply(this,arguments)}}
document.addEventListener('submit',function(e){try{var t=e.target;add(t.action,new FormData(t),'form')}catch(x){}},true)})()`;
export type Sent = { sent: number; log: { to: string; bytes: number; how: string }[] };
declare global { interface Window { __sent?: Sent } }
