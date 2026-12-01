/**
 * Cloudflare Worker: YHPC 智谱 AI 代理
 *
 * 前端只请求本 Worker 的 /api/chat/completions，真实 Key 保存在
 * Worker 环境变量 ZHIPU_API_KEY 中，不会进入浏览器。
 *
 * 部署方式见同目录 README.md。
 */

const UPSTREAM = 'https://open.bigmodel.cn/api/paas/v4/chat/completions';
const PROXY_PATH = '/api/chat/completions';

// 允许的来源。在 Worker 环境变量中配置 ALLOWED_ORIGIN 才生效，
// 例如 https://xxx.github.io 或 https://yhpc.example.com。留空则允许任意来源。
function getAllowedOrigin(env) {
  return (env.ALLOWED_ORIGIN || '').trim();
}

function corsHeaders(request, env) {
  const origin = request.headers.get('Origin') || '';
  const configured = getAllowedOrigin(env);
  const allowed = !configured || configured === '*'
    ? origin || '*'
    : (origin === configured ? origin : '');
  const headers = {
    'Access-Control-Allow-Origin': allowed || 'null',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
  if (allowed) headers['Access-Control-Allow-Credentials'] = 'true';
  return headers;
}

function jsonResponse(body, status, request, env) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders(request, env),
    },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 健康检查：浏览器直接访问可确认 Worker 已生效
    if (url.pathname === '/api/healthz') {
      return jsonResponse({ status: 'ok', proxy: 'cloudflare-worker' }, 200, request, env);
    }

    if (url.pathname !== PROXY_PATH) {
      return jsonResponse({ error: { message: 'Not found' } }, 404, request, env);
    }

    // 浏览器跨域预检
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    }

    if (request.method !== 'POST') {
      return jsonResponse({ error: { message: 'Method not allowed. Use POST.' } }, 405, request, env);
    }

    const apiKey = (env.ZHIPU_API_KEY || '').trim();
    if (!apiKey) {
      return jsonResponse(
        { error: { message: '服务端未配置 ZHIPU_API_KEY，请在 Cloudflare Worker 环境变量中设置。' } },
        500,
        request,
        env
      );
    }

    let payload;
    try {
      payload = await request.json();
    } catch {
      return jsonResponse({ error: { message: 'Invalid JSON body' } }, 400, request, env);
    }

    try {
      const upstream = await fetch(UPSTREAM, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify(payload),
      });

      const responseHeaders = {
        'Content-Type': upstream.headers.get('Content-Type') || 'application/json; charset=utf-8',
        ...corsHeaders(request, env),
      };

      // 非 2xx 时把上游错误原文透传，方便前端显示具体原因
      if (!upstream.ok) {
        const text = await upstream.text();
        return new Response(text, { status: upstream.status, headers: responseHeaders });
      }

      return new Response(upstream.body, {
        status: upstream.status,
        headers: responseHeaders,
      });
    } catch (e) {
      return jsonResponse(
        { error: { message: `上游请求失败: ${e && e.message ? e.message : String(e)}` } },
        502,
        request,
        env
      );
    }
  },
};
