/**
 * Whether `value` is a path on this site, such as "/purchasing?factory=H7":
 * one slash first, never two ("//host" leads to another site) nor a
 * backslash ("/\host", which browsers read the same way). Anything taken
 * from a request and later followed as a link or a redirect is checked here.
 */
export const isSitePath = (value: string) => /^\/(?![/\\])/.test(value);
