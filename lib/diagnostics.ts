// Only bounded categories and route templates may enter operational logs.
export function diagnosticRoute(path: string) {
  const clean=path.split(/[?#]/,1)[0];
  if (/^\/(results|analysis|leaderboard)\/[^/]+$/.test(clean)) return clean.replace(/\/[^/]+$/, '/[id]');
  if (/^\/exam\/take\/[^/]+$/.test(clean)) return '/exam/take/[id]';
  if (/^\/api\/attempts\/[^/]+\/race$/.test(clean)) return '/api/attempts/[id]/race';
  if (['/','/login','/register','/forgot-password','/reset-password','/exams','/dashboard','/planner','/notebook','/calendar','/admin','/admin/question-banks','/admin/heatmaps','/account/security','/api/search','/api/auth/login','/api/diagnostics/vitals'].includes(clean)) return clean;
  if (/^\/(snap|xat)-(mock-test|exam-pattern|syllabus)$/.test(clean)) return clean;
  if (/^\/tests\/[a-z0-9-]+$/.test(clean)) return '/tests/[slug]';
  return '/[other]';
}
export function diagnosticFailure(error: unknown) {
  const e=error as {name?:string;code?:string;digest?:string;message?:string}|null;
  const kind=e?.name==='TimeoutError'||e?.name==='AbortError'?'timeout':e?.code==='42501'?'access':e?.name==='TypeError'?'network':'application';
  const code=typeof e?.code==='string'&&/^[A-Z0-9_]{1,12}$/.test(e.code)?e.code:undefined;
  const reference=typeof e?.digest==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(e.digest)?e.digest:undefined;
  return {kind,...(code?{code}:{}),...(reference?{reference}:{})};
}
