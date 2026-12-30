import { ApolloClient, ApolloLink, InMemoryCache } from '@apollo/client';
import { GraphQLError } from 'graphql';
import { Observable } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { readProjects, readWidgetSession } from './read-session';
import { createDemo } from './demo';

function mockBridge(missing: string[], fail = '') {
  const calls: string[] = [];
  const client = new ApolloClient({
    cache: new InMemoryCache(),
    defaultOptions: { query: { fetchPolicy: 'no-cache' } },
    link: new ApolloLink(
      (op) =>
        new Observable((observer) => {
          const name = op.operationName!;
          calls.push(name);
          const field =
            name.endsWith('Headroom') &&
            !missing.some((n) => n.endsWith('Stats'))
              ? 'swapFreeBytes'
              : name.endsWith('Stats') || name.endsWith('Headroom')
                ? 'computerStats'
                : 'projects';
          const error =
            fail ||
            (missing.includes(name)
              ? 'Cannot query field "' + field + '" on type "Session".'
              : '');
          if (error) observer.next({ errors: [new GraphQLError(error)] });
          else
            observer.next({
              data: {
                session: {
                  agents: [],
                  ...(name.endsWith('Stats') && {
                    computerStats: {
                      load1: 1,
                      load5: 2,
                      load15: 3,
                      memoryStallPercent: 0,
                    },
                  }),
                  ...(name.startsWith('Project') && {
                    projects: { pinned: ['Orbit'], rows: [] },
                  }),
                },
              },
            });
          observer.complete();
        }),
    ),
  });
  return { client, calls };
}

describe('computer statistics compatibility', () => {
  it('keeps load and pressure on bridges that predate swap', async () => {
    const { client, calls } = mockBridge(['ProjectHeadroom', 'WidgetHeadroom']);
    expect((await readProjects(client, 1000)).computerStats?.load15).toBe(3);
    expect(
      (await readWidgetSession(client, 1000)).computerStats?.memoryStallPercent,
    ).toBe(0);
    expect(calls).toEqual([
      'ProjectHeadroom',
      'ProjectStats',
      'WidgetHeadroom',
      'WidgetStats',
    ]);
    client.stop();
  });
  it('retains Projects and remembers the supported operation per client', async () => {
    const { client, calls } = mockBridge(['ProjectHeadroom', 'ProjectStats']);
    for (let i = 0; i < 2; i++) {
      const session = await readProjects(client, 1000);
      expect(session.projects?.pinned).toEqual(['Orbit']);
      expect(session.computerStats).toBeUndefined();
    }
    expect(calls).toEqual([
      'ProjectHeadroom',
      'ProjectSession',
      'ProjectSession',
    ]);
    client.stop();
  });
  it('keeps the original session and widget on legacy bridges', async () => {
    const { client, calls } = mockBridge([
      'ProjectHeadroom',
      'WidgetHeadroom',
      'ProjectStats',
      'ProjectSession',
      'WidgetStats',
    ]);
    expect((await readProjects(client, 1000)).agents).toEqual([]);
    expect((await readWidgetSession(client, 1000)).agents).toEqual([]);
    expect(calls).toEqual([
      'ProjectHeadroom',
      'ProjectSession',
      'Session',
      'WidgetHeadroom',
      'WidgetAgents',
    ]);
    client.stop();
  });
  it('does not fall back on a daemon failure', async () => {
    const { client, calls } = mockBridge([], 'Herdr unavailable');
    await expect(readProjects(client, 1000)).rejects.toThrow(
      'Herdr unavailable',
    );
    await expect(readWidgetSession(client, 1000)).rejects.toThrow(
      'Herdr unavailable',
    );
    expect(calls).toEqual(['ProjectHeadroom', 'WidgetHeadroom']);
    client.stop();
  });
  it('provides distinct simulated Linux and Mac readings through the same operations', async () => {
    const demo = createDemo();
    const a = demo.clientFor(demo.machines[0].id)!;
    const b = demo.clientFor(demo.machines[1].id)!;
    const studio = (await readProjects(a, 1000)).computerStats;
    expect(studio?.memoryStallPercent).toBe(0.32);
    expect(studio?.swapFreeBytes).toBe(5.5 * 1024 ** 3);
    expect((await readWidgetSession(a, 1000)).computerStats).toEqual(studio);
    expect(
      (await readWidgetSession(b, 1000)).computerStats?.memoryPressureLevel,
    ).toBe('NORMAL');
    a.stop();
    b.stop();
  });
});
