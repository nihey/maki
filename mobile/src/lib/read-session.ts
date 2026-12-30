import type { DocumentNode } from 'graphql';
import {
  PROJECT_HEADROOM,
  WIDGET_HEADROOM,
  PROJECT_STATS,
  PROJECT_SESSION,
  SESSION,
  WIDGET_STATS,
  WIDGET_AGENTS,
  type createClient,
} from './graphql';
import { isOutdated } from './sessions';
import type { Session } from './types';
import type { WidgetSession } from './widget';

type Client = ReturnType<typeof createClient>;

// Negotiate once per connection. A bridge can support Projects but predate
// computer stats. Only schema errors warrant a less specific read.
function sessionReader<T>(...queries: DocumentNode[]) {
  const supported = new WeakMap<Client, number>();
  return async (client: Client, timeoutMs: number) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      for (let i = supported.get(client) ?? 0; ; i++) {
        try {
          const result = await client.query<{ session: T }>({
            query: queries[i],
            context: { fetchOptions: { signal: controller.signal } },
          });
          if (!result.data) throw new Error('No session returned.');
          return result.data.session;
        } catch (error) {
          if (
            i + 1 === queries.length ||
            !isOutdated(error) ||
            controller.signal.aborted
          )
            throw error;
          // When the whole field is missing, skip the load-only variant too.
          if (
            i === 0 &&
            error instanceof Error &&
            /Cannot query field "computerStats"/.test(error.message)
          )
            i++;
          supported.set(client, i + 1);
        }
      }
    } finally {
      clearTimeout(timer);
    }
  };
}

export const readProjects = sessionReader<Session>(
  PROJECT_HEADROOM,
  PROJECT_STATS,
  PROJECT_SESSION,
  SESSION,
);
export const readWidgetSession = sessionReader<WidgetSession>(
  WIDGET_HEADROOM,
  WIDGET_STATS,
  WIDGET_AGENTS,
);
