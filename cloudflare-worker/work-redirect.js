/**
 * linxuhan-work —— work.linxuhan.com 到主站的跳转 Worker
 *
 * 旧 work.linxuhan.top 只是一个指向主站的别名；旧域名不再续费，
 * 新域名下用 work.linxuhan.com 承接同样的行为：
 * 301 到 https://www.linxuhan.com，并保留路径和查询参数。
 *
 * 部署：新建 Worker（建议名 linxuhan-work），粘贴本文件，
 * 再在 Settings → Domains & Routes 里绑定 work.linxuhan.com。
 */

const TARGET_ORIGIN = 'https://www.linxuhan.com';

export default {
  async fetch(request) {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method Not Allowed', {
        status: 405,
        headers: {
          'Allow': 'GET, HEAD',
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      });
    }

    const url = new URL(request.url);
    const target = new URL(TARGET_ORIGIN);
    target.pathname = url.pathname;
    target.search = url.search;

    return Response.redirect(target.toString(), 301);
  },
};
