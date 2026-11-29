import { e } from '../../system/library/html';
import { renderLayout } from '../../system/library/layout';
import { adminLang } from '../language/fa';

export function renderLoginPage(csrf: string, error = '', info = ''): string {
  const a = adminLang.auth;
  const content = `
  <main class="auth-card card">
    <h1>${a.loginHeading}</h1>
    ${info ? `<div class="alert alert-success">${e(info)}</div>` : ''}
    ${error ? `<div class="alert alert-error">${e(error)}</div>` : ''}
    <form method="post" action="/admin/login" class="stack">
      <input type="hidden" name="csrf_token" value="${e(csrf)}">
      <label>${a.username} <input type="text" name="username" required dir="ltr" autocomplete="username"></label>
      <label>${a.password}
        <div class="password-input-wrap">
          <input type="password" name="password" id="loginPassword" required dir="ltr" autocomplete="current-password">
          <button type="button" class="btn-toggle-pwd" data-target="loginPassword" aria-label="نمایش یا پنهان‌سازی رمز" title="نمایش رمز">👁</button>
        </div>
      </label>
      <button type="submit" class="btn btn-primary">${a.loginBtn}</button>
    </form>
    <a class="back-link" href="/">${a.backHome}</a>
  </main>`;
  return renderLayout({ title: a.loginTitle, bodyClass: 'auth-page', withDialog: false, content });
}

export function renderSetupPage(csrf: string, error = ''): string {
  const a = adminLang.auth;
  const content = `
  <main class="auth-card card">
    <h1>${a.setupHeading}</h1>
    <p class="muted">${a.setupSubtitle}</p>
    ${error ? `<div class="alert alert-error">${e(error)}</div>` : ''}
    <form method="post" action="/admin/setup" class="stack">
      <input type="hidden" name="csrf_token" value="${e(csrf)}">
      <label>${a.fullName} <input type="text" name="full_name" required placeholder="${a.fullNamePh}"></label>
      <label>${a.jobTitle} <input type="text" name="job_title" required placeholder="${a.jobTitlePh}"></label>
      <label>${a.usernameEn} <input type="text" name="username" required pattern="[a-zA-Z0-9_]{3,30}" dir="ltr"></label>
      <label>${a.passwordMin}
        <div class="password-input-wrap">
          <input type="password" name="password" id="setupPassword" required minlength="8" dir="ltr">
          <button type="button" class="btn-toggle-pwd" data-target="setupPassword" aria-label="نمایش یا پنهان‌سازی رمز" title="نمایش رمز">👁</button>
        </div>
      </label>
      <button type="submit" class="btn btn-primary">${a.setupBtn}</button>
    </form>
  </main>`;
  return renderLayout({ title: a.setupTitle, bodyClass: 'auth-page', withDialog: false, content });
}