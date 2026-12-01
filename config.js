// GitHub Pages 版本的 AI 代理地址配置
// 部署 Cloudflare Worker 后，把 WORKER_URL 改成你的 Worker 地址（不要带末尾斜杠）。
// 例如：window.YHPC_API_BASE = "https://yhpc-proxy.<你的账号>.workers.dev";
//
// 留空则请求同源相对路径 /api/chat/completions（GitHub Pages 上会 404，
// 因为静态站点无法运行后端），所以 GitHub Pages 版本必须填写 Worker 地址。
window.YHPC_API_BASE = "https://yhpc-glm-proxy.congw726.workers.dev";
