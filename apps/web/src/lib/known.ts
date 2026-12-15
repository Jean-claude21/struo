import { notFound, redirect } from '@tanstack/react-router';

/**
 * A page loader's known refusals become the right answer (spec 103): something missing or of another
 * company is a 404, a signed-out visitor goes to the login page. Anything else stays an error.
 */
export async function known<T>(load: Promise<T>): Promise<T> {
  try {
    return await load;
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message.startsWith('not_found') || message.startsWith('forbidden')) throw notFound();
    if (message.startsWith('not_signed_in')) throw redirect({ to: '/login' });
    throw error;
  }
}
