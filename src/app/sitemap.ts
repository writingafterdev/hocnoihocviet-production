import type { MetadataRoute } from 'next';
import { MACROS } from '@/content/macros';
import { PROMPTS } from '@/content/prompts';

/** The pages a visitor without an account can open. Tài liệu B and C are Pro only, so only A is listed. */
export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ['/', '/tai-lieu', ...MACROS.filter((m) => m.section === 'A').map((m) => '/tai-lieu/' + m.code),
    '/prove', '/writing', '/copy', ...PROMPTS.map((p) => '/copy/' + p.id), '/vocab', '/pricing', '/terms', '/privacy', '/refund'];
  return pages.map((p) => ({ url: 'https://hocnoihocviet.com' + p }));
}
