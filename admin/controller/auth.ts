import type { AppContext } from '../../system/engine/router';
import { verifyPassword } from '../../system/library/crypto';
import { htmlRes, redirectRes } from '../../system/library/html';
import {
  clearLoginFailures, createSession, destroySession, getClientIpHash,
  getLoginLockRemaining, isHttpsRequest, issuePreAuthCsrf, recordLoginFailure,
  verifyPreAuthCsrf, verifySessionCsrf,
} from '../../system/library/session';
import { recordAdminLogin } from '../model/analytics';
import { countAdmins, createAdmin, findAdminByUsername } from '../model/auth';
import { renderLoginPage, renderSetupPage } from '../view/auth';

const NO_STORE = { 'Cache-Control': 'no-store, no-cache, must-revalidate, private' };

export async function setupGet(ctx: AppContext): Promise<Response> {
  if ((await countAdmins(ctx.env.DB)) > 0) return redirectRes('/admin/login');
  const { token, cookie } = issuePreAuthCsrf(isHttpsRequest(ctx.req), ctx.req);
  return htmlRes(renderSetupPage(token), 200, { ...NO_STORE, 'Set-Cookie': cookie });
}

export async function setupPost(ctx: AppContext): Promise<Response> {
  if ((await countAdmins(ctx.env.DB)) > 0) return redirectRes('/admin/login');
  const https = isHttpsRequest(ctx.req);
  const nextCsrf = issuePreAuthCsrf(https, ctx.req);
  const fd = await ctx.req.formData().catch(() => null);
  if (!fd) {
    return htmlRes(renderSetupPage(nextCsrf.token, 'درخواست نامعتبر است.'), 400, { ...NO_STORE, 'Set-Cookie': nextCsrf.cookie });
  }

  if (!verifyPreAuthCsrf(ctx.req, fd.get('csrf_token'))) {
    const fresh = issuePreAuthCsrf(https);
    return htmlRes(renderSetupPage(fresh.token, 'نشست امنیتی منقضی شده بود؛ لطفاً دوباره تلاش کنید.'), 403, { ...NO_STORE, 'Set-Cookie': fresh.cookie });
  }

  const username = String(fd.get('username') ?? '').trim();
  const password = String(fd.get('password') ?? '');
  const fullName = String(fd.get('full_name') ?? '').trim();
  const jobTitle = String(fd.get('job_title') ?? '').trim();

  if (!/^[a-zA-Z0-9_]{3,30}$/.test(username)) {
    return htmlRes(renderSetupPage(nextCsrf.token, 'نام کاربری باید ۳ تا ۳۰ کاراکتر انگلیسی یا عدد باشد.'), 400, { ...NO_STORE, 'Set-Cookie': nextCsrf.cookie });
  }
  if (password.length < 8) {
    return htmlRes(renderSetupPage(nextCsrf.token, 'رمز عبور باید حداقل ۸ کاراکتر باشد.'), 400, { ...NO_STORE, 'Set-Cookie': nextCsrf.cookie });
  }

  await createAdmin(ctx.env.DB, username, password, fullName, jobTitle);
  return redirectRes('/admin/login?setup=1');
}

export async function loginGet(ctx: AppContext): Promise<Response> {
  if ((await countAdmins(ctx.env.DB)) === 0) return redirectRes('/admin/setup');
  if (ctx.session) return redirectRes('/admin/dashboard');
  const { token, cookie } = issuePreAuthCsrf(isHttpsRequest(ctx.req), ctx.req);
  const info = ctx.url.searchParams.get('setup') ? 'حساب مدیر با موفقیت ساخته شد. اکنون وارد شوید.' : '';
  return htmlRes(renderLoginPage(token, '', info), 200, { ...NO_STORE, 'Set-Cookie': cookie });
}

export async function loginPost(ctx: AppContext): Promise<Response> {
  if ((await countAdmins(ctx.env.DB)) === 0) return redirectRes('/admin/setup');
  const https = isHttpsRequest(ctx.req);
  const ipHash = await getClientIpHash(ctx.req);
  const lockSec = await getLoginLockRemaining(ctx.env.DB, ipHash);
  const nextCsrf = issuePreAuthCsrf(https, ctx.req);

  if (lockSec > 0) {
    return htmlRes(renderLoginPage(nextCsrf.token, `تعداد تلاش‌های ناموفق زیاد بود. لطفاً ${lockSec} ثانیه صبر کنید.`), 429, { ...NO_STORE, 'Set-Cookie': nextCsrf.cookie });
  }

  const fd = await ctx.req.formData().catch(() => null);
  if (!fd || !verifyPreAuthCsrf(ctx.req, fd.get('csrf_token'))) {
    const fresh = issuePreAuthCsrf(https);
    return htmlRes(renderLoginPage(fresh.token, 'توکن امنیتی نامعتبر است. لطفاً یک بار دیگر وارد شوید.'), 403, { ...NO_STORE, 'Set-Cookie': fresh.cookie });
  }

  const username = String(fd.get('username') ?? '').trim();
  const password = String(fd.get('password') ?? '');
  const admin = await findAdminByUsername(ctx.env.DB, username);

  if (admin && (await verifyPassword(password, admin.password_hash))) {
    await clearLoginFailures(ctx.env.DB, ipHash);
    await recordAdminLogin(ctx.env.DB, admin.id, ctx.req);
    const { cookie } = await createSession(ctx.env.DB, admin.id, https);
    return redirectRes('/admin/dashboard', cookie);
  }

  await recordLoginFailure(ctx.env.DB, ipHash);
  return htmlRes(renderLoginPage(nextCsrf.token, 'نام کاربری یا رمز عبور اشتباه است.'), 401, { ...NO_STORE, 'Set-Cookie': nextCsrf.cookie });
}

export async function logoutPost(ctx: AppContext): Promise<Response> {
  if (ctx.session) {
    const fd = await ctx.req.formData().catch(() => null);
    if (!fd || !verifySessionCsrf(ctx.session, fd.get('csrf_token'))) return redirectRes('/admin/dashboard');
  }
  const cookie = await destroySession(ctx.env.DB, ctx.session?.id, isHttpsRequest(ctx.req));
  return redirectRes('/admin/login', cookie);
}