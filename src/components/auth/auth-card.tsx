"use client";

import type { ReactNode } from "react";
import { cx } from "@/utils/cx";

/**
 * The sign-in card: a title, one "Continue with Google" button, and whatever the page adds under it (a notice, a dev-only
 * button). Nothing else: the site signs in through Google only. With `media` it becomes a split card with artwork on the
 * right, which drops away below `md` so a tall image never pushes the button off a phone screen.
 */
export interface AuthCardProps {
  title: ReactNode;
  /** The text on the Google button. */
  label: string;
  /** The button was pressed and Google is opening: disabled, with a spinner. */
  busy?: boolean;
  onGoogle: () => void;
  /** Artwork for the right half. */
  media?: ReactNode;
  /** Notices or dev-only buttons under the Google button. */
  children?: ReactNode;
  /** Small print under the card, outside its border. */
  footnote?: ReactNode;
  className?: string;
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 256 262" aria-hidden="true" className="size-[18px] shrink-0">
      <path fill="#4285f4" d="M255.878 133.451c0-10.734-.871-18.567-2.756-26.69H130.55v48.448h71.947c-1.45 12.04-9.283 30.172-26.69 42.356l-.244 1.622l38.755 30.023l2.685.268c24.659-22.774 38.875-56.282 38.875-96.027" />
      <path fill="#34a853" d="M130.55 261.1c35.248 0 64.839-11.605 86.453-31.622l-41.196-31.913c-11.024 7.688-25.82 13.055-45.257 13.055c-34.523 0-63.824-22.773-74.269-54.25l-1.531.13l-40.298 31.187l-.527 1.465C35.393 231.798 79.49 261.1 130.55 261.1" />
      <path fill="#fbbc05" d="M56.281 156.37c-2.756-8.123-4.351-16.827-4.351-25.82c0-8.994 1.595-17.697 4.206-25.82l-.073-1.73L15.26 71.312l-1.335.635C5.077 89.644 0 109.517 0 130.55s5.077 40.905 13.925 58.602z" />
      <path fill="#eb4335" d="M130.55 50.479c24.514 0 41.05 10.589 50.479 19.438l36.844-35.974C195.245 12.91 165.798 0 130.55 0C79.49 0 35.393 29.301 13.925 71.947l42.211 32.783c10.59-31.477 39.891-54.251 74.414-54.251" />
    </svg>
  );
}

export function AuthCard({ title, label, busy = false, onGoogle, media, children, footnote, className }: AuthCardProps) {
  const body = (
    <>
      <h1 className="text-title-2-medium text-text-primary">{title}</h1>
      <button
        type="button"
        onClick={onGoogle}
        disabled={busy}
        aria-busy={busy || undefined}
        className={cx(
          "mt-6 inline-flex h-9 w-full items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-2lg px-3 font-sans text-body-medium select-none cursor-pointer",
          "button-press-motion transition-[background-color,border-color,box-shadow,color,filter] duration-150 ease outline-none",
          "focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-border-focus-ring disabled:cursor-not-allowed disabled:opacity-60",
          "bg-background-primary-default text-text-primary border border-border-button-default shadow-xs",
          "hover:bg-background-primary-hover hover:border-border-button-hover active:bg-background-primary-active active:border-border-button-active",
        )}
      >
        {busy ? <span aria-hidden="true" className="inline-block size-3.5 animate-spin rounded-full border-2 border-current border-r-transparent" /> : <GoogleMark />}
        {label}
      </button>
      {children}
    </>
  );

  const card = media ? (
    <div
      className={cx(
        "grid w-full max-w-[880px] overflow-hidden rounded-3xl border border-border-button-default bg-background-primary-default shadow-xs md:grid-cols-2 dark:bg-background-secondary-default",
        className,
      )}
    >
      <div className="flex flex-col justify-center p-6 sm:p-8">{body}</div>
      <div className="relative hidden bg-background-secondary-default md:block">{media}</div>
    </div>
  ) : (
    <div
      className={cx(
        "flex w-full max-w-[400px] flex-col rounded-3xl border border-border-button-default bg-background-primary-default p-6 shadow-xs sm:p-8 dark:bg-background-secondary-default",
        className,
      )}
    >
      {body}
    </div>
  );

  if (!footnote) return card;

  return (
    <div className="flex w-full flex-col items-center gap-4">
      {card}
      <p className="max-w-[520px] text-center text-caption-1-regular text-text-tertiary">{footnote}</p>
    </div>
  );
}
