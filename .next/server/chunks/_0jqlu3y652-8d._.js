module.exports=[444410,e=>{"use strict";var t=e.i(704600),r=e.i(348795);async function n(e){let n=new URL(e.url).origin,s=(0,t.f)(),a=s.map(e=>`  | ${JSON.stringify(e.name)}`).join("\n"),i=s.map(e=>`  /** ${e.title}. ${e.description.replace(/\*\//g,"* /").replace(/\n/g," ")} Needs ${e.scope}. */
  ${JSON.stringify(e.name)}: Record<string, unknown>;`).join("\n");return new Response(`/**
 * Max API client (generated ${new Date().toISOString().slice(0,10)} from ${n}). No dependencies; works in Node 18+, Deno, Bun and browsers.
 *
 *   const max = new Max({ token: process.env.MAX_TOKEN! });
 *   const { page } = await max.call("pages.create", { title: "Hello" });
 *
 * Reference: ${n}/docs/api-reference \xb7 OpenAPI: ${n}/api/v1/openapi.json
 */

export type Operation =
${a};

export interface OperationArgs {
${i}
}

export type Scope = ${Object.keys(r.SCOPES).map(e=>JSON.stringify(e)).join(" | ")};
export type WebhookEvent = ${[...r.EVENTS,"test.ping"].map(e=>JSON.stringify(e)).join(" | ")};

export class MaxError extends Error {
  constructor(public code: string, message: string, public status: number, public details?: unknown) {
    super(message);
  }
}

export interface Tokens {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
  token_type: "bearer";
  workspace: string | null;
  scopes: Scope[];
}

export class Max {
  readonly baseUrl: string;
  private token: string;
  /** Called with new tokens after an automatic refresh, so you can store them. */
  onTokens?: (t: Tokens) => void;
  private refresh?: { clientId: string; clientSecret?: string; refreshToken: string };

  constructor(opts: { token: string; baseUrl?: string; refresh?: { clientId: string; clientSecret?: string; refreshToken: string }; onTokens?: (t: Tokens) => void }) {
    this.token = opts.token;
    this.baseUrl = (opts.baseUrl ?? ${JSON.stringify(n)}).replace(/\\/$/, "");
    this.refresh = opts.refresh;
    this.onTokens = opts.onTokens;
  }

  /** Runs one operation. Refreshes an expired OAuth token once, if refresh details were given. */
  async call<T = any>(op: Operation, args: OperationArgs[typeof op] = {}, retry = true): Promise<T> {
    const res = await fetch(\`$\{this.baseUrl}/api/v1/ops\`, { method: "POST", headers: { Authorization: \`Bearer $\{this.token}\`, "Content-Type": "application/json" }, body: JSON.stringify({ op, args }) });
    const json = (await res.json().catch(() => ({}))) as { result?: T; error?: { code: string; message: string; details?: unknown } };
    if (res.status === 401 && retry && this.refresh) {
      const t = await Max.refresh({ baseUrl: this.baseUrl, ...this.refresh });
      this.token = t.access_token;
      if (t.refresh_token) this.refresh = { ...this.refresh, refreshToken: t.refresh_token };
      this.onTokens?.(t);
      return this.call<T>(op, args, false);
    }
    if (!res.ok || json.error) throw new MaxError(json.error?.code ?? "INTERNAL", json.error?.message ?? \`HTTP $\{res.status}\`, res.status, json.error?.details);
    return json.result as T;
  }

  /** The address to send someone to, to connect your app. With no clientSecret on your side, use PKCE (pkce()). */
  static authorizeUrl(opts: { clientId: string; redirectUri: string; state: string; codeChallenge?: string; baseUrl?: string }) {
    const u = new URL(\`$\{(opts.baseUrl ?? ${JSON.stringify(n)}).replace(/\\/$/, "")}/apps/$\{opts.clientId}\`);
    u.searchParams.set("redirect_uri", opts.redirectUri);
    u.searchParams.set("state", opts.state);
    if (opts.codeChallenge) {
      u.searchParams.set("code_challenge", opts.codeChallenge);
      u.searchParams.set("code_challenge_method", "S256");
    }
    return u.toString();
  }

  /** A PKCE verifier (keep it) and challenge (send it in authorizeUrl). */
  static async pkce() {
    const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/, "");
    const verifier = b64(crypto.getRandomValues(new Uint8Array(48)));
    const challenge = b64(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
    return { verifier, challenge };
  }

  static async exchangeCode(opts: { clientId: string; clientSecret?: string; code: string; redirectUri: string; codeVerifier?: string; baseUrl?: string }): Promise<Tokens> {
    return token(opts.baseUrl, { grant_type: "authorization_code", client_id: opts.clientId, client_secret: opts.clientSecret, code: opts.code, redirect_uri: opts.redirectUri, code_verifier: opts.codeVerifier });
  }

  /** Access tokens last an hour. Each refresh token works once: store the new one. */
  static async refresh(opts: { clientId: string; clientSecret?: string; refreshToken: string; baseUrl?: string }): Promise<Tokens> {
    return token(opts.baseUrl, { grant_type: "refresh_token", client_id: opts.clientId, client_secret: opts.clientSecret, refresh_token: opts.refreshToken });
  }

  /**
   * Checks a webhook's Max-Signature header ("t=<seconds>,v1=<hex>") against the raw body.
   * Rejects signatures older than \`toleranceSeconds\` (default 5 minutes) to stop replays.
   */
  static async verifyWebhook(rawBody: string, header: string | null, signingSecret: string, toleranceSeconds = 300): Promise<boolean> {
    const m = /^t=(\\d+),v1=([a-f0-9]{64})$/.exec(header ?? "");
    if (!m || Math.abs(Date.now() / 1000 - Number(m[1])) > toleranceSeconds) return false;
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(signingSecret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const sig = Array.from(new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(\`$\{m[1]}.$\{rawBody}\`))), (b) => b.toString(16).padStart(2, "0")).join("");
    let diff = 0;
    for (let i = 0; i < sig.length; i++) diff |= sig.charCodeAt(i) ^ m[2].charCodeAt(i);
    return diff === 0;
  }
}

async function token(baseUrl: string | undefined, form: Record<string, string | undefined>): Promise<Tokens> {
  const body = new URLSearchParams(Object.entries(form).filter((e): e is [string, string] => !!e[1]));
  const res = await fetch(\`$\{(baseUrl ?? ${JSON.stringify(n)}).replace(/\\/$/, "")}/api/v1/oauth/token\`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body });
  const json = await res.json();
  if (!res.ok) throw new MaxError(json.error ?? "invalid_grant", json.error_description ?? "Max refused the token request.", res.status);
  return json as Tokens;
}
`,{headers:{"Content-Type":"text/plain; charset=utf-8","Content-Disposition":'inline; filename="max.ts"',"Cache-Control":"public, max-age=300"}})}e.s(["GET",0,n,"dynamic",0,"force-dynamic"])},831942,e=>{"use strict";var t=e.i(309090),r=e.i(481528),n=e.i(22182),s=e.i(845811),a=e.i(488418),i=e.i(513453),o=e.i(528317),c=e.i(342186),l=e.i(534480),d=e.i(167987),u=e.i(878159),p=e.i(105868),h=e.i(500947),f=e.i(768933),g=e.i(298456),m=e.i(193695),w=e.i(96454);e.i(789950);var y=e.i(460360);let k=new t.AppRouteRouteModule({definition:{kind:r.f.APP_ROUTE,page:"/api/v1/sdk.ts/route",pathname:"/api/v1/sdk.ts",filename:"route",bundlePath:""},distDir:".next",relativeProjectDir:"",resolvedPagePath:"[project]/app/api/v1/sdk.ts/route.ts",nextConfigOutput:"standalone",userland:()=>e.r(444410),...{}}),{workAsyncStorage:b,workUnitAsyncStorage:v,serverHooks:x}=k;async function T(e,t,r){r.requestMeta&&(0,s.R)(e,r.requestMeta),k.isDev&&(0,s.i)(e,"devRequestTimingInternalsEnd",process.hrtime.bigint());let n="/api/v1/sdk.ts/route";n=n.replace(/\/index$/,"")||"/";let{instrumentation:i}=await k.ensureInstrumentation(e,{deferSpans:!0});return k.traceRequest(e,{tracer:(0,a.v)(),spanName:`${e.method||"GET"} ${n}`,httpTarget:e.url,instrumentation:i},(s,a)=>S(e,t,r,n,!1,s,a))}async function S(e,t,n,b,v,x,T){let S=await k.prepare(e,t,{srcPage:b,multiZoneDraftMode:v});if(!S)return t.statusCode=400,t.end("Bad Request"),null==n.waitUntil||n.waitUntil.call(n,Promise.resolve()),null;let{buildId:R,deploymentId:C,params:E,nextConfig:U,parsedUrl:A,isDraftMode:P,prerenderManifest:O,routerServerContext:$,isOnDemandRevalidate:_,revalidateOnlyGenerated:j,resolvedPathname:N,clientReferenceManifest:M,serverActionsManifest:I,previewProps:H}=S,D=(0,o.f)(b),q=!!O.routes[N]&&(k.isDev||(0,w.f)(N,k.cacheOwner,O.routes[N])),L=!!(O.dynamicRoutes[D]||q),J=async()=>((null==$?void 0:$.render404)?await $.render404(e,t,A,!1):t.end("This page could not be found"),null);if(L&&!P){let e=O.dynamicRoutes[D];if(e&&!1===e.fallback&&!q){if(U.adapterPath)return await J();throw new m.NoFallbackError}}let B=null;!L||k.isDev||P||(B="/index"===(B=N)?"/":B),I&&M&&(0,i.f)({page:b,clientReferenceManifest:M,serverActionsManifest:I});let G=e.method||"GET",K=(0,a.v)(),V=!!(null==$?void 0:$.isWrappedByNextServer),W=!!(0,s.w)(e,"minimalMode"),z=(0,s.w)(e,"incrementalCache")||await k.getIncrementalCache(e,U,H,O,W);null==z||z.resetRequestCache(),globalThis.__incrementalCache=z;let F={params:E,previewProps:H,renderOpts:{experimental:{authInterrupts:!!U.experimental.authInterrupts,useCacheTimeout:U.experimental.useCacheTimeout,durableUseCacheEntries:!!U.experimental.durableUseCacheEntries},cacheComponents:!!U.cacheComponents,validationLevel:U.experimental.instantInsights.validationLevel,isDraftMode:P,incrementalCache:z,hmrRefreshHash:(0,s.w)(e,"hmrRefreshHash"),cacheLifeProfiles:U.cacheLife,staticPageGenerationTimeout:U.staticPageGenerationTimeout,waitUntil:n.waitUntil,onClose:e=>{t.on("close",e)},onAfterTaskError:void 0},sharedContext:{buildId:R,deploymentId:C}},Q=new c.x(e),X=new c.e(t),Y=l.k.fromNodeNextRequest(Q,(0,l.t)(t)),Z=async({previousCacheEntry:r})=>{try{if(!W&&_&&j&&!r)return t.statusCode=404,t.setHeader("x-nextjs-cache","REVALIDATED"),t.end("This page could not be found"),null;let s=null===B?await k.handle(Y,F):await k.prerender(Y,F);e.fetchMetrics=F.renderOpts.fetchMetrics;let a=F.renderOpts.pendingWaitUntil;a&&n.waitUntil&&(n.waitUntil(a),a=void 0);let i=F.renderOpts.collectedTags;if(!L)return await (0,p.f)(Q,X,s,a),null;{let e=await s.blob(),t=(0,h.S)(s.headers);i&&(t[g.M]=i),!t["content-type"]&&e.type&&(t["content-type"]=e.type);let r=void 0!==F.renderOpts.collectedRevalidate&&!(F.renderOpts.collectedRevalidate>=g.Q)&&F.renderOpts.collectedRevalidate,n=void 0===F.renderOpts.collectedExpire||F.renderOpts.collectedExpire>=g.Q?!1!==r&&r>0?U.expireTime:void 0:F.renderOpts.collectedExpire;return{value:{kind:y.x.APP_ROUTE,status:s.status,body:Buffer.from(await e.arrayBuffer()),headers:t},cacheControl:{revalidate:r,expire:n}}}}catch(t){throw(null==r?void 0:r.isStale)&&await k.onRequestError(e,t,{routerKind:"App Router",routePath:b,routeType:"route",revalidateReason:(0,u.f)({isStaticGeneration:null!==B,isOnDemandRevalidate:_})},!1,$),t}},ee=async s=>{try{var i,o;let s=await k.handleResponse({req:e,nextConfig:U,cacheKey:B,routeKind:r.f.APP_ROUTE,isFallback:!1,previewProps:H,prerenderManifest:O,isRoutePPREnabled:!1,isOnDemandRevalidate:_,revalidateOnlyGenerated:j,responseGenerator:Z,waitUntil:n.waitUntil,isMinimalMode:W});if(null!==s&&"error"in s)throw s.error;if(!L)return;if((null==s||null==(i=s.value)?void 0:i.kind)!==y.x.APP_ROUTE)throw Error(`Invariant: app-route received invalid cache entry ${null==s||null==(o=s.value)?void 0:o.kind}`);W||t.setHeader("x-nextjs-cache",_?"REVALIDATED":s.isMiss?"MISS":s.isStale?"STALE":"HIT"),P&&t.setHeader("Cache-Control","private, no-cache, no-store, max-age=0, must-revalidate");let a=(0,h.G)(s.value.headers);W&&L||a.delete(g.M),!s.cacheControl||t.getHeader("Cache-Control")||a.get("Cache-Control")||a.set("Cache-Control",(0,f.f)(s.cacheControl)),await (0,p.f)(Q,X,new Response(s.value.body,{headers:a,status:s.value.status||200}));return}catch(r){if(r instanceof m.NoFallbackError||await k.onRequestError(e,r,{routerKind:"App Router",routePath:D,routeType:"route",revalidateReason:(0,u.f)({isStaticGeneration:null!==B,isOnDemandRevalidate:_})},!1,$),L)throw r;if(t.headersSent){if(s){let e=r instanceof Error?r:Error("Unknown app route error");s.recordException(e),s.setStatus({code:a.J.ERROR,message:e.message}),s.setAttribute("error.type",e.name)}t.writableEnded||t.destroyed||t.end()}else await (0,p.f)(Q,X,new Response(null,{status:500}));return}finally{(()=>{if(!s)return;let e=t.statusCode;s.setAttributes({"http.status_code":e,"next.rsc":!1}),e&&e>=500&&(s.setStatus({code:a.J.ERROR}),s.setAttribute("error.type",e.toString()));let r=K.getRootSpanAttributes();if(!r)return;if(r.get("next.span_type")!==d.q.handleRequest)return console.warn(`Unexpected root span type '${r.get("next.span_type")}'. Please report this Next.js issue https://github.com/vercel/next.js`);let n=r.get("next.route")||D,i=`${G} ${n}`;s.setAttributes({"next.route":n,"http.route":n,"next.span_name":i}),s.updateName(i),T&&T!==s&&(T.setAttribute("http.route",n),T.updateName(i))})()}};V||void 0===e.url||null==x||x.setAttribute("http.target",e.url),await ee(x)}e.s(["handler",0,T,"patchFetch",0,function(){return(0,n.f)({workAsyncStorage:b,workUnitAsyncStorage:v})},"routeModule",0,k,"serverHooks",0,x,"workAsyncStorage",0,b,"workUnitAsyncStorage",0,v])}];

//# sourceMappingURL=_0jqlu3y652-8d._.js.map