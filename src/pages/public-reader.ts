import { sb } from '../supabase';
import { SITE } from '../strings';
import type { RouteContext, View } from '../types';
import { esc } from '../utils';
import { avatar } from './account';
import { notFoundPage } from './static';

/** Only opted-in public display fields are returned; private contact details stay private. */
export async function publicReaderPage({ params }: RouteContext): Promise<View> {
  const id = params[0] ?? '';
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return notFoundPage();
  const { data, error } = await sb.rpc('public_reader_profiles').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) return notFoundPage();
  const profile = data as { name: string; avatar_url: string; designation: string; about: string };
  const name = String(profile.name || 'পাঠক');
  const picture = String(profile.avatar_url || '');
  const designation = String(profile.designation || '');
  const about = String(profile.about || '');
  return {
    title: `${name} | ${SITE.name}`,
    description: about.slice(0, 180) || `${name} — ${designation || SITE.name}`,
    image: picture,
    html: `<section class="container container--narrow profile"><header class="profile__head">${avatar({ name, picture }, 'avatar--xl')}<div><h1 class="profile__name">${esc(name)}</h1>${designation ? `<p>${esc(designation)}</p>` : ''}</div></header>${about ? `<div class="form--card"><h2>পরিচিতি</h2><p class="reader-about">${esc(about)}</p></div>` : ''}</section>`,
  };
}
