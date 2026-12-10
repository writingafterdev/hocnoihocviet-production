'use client';

import { AuthMediaCarousel, type AuthMediaSlide } from '@/components/application/auth/auth-media-carousel';

/** The artwork beside the login and welcome forms: the app's own drawings on the brand's soft panels, cycling on BoardUI's carousel. */
const SLIDES: AuthMediaSlide[] = [
  { src: '/illustrations/person-typing-essay-on-laptop-digital-writing-or-blogging.svg', tint: '#DCE7F7' },
  { src: '/illustrations/woman-brainstorming-and-choosing-ideas.svg', tint: '#FFE9A8' },
  { src: '/illustrations/man-coming-up-with-innovative-idea.svg', tint: '#FFD3E2' },
  { src: '/illustrations/people-flying-on-a-rocket-and-reaching-stars.svg', tint: '#D6EDCF' },
];

export function AuthMedia() {
  return <AuthMediaCarousel slides={SLIDES} />;
}
