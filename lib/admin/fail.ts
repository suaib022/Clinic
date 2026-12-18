import { redirect } from 'next/navigation';

/** Back to the page with a message the Toast shows. Thrown errors would replace the page with an error screen. */
export function fail(path: string, message: string): never {
  redirect(`${path}${path.includes('?') ? '&' : '?'}error=${encodeURIComponent(message)}`);
}
