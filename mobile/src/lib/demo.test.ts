import { expect, it, vi } from 'vitest';
import { createDemo } from './demo';
import {
  PROJECT_SESSION,
  GROUP_TERMINAL,
  PROMPT,
  OUTPUT,
  ASSIGN_PROJECT,
  HERMES_SEND,
  HERMES,
} from './graphql';
import type { Session, Hermes, Output } from './types';

it('isolates offline sessions by machine and visit without a transport', async () => {
  const network = vi
    .spyOn(globalThis, 'fetch')
    .mockRejectedValue(Error('unexpected HTTP'));
  try {
    const demo = createDemo();
    const [studio, desk] = demo.machines;
    expect(demo.clientFor('live-machine')).toBeNull();
    const a = demo.clientFor(studio.id)!;
    const b = demo.clientFor(desk.id)!;
    const read = async (client: typeof a) =>
      (await client.query<{ session: Session }>({ query: PROJECT_SESSION }))
        .data!.session;
    const before = await read(a);
    const tag = before.projects!.rows[0];
    await a.mutate({
      mutation: ASSIGN_PROJECT,
      variables: {
        paneId: tag.paneId,
        identity: tag.identity,
        project: 'Test',
      },
    });
    await a.mutate({
      mutation: GROUP_TERMINAL,
      variables: { workspaceId: 'Orbit', origin: { ...tag, project: 'Test' } },
    });
    const changed = await read(demo.clientFor(studio.id)!);
    expect(changed.panes).toHaveLength(before.panes.length + 1);
    expect(changed.projects!.rows.at(-1)?.project).toBe('Test');
    expect((await read(b)).projects!.rows[0].project).toBe('Orbit');
    expect(await read(createDemo().clientFor(studio.id)!)).toEqual(before);
    const target = tag.paneId;
    await a.mutate({
      mutation: PROMPT,
      variables: { target, text: 'hello world' },
    });
    const output = async (client: typeof a) =>
      (
        await client.query<{ output: Output }>({
          query: OUTPUT,
          variables: { target, source: 'SCREEN', raw: false },
        })
      ).data!.output.text;
    expect(await output(a)).toContain('hello world');
    expect(await output(b)).not.toContain('hello world');
    await a.mutate({ mutation: HERMES_SEND, variables: { text: 'briefing' } });
    expect(
      (
        await a.query<{ hermes: Hermes }>({ query: HERMES })
      ).data!.hermes.messages.at(-1)?.text,
    ).toContain('Offline demo');
    expect(network).not.toHaveBeenCalled();
  } finally {
    network.mockRestore();
  }
});
