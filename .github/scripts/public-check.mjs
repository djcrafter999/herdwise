// Public check: spellings that the shared check, .github/privacy-check.mjs,
// lets through: a key or a private link with a letter right before it (as in
// "\\nsk-..."), a signed token whose second part isn't JSON, and an email
// address with a letter, digit, "-" or "_" right after it. Each rule here is
// wider than the shared one of the same kind.
// Run by .github/workflows/public-check.yml on every pull request, and by
// hand with `node .github/scripts/public-check.mjs`.
//
// A finding names the rule and the place. It never prints the text that
// matched.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 28 });

// Rules that are safe to publish. Each one is [name, pattern].
const builtIn = [
  ['cloud access key', /A[KS]IA[0-9A-Z]{16}/],
  ['API key', /sk-[A-Za-z0-9_-]{20,}|AIza[0-9A-Za-z_-]{35}|xox[baprs]-[A-Za-z0-9-]{10,}/],
  ['private key block', /-----BEGIN [A-Z ]*PRIVATE KEY/],
  ['signed web token', /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/],
  ['link to a private page', /claude\.ai\/(code\/(session|project)|artifact|chat|share|project)[\/_]/i],
  // Not zod@4.1.0-beta.rc or art@2x.png, which are no addresses.
  ['email address', /[A-Za-z0-9._%+-]+@(?!\d+\.\d|\d+x\.[a-z]+(?![a-z.])|users\.noreply\.github\.com|github\.com|anthropic\.com|example\.(com|org))[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/],
];

// Generated text that the built-in rules would misread.
const generated = new Set(['package-lock.json']);
const binary = /\.(png|gif|jpe?g|webp|ogg|mp3|wav|ico|woff2?|ttf|db|zip)$/i;

const findings = [];
function scan(text, place, rules) {
  const lines = text.split('\n');
  for (const [name, pattern] of rules) {
    for (let n = 0; n < lines.length; n++) {
      if (pattern.test(lines[n])) findings.push(`${name}: ${place}${lines.length > 1 ? `, line ${n + 1}` : ''}`);
    }
  }
}
// 1. Every tracked file, and its path. A path that matches a rule
// is named by its number in `git ls-files`, not by its text.
git('ls-files', '-z').split('\0').filter(Boolean).forEach((file, i) => {
  const before = findings.length;
  scan(file, `file path number ${i + 1} in git ls-files`, builtIn);
  const place = findings.length > before ? `file number ${i + 1} in git ls-files` : file;
  if (binary.test(file)) return;
  let text;
  try { text = readFileSync(file, 'utf8'); } catch { return; }
  if (!generated.has(file)) scan(text, place, builtIn);
});

// The pull request comes from the event file, not from `env:` in the workflow:
// Actions prints every `env:` value in the log, and logs are public.
const pull = process.env.GITHUB_EVENT_PATH
  ? JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')).pull_request : undefined;

// 2. The commits of the pull request: message and every line
// they add, so text that a later commit removes is still found.
const base = pull?.base.sha ?? process.env.BASE_SHA, head = pull?.head.sha ?? 'HEAD';
if (base) {
  const log = git('log', '--format=%H%x1f%B%x1e', `${base}..${head}`);
  for (const entry of log.split('\x1e').map((s) => s.trim()).filter(Boolean)) {
    const [sha, message] = entry.split('\x1f');
    const where = `commit ${sha.slice(0, 7)}`;
    scan(message, `${where}, message`, builtIn);
    let file = '', inHunk = false;
    for (const line of git('show', '--format=', '--unified=0', '--no-ext-diff', '--no-color', sha).split('\n')) {
      if (line.startsWith('diff --git ')) { file = ''; inHunk = false; }
      else if (line.startsWith('@@')) inHunk = true;
      else if (!inHunk && /^(\+\+\+ b\/|rename to )/.test(line)) {
        file = line.replace(/^(\+\+\+ b\/|rename to )/, '').trim();
        scan(file, `${where}, a file path`, builtIn);
      } else if (inHunk && line.startsWith('+')) {
        if (!generated.has(file)) scan(line.slice(1), `${where}, an added line`, builtIn);
      }
    }
  }
}

// 3. The pull request's own text and its branch.
if (pull) {
  scan(pull.title, 'pull request title', builtIn);
  scan(pull.body ?? '', 'pull request description', builtIn);
  scan(pull.head.ref, 'branch name', builtIn);
}

if (findings.length) {
  console.log(`Public check failed: ${findings.length} finding(s). The matched text is not shown.`);
  for (const f of [...new Set(findings)]) console.log(`- ${f}`);
  process.exit(1);
}
console.log(`Public check passed: ${builtIn.length} built-in rules.`);
