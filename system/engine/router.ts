import type { Env, SessionData } from '../types';

export interface AppContext {
  env: Env;
  req: Request;
  url: URL;
  session: SessionData | null;
  params: Record<string, string>;
}

export type Handler = (ctx: AppContext) => Promise<Response> | Response;

interface Route {
  method: string;
  pattern: string;
  handler: Handler;
}

export class Router {
  private routes: Route[] = [];

  on(method: string, pattern: string, handler: Handler): this {
    this.routes.push({ method: method.toUpperCase(), pattern, handler });
    return this;
  }

  get = (pattern: string, handler: Handler): this => this.on('GET', pattern, handler);
  post = (pattern: string, handler: Handler): this => this.on('POST', pattern, handler);

  match(method: string, pathname: string): { handler: Handler; params: Record<string, string> } | null {
    const m = method.toUpperCase();
    for (const r of this.routes) {
      if (r.method !== m && !(m === 'HEAD' && r.method === 'GET')) continue;
      const params: Record<string, string> = {};
      const rParts = r.pattern.split('/').filter(Boolean);
      const pParts = pathname.split('/').filter(Boolean);
      if (rParts.length !== pParts.length) continue;
      let ok = true;
      for (let i = 0; i < rParts.length; i++) {
        const rp = rParts[i]!;
        const pp = pParts[i]!;
        if (rp.startsWith(':')) params[rp.slice(1)] = decodeURIComponent(pp);
        else if (rp !== pp) { ok = false; break; }
      }
      if (ok) return { handler: r.handler, params };
    }
    return null;
  }
}