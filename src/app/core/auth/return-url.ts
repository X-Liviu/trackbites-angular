/** Where a logged-in user starts. */
export const HOME_AFTER_LOGIN = '/weeks';

// One "/" followed by anything except a second "/" or "\": a path of this app.
const APP_PATH = /^\/(?![/\\])/;

/**
 * The page to open after logging in: the one the user asked for before, from `?returnUrl=`.
 * Anyone can write that part of a link, so only paths of this app are accepted. Anything else,
 * such as "https://other.site" or "//other.site", opens the weeks page.
 */
export function safeReturnUrl(url: string | undefined): string {
  return url && APP_PATH.test(url) ? url : HOME_AFTER_LOGIN;
}
