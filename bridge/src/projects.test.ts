import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it, expect } from 'vitest';
import { projectStore, loadProjects } from './projects.js';
import { quotaReader, imageStore } from './extras.js';
import { createBridge } from './server.js';

let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'herd-groups-'));
});
afterEach(() => rmSync(root, { force: true, recursive: true }));
const pane = {
  pane_id: 'p',
  terminal_id: 'a',
  tab_id: 't',
  workspace_id: 'w',
  cwd: '/work/orbit-web/src',
};
const split = {
  ...pane,
  pane_id: 'q',
  terminal_id: 'b',
  cwd: '/work/orbit-api',
};
const current = {
  panes: [pane, split],
  workspaces: [{ workspace_id: 'w', label: 'Tools' }],
  agents: [{ ...pane, agent: 'codex' }],
};
const projects = [
  { name: 'Orbit', labels: ['orbit-web'], prefixes: ['orbit-api'] },
];
describe('project grouping on the bridge', () => {
  it('agrees across split panes, applies tab overrides, and rejects recycled identities', () => {
    const store = projectStore(root, 'desk', { projects });
    const row = store.index(current).rows[0]!;
    expect(row).toMatchObject({
      base: 'Tools',
      project: 'Tools',
      suggestion: 'Orbit',
    });
    for (const cwd of ['/work/Tools', '/unknown', 'relative']) {
      expect(
        store.index({ ...current, panes: [pane, { ...split, cwd }] }).rows[0]
          ?.suggestion,
      ).toBeNull();
    }
    store.assign(current, 'p', row.identity!, 'Orbit');
    expect(store.index(current).rows.map((r) => r.project)).toEqual([
      'Orbit',
      'Orbit',
    ]);
    expect(projectStore(root, 'studio').index(current).rows[0]?.project).toBe(
      'Tools',
    );
    const replacement = {
      ...current,
      panes: [{ ...pane, terminal_id: 'other' }],
    };
    expect(store.index(replacement).rows[0]?.project).toBe('Tools');
    expect(() => store.assign(replacement, 'p', row.identity!, null)).toThrow(
      /changed/,
    );
    expect(() =>
      store.assign(current, 'p', row.identity!, 'bad\nname'),
    ).toThrow(/group name/);
    expect(
      store.resolve(
        current,
        { ...row, identity: row.identity!, paneId: 'p', project: 'Orbit' },
        'w',
      ),
    ).toBe(pane.cwd);
    expect(() =>
      store.resolve(
        current,
        { project: 'Orbit', paneId: 'p', identity: row.identity! },
        'elsewhere',
      ),
    ).toThrow(/changed/);
    store.assign(current, 'p', row.identity!, null);
    expect(store.index(current).rows[1]?.project).toBe('Tools');
  });
  it('pins survive a restart and cannot be removed with active tasks', () => {
    const store = projectStore(root, 'desk', { projects });
    store.pin(current, 'Design', false);
    const other = projectStore(root, 'desk', { projects });
    expect(other.index({}).pinned).toEqual(['Orbit', 'Design']);
    expect(other.resolve(current, { project: 'Design' }, null)).toBeNull();
    other.pin(current, 'Tools', false);
    expect(() => other.pin(current, 'Tools', true)).toThrow(/empty/);
    other.pin(current, 'Design', true);
    other.pin(current, 'Orbit', true);
    expect(store.index({}).pinned).toEqual(['Tools']);
    expect(() => other.resolve(current, { project: 'Design' }, null)).toThrow(
      /changed/,
    );
  });
  it('uses an explicit sidebar file, refuses to overwrite malformed assignments, and keeps sessions readable', async () => {
    const path = join(root, 'groups.json'),
      config = join(root, 'config.json');
    writeFileSync(config, JSON.stringify({ projects, assignmentsFile: path }));
    const store = await loadProjects(root, 'desk', config);
    const row = store.index(current).rows[0]!;
    store.assign(current, 'p', row.identity!, 'Another');
    expect(statSync(path).mode & 0o777).toBe(0o600);
    expect(JSON.parse(readFileSync(path, 'utf8'))).toEqual([
      { tab: 't', terminals: ['a', 'b'], project: 'Another' },
    ]);
    writeFileSync(path, '{}');
    expect(() => store.assign(current, 'p', row.identity!, null)).toThrow(
      /Invalid assignments/,
    );
    expect(readFileSync(path, 'utf8')).toBe('{}');
    const app = createBridge({
      token: 'fixture'.repeat(6),
      request: async () => ({ snapshot: current }),
      extras: { projects: store },
    });
    const response = await app(
      new Request('http://localhost/graphql', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: 'Bearer ' + 'fixture'.repeat(6),
        },
        body: JSON.stringify({
          query: '{session{projects{pinned} panes{id}}}',
        }),
      }),
    );
    expect(await response.json()).toEqual({
      data: { session: { projects: null, panes: [{ id: 'p' }, { id: 'q' }] } },
    });
  });
  it('uses only the configured desktop adapter when exporting overrides', async () => {
    const path = join(root, 'adapter.mjs');
    writeFileSync(
      path,
      `export const projectNames=['Demo'];export const tabFile=${JSON.stringify(join(root, 'assignments.json'))};export const matchProject=(name)=>name==='Tools'?'Demo':undefined;`,
    );
    const store = await loadProjects(root, 'desk', path);
    const before = store.index(current);
    expect(before.pinned).toEqual(['Demo']);
    expect(before.rows[0]?.project).toBe('Demo');
    store.assign(current, 'p', before.rows[0]!.identity!, 'Orbit');
    expect(
      (await loadProjects(root, 'desk', path)).index(current).rows[0]?.project,
    ).toBe('Orbit');
  });
  it('fails safely after an unverified start', async () => {
    const store = projectStore(root, 'desk', { projects });
    await expect(
      store.inherit(
        async () => current,
        { project: 'Orbit' },
        'p',
        't',
        'different',
      ),
    ).rejects.toMatchObject({ extensions: { code: 'GROUP_UNCERTAIN' } });
    expect(readdirSync(root)).toEqual([]);
  });
});

describe('bridge extras', () => {
  it('whitelists remaining windows, excludes expired or invalid values and arbitrary provider details', async () => {
    const path = join(root, 'limits.mjs');
    writeFileSync(
      path,
      `export const localLimits=()=>()=>({codexStatus:'private',Codex:{'7d':{left:.25},'5h':{left:0}},Claude:{'7d':{left:2},'5h':{left:1,reset:1}},'Agy · Gemini':{'5h':{left:1}},Other:{name:'private'}})`,
    );
    const result = await quotaReader(path)();
    expect(result).toHaveLength(4);
    expect(result[0]).toEqual({
      provider: 'Codex',
      fiveHour: 0,
      weekly: 25,
      status: null,
    });
    expect(result[1]).toMatchObject({ fiveHour: null, weekly: null });
    expect(result[2]?.fiveHour).toBe(100);
    expect(JSON.stringify(result)).not.toContain('private');
    expect(() => quotaReader('./local')).toThrow(/absolute/);
    expect(await quotaReader(join(root, 'missing.mjs'))()).toEqual([]);
  });
  const png =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  it('bounds private draft files and removes expired images on restart', () => {
    const save = imageStore(root);
    expect(() => save('not an image')).toThrow();
    expect(() => save('A'.repeat(4194305))).toThrow();
    const corrupt = Buffer.from(png, 'base64');
    corrupt[42] = corrupt[42]! ^ 1;
    expect(() => save(corrupt.toString('base64'))).toThrow();
    const huge = Buffer.from(png, 'base64');
    huge.writeUInt32BE(20000001, 16);
    expect(() => save(huge.toString('base64'))).toThrow();
    const path = save(png);
    expect(statSync(path).mode & 0o777).toBe(0o600);
    expect(readFileSync(path).toString('base64')).toBe(png);
    utimesSync(path, new Date(0), new Date(0));
    imageStore(root);
    expect(readdirSync(root)).toEqual([]);
  });
  it('allows only a named, authenticated image upload to a current agent and types nothing', async () => {
    const store = projectStore(root, 'desk');
    const rows = store.index(current).rows;
    const calls: string[] = [];
    const app = createBridge({
      token: 'fixture'.repeat(6),
      request: async (method) => {
        calls.push(method);
        return { snapshot: current };
      },
      extras: { projects: store, images: imageStore(root) },
    });
    const upload =
      'mutation AttachImage($image:String!,$paneId:ID!,$identity:ID!){attachImage(image:$image,paneId:$paneId,identity:$identity)}';
    const invoke = (
      row = rows[0]!,
      image = png,
      query = upload,
      header = true,
      authorized = true,
    ) =>
      app(
        new Request('http://localhost/graphql', {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: authorized ? 'Bearer ' + 'fixture'.repeat(6) : '',
            ...(header ? { 'x-herd-upload': 'image' } : {}),
          },
          body: JSON.stringify({
            operationName: 'AttachImage',
            query,
            variables: { image, paneId: row.paneId, identity: row.identity },
          }),
        }),
      );
    const large = 'A'.repeat(140000);
    expect((await invoke(undefined, large, upload, true, false)).status).toBe(
      401,
    );
    expect((await invoke(undefined, large, upload, false)).status).toBe(413);
    expect(
      (await invoke(undefined, large, 'query AttachImage{session{version}}'))
        .status,
    ).toBe(413);
    expect(calls).toEqual([]);
    for (const row of [rows[1]!, { ...rows[0]!, identity: 'expired' }])
      expect(await (await invoke(row)).json()).toMatchObject({
        errors: [{ message: expect.stringMatching(/changed/) }],
      });
    expect(readdirSync(root)).toEqual([]);
    const response = await (await invoke()).json();
    expect(response.data.attachImage).toMatch(/\.png$/);
    expect(new Set(calls)).toEqual(new Set(['session.snapshot']));
  });
});
