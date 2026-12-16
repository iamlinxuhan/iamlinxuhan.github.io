# 下载加速 Worker 与 work 跳转部署指南

项目子页面里的下载按钮指向新域名：

```
https://dl.linxuhan.com/<项目>/<tag>/<文件名>
```

例如：

```
https://dl.linxuhan.com/NCM-Studio/v4.8.2/ncm-studio-windows-x86_64-setup.exe
https://dl.linxuhan.com/GomokuAI/v4.6.0/GomokuAI_Windows_amd_x86_64_setup.exe
```

旧地址 `https://dl.linxuhan.top/...` 保留同一个 Worker 的自定义域名，Worker 会把它
301 到 `dl.linxuhan.com`（路径和查询参数不变）。旧域名到期后旧地址失效，所以新页面、
新版本客户端都改用 `dl.linxuhan.com`。

`dl.linxuhan.com` 由 Cloudflare Worker `linxuhan-dl` 转发到 GitHub Release，并把文件
缓存在 Cloudflare 边缘节点。Worker 只放行 `GomokuAI` 和 `NCM-Studio` 两个仓库、
只接受符合规则的文件名，不保存任何密钥。

---

## 一、创建或更新下载 Worker `linxuhan-dl`

> **Workers & Pages 在「账户」层级，不在某个域名的侧边栏里。**
> 直接打开：<https://dash.cloudflare.com/?to=/:account/workers-and-pages>

如果是第一次创建：

1. **Create application** → **Create Worker**，名称填 `linxuhan-dl`，点 **Deploy**。
2. 点 **Edit code**，清空默认代码，粘贴本目录 [`worker.js`](worker.js) 的全部内容。
3. 点 **Deploy**。

如果 `linxuhan-dl` 已经存在：进入它的 **Edit code**，同样替换成最新的
[`worker.js`](worker.js)，但**先完成下一节的新域名绑定再 Deploy**（顺序见下）。

## 二、绑定下载域名

在同一个 Worker `linxuhan-dl` 的 **Settings → Domains & Routes** 里操作。

### 1. 先绑定主域名 `dl.linxuhan.com`

**方法 A：自定义域名（推荐）**

1. 点 **Add → Custom Domain**，填 `dl.linxuhan.com`，确认。
2. Cloudflare 会自动在 `linxuhan.com` 区域建代理 DNS 记录并签发证书，状态变成 **Active** 即可。

**方法 B：路由**

1. 在 `linxuhan.com` 区域给 `dl` 建一条代理 DNS 占位记录（例如 `AAAA dl 100::`）。
2. Worker → **Settings → Domains & Routes → Add → Route**，区域选 `linxuhan.com`，
   路由填 `dl.linxuhan.com/*`（结尾 `/*` 不能少）。

### 2. 保留旧域名 `dl.linxuhan.top`

旧客户端和外部旧链接仍会访问它，**不要解绑**。如果之前已经绑定，保持现状；
如果没有，按同样方式在 `linxuhan.top` 区域绑定 `dl.linxuhan.top`（Custom Domain 或
Route `dl.linxuhan.top/*`）。

### 3. 顺序很重要

1. 先只绑定 `dl.linxuhan.com`，确认 `https://dl.linxuhan.com/...` 能下载（此时 Worker
   还是旧代码，两个域名都能正常返回 200）。
2. 再把更新后的 [`worker.js`](worker.js) 部署上去。新代码会让 `dl.linxuhan.top` 的请求
   301 到 `dl.linxuhan.com`，`dl.linxuhan.com` 正常服务。
3. 验证两个地址（见第四节）。

> 不要在 `dl.linxuhan.com` 还没绑定时先部署新代码，否则旧地址会被 301 到一个还不存在
> 的新域名，下载会临时 404。

## 三、新建 work 跳转 Worker `linxuhan-work`

旧 `work.linxuhan.top` 只是一个指向主站的别名。旧域名不续费，用新域名承接同样的行为。

1. **Workers & Pages → Create Worker**，名称填 `linxuhan-work`，Deploy。
2. **Edit code**，粘贴本目录 [`work-redirect.js`](work-redirect.js) 的全部内容，Deploy。
3. Worker 的 **Settings → Domains & Routes → Add → Custom Domain**，填
   `work.linxuhan.com`，确认。Cloudflare 会自动建 DNS 记录并签发证书。
4. 验证：

```bash
curl -sI https://work.linxuhan.com/ | grep -iE '^HTTP|^location'
# 期望 301，location: https://www.linxuhan.com/

curl -sI https://work.linxuhan.com/NCM-Studio/?a=1 | grep -iE '^HTTP|^location'
# 期望 301，location: https://www.linxuhan.com/NCM-Studio/?a=1

curl -sI https://work.linxuhan.com/ | head -1
```

行为：保留路径和查询参数，301 到 `https://www.linxuhan.com`。

> 也可以不用 Worker，改用 Cloudflare Redirect Rule（区域 `linxuhan.com`）：
> 匹配 `http.host eq "work.linxuhan.com"`，动态目标
> `concat("https://www.linxuhan.com", http.request.uri.path)`，状态 301，勾选保留查询串，
> 并为 `work` 建一条代理 DNS 占位记录。`work-redirect.js` 只是把这件事写成了代码。

## 四、验证下载域名

```bash
# 新域名：正常返回 200
curl -I https://dl.linxuhan.com/NCM-Studio/v4.8.2/ncm-studio-windows-x86_64-setup.exe

# 旧域名：301 到新域名，路径保持不变
curl -I https://dl.linxuhan.top/NCM-Studio/v4.8.2/ncm-studio-windows-x86_64-setup.exe
```

新域名预期看到 `HTTP/2 200` 和：

```
content-disposition: attachment; filename="ncm-studio-windows-x86_64-setup.exe"
```

旧域名预期看到 `HTTP/2 301` 与 `location: https://dl.linxuhan.com/...`。

再用小文件验证缓存（`SHA256SUMS` 只有几百字节）：

```bash
curl -sD - -o /dev/null https://dl.linxuhan.com/NCM-Studio/v4.8.2/SHA256SUMS
```

第一次或换边缘节点时看到 `x-download-cache: MISS`；同一节点再执行一次应变成 `HIT`：

```
cache-control: public, max-age=31536000, immutable
x-download-cache: HIT
```

断点续传测试（只取前 1024 字节）：

```bash
curl -L -r 0-1023 -o /tmp/part.bin \
  https://dl.linxuhan.com/NCM-Studio/v4.8.2/ncm-studio-linux-x86_64.AppImage
ls -l /tmp/part.bin   # 应该是 1024 字节
```

## 五、缓存的几条规则

- 下载文件按 **tag** 区分，同一个 tag 的文件不会变，所以缓存一年是安全的。
- 缓存键不含查询参数；页面链接不需要加 `?v=`。
- Range 请求（断点续传）直接回源，不写缓存，因此不会把残缺片段缓存下来。
- Cloudflare 免费计划的单文件缓存上限是 512 MB，本项目的安装包都远小于这个数。
- 发布新版本后，页面里的 tag 会变成新版本，新文件自动走新的缓存键。旧缓存到期后自动清理，不需要手动操作。
- 如果确实需要立刻清掉某个文件：Cloudflare 控制台 → **Caching** → **Cache Purge** → 按完整 URL 清除。

## 六、更新页面里的版本

发新版后需要改两处：

1. `NCM-Studio/index.html` 或 `GomokuAI/index.html`：
   - 页首的 `<span class="version">vX.Y.Z</span>`；
   - 下载区的「最新版本 · vX.Y.Z」；
   - 每个下载链接中的 `/vX.Y.Z/`；
   - `SHA256SUMS` 链接（仅 NCM-Studio）。
2. `readmes/NCM-Studio.md`、`readmes/GomokuAI.md`：
   重新从项目仓库复制一份中文 README，保持页面内容与仓库一致。
   徽章已经改成本地 SVG，放在 `readmes/assets/<项目>/assets/badges/`；
   NCM-Studio 的截图放在 `readmes/assets/NCM-Studio/docs/screenshots/`，
   README 若有新截图，记得一并复制过来。

## 七、常见问题

| 现象 | 原因与处理 |
| --- | --- |
| `404 未知的项目或文件名` | 项目名只能是 `GomokuAI` / `NCM-Studio`；文件名只能包含字母、数字、`.`、`_`、`+`、`-` |
| `404 上游返回 404` | tag 或文件名写错，或 Release 还没发布；到 GitHub Releases 页面核对 |
| 自定义域名一直 `Pending` | DNS 记录冲突，或证书签发需要几分钟；检查 **DNS → Records** |
| 下载速度仍然很慢 | 第一次是回源 GitHub；再试一次，响应头里看 `x-download-cache` 是否为 `HIT` |
| `curl` 返回 `522` | 回源超时，通常是 GitHub 暂时不可达；稍后重试 |
| 浏览器下载的是网页而不是文件 | 检查 URL 是否指向了 GitHub 的 release 页面而不是具体资产文件名 |
| 旧 `dl.linxuhan.top` 301 后 404 | `dl.linxuhan.com` 还没绑定到 Worker，先完成第二节再部署新 Worker 代码 |

## 八、可选：用 Wrangler 部署

不想在网页编辑器里粘贴，也可以用命令行：

```bash
npm install -g wrangler
wrangler login
wrangler deploy cloudflare-worker/worker.js --name linxuhan-dl
wrangler deploy cloudflare-worker/work-redirect.js --name linxuhan-work
```

自定义域名仍然在控制台的 **Settings → Domains & Routes** 里添加。
