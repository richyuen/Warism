import { describe, expect, it } from 'vitest';
import { LateProgram } from '../../src/render/gl/lateProgram';

// ROADMAP R510 (ADR-1406): the map's programs compile while the page goes on. A browser new to them took seconds over
// them on Windows, and the page stood still for one after another before it asked for the world.

const DONE = 0x91b1;

/** A GPU that notes what it is asked and has compiled when told so. */
function gpu(over: { extension?: boolean; links?: boolean } = {}): { gl: WebGL2RenderingContext; asked: string[]; state: { done: boolean; lost: boolean } } {
  const asked: string[] = [];
  const state = { done: false, lost: false };
  const named = (name: string, value?: unknown) => (...a: unknown[]) => {
    asked.push([name, ...a.slice(1).filter((v) => typeof v !== 'object')].join(' '));
    return value;
  };
  const gl = {
    VERTEX_SHADER: 1, FRAGMENT_SHADER: 2, LINK_STATUS: 3, ACTIVE_UNIFORMS: 4, ACTIVE_ATTRIBUTES: 5,
    createProgram: () => ({}),
    createShader: (type: number) => ({ type }),
    shaderSource: named('source'), compileShader: named('compile'), attachShader: named('attach'), bindAttribLocation: named('place'), linkProgram: named('link'),
    getExtension: (name: string) => (name === 'KHR_parallel_shader_compile' && over.extension !== false ? { COMPLETION_STATUS_KHR: DONE } : null),
    getProgramParameter: (_p: unknown, what: number) => {
      asked.push(what === DONE ? 'done?' : what === 3 ? 'linked?' : 'count?');
      return state.lost ? null : what === DONE ? state.done : what === 3 ? over.links !== false : 0;
    },
    isContextLost: () => state.lost,
    // WebGL 2 to twgl, which then asks for the uniforms' places too: a lost context answers with null.
    texStorage2D: () => undefined, getActiveUniforms: () => (state.lost ? null : []),
    getProgramInfoLog: () => 'the link failed', getShaderInfoLog: (s: { type: number }) => (s.type === 2 ? 'line 7: no such name' : ''),
    deleteShader: named('drop'), deleteProgram: named('gone'),
  };
  return { gl: gl as unknown as WebGL2RenderingContext, asked, state };
}

describe('a program that compiles while the page goes on (R510)', () => {
  it('made, it asks the GPU nothing that waits; its attributes have their places before it is linked', () => {
    const { gl, asked } = gpu();
    void new LateProgram(gl, 'vertex', 'fragment', { aPlace: 0, aLook: 3 });
    expect(asked).toEqual(['source vertex', 'compile', 'attach', 'source fragment', 'compile', 'attach', 'place 0 aPlace', 'place 3 aLook', 'link']);
  });

  it('is ready when the GPU says so, or at once where a browser cannot tell; its first use waits, and only the first', () => {
    const { gl, asked, state } = gpu();
    const late = new LateProgram(gl, 'v', 'f');
    expect(late.ready).toBe(false);
    state.done = true;
    expect(late.ready).toBe(true);
    expect(asked).not.toContain('linked?');
    const info = late.info;
    expect(asked.filter((a) => a === 'linked?')).toHaveLength(1);
    const before = asked.length;
    expect(late.info).toBe(info);
    expect(late.ready).toBe(true);
    expect(asked).toHaveLength(before);
    expect(new LateProgram(gpu({ extension: false }).gl, 'v', 'f').ready).toBe(true);
  });

  it('one that did not compile says why, where it is used', () => {
    const late = new LateProgram(gpu({ links: false }).gl, 'v', 'f');
    expect(() => late.info).toThrow(/the link failed\s+line 7: no such name/);
  });

  it('a lost context is no error of the program', () => {
    const { gl, state } = gpu();
    const late = new LateProgram(gl, 'v', 'f');
    state.lost = true;
    expect(late.ready).toBe(true);
    expect(late.info.uniformSetters).toEqual({});
  });
});
