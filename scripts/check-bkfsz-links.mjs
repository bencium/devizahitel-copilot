#!/usr/bin/env node
const LINKS = [
  'https://bankikarosult.hu/wp-content/uploads/2026/02/Tisztelt-Hitelezo-nyomtatvany.pdf',
  'https://bankikarosult.hu/wp-content/uploads/2026/02/Tisztelt-Engedmenyes-nyomtatvany.pdf',
];

let failed = false;
for (const url of LINKS) {
  try {
    const res = await fetch(url, { method: 'HEAD', redirect: 'follow' });
    const status = res.status;
    console.log(`[${status}] ${url}`);
    if (status < 200 || status >= 400) {
      failed = true;
    }
  } catch (err) {
    console.error(`[ERROR] ${url}: ${err instanceof Error ? err.message : String(err)}`);
    failed = true;
  }
}

if (failed) {
  process.exit(1);
}
