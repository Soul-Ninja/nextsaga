'use client';

import { Analytics, type BeforeSendEvent } from '@vercel/analytics/next';

// The part after "?" holds what a visitor searched for, and the privacy page says that is never stored.
const withoutQuery = (event: BeforeSendEvent): BeforeSendEvent => ({ ...event, url: event.url.split(/[?#]/)[0]! });

/** Anonymous page-view counts through Vercel Web Analytics: no cookies (described on the privacy page). */
export const VisitCounter = () => <Analytics beforeSend={withoutQuery} />;
