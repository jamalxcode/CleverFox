// The identity key of a listing's site (decision 112): its host name, except on shared hosts, where the page path names
// the app (a Hugging Face Space, a GitHub repository, an App Store or Google Play or F-Droid listing). Used by the
// build's identity check, so two apps on huggingface.co or github.com are not taken for the same listing.
export const domainOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return null; } };
export const SHARED_SITE = { 'huggingface.co': 3, 'github.com': 2, 'gitlab.com': 2, 'codeberg.org': 2, 'f-droid.org': 3, 'play.google.com': 0, 'apps.apple.com': 0 };
export const siteKey = (u) => {
  const d = domainOf(u); if (!d || !(d in SHARED_SITE)) return d; const url = new URL(u);
  if (d === 'apps.apple.com') { const id = url.pathname.match(/\/id(\d+)/)?.[1]; return id ? `${d}/id${id}` : d; }
  if (d === 'play.google.com') { const id = url.searchParams.get('id'); return id ? `${d}/${id}` : d; }
  const parts = url.pathname.split('/').filter(Boolean).filter((p) => !/^(en|packages)$/.test(p)).slice(0, SHARED_SITE[d]).map((p) => p.toLowerCase());
  return parts.length ? `${d}/${parts.join('/')}` : d;
};
