/**
 * A WebGL program that compiles while the page goes on (ROADMAP R510, ADR-1406). Its shaders are the GPU's to compile
 * from the moment it is made; whether they did is asked at its first use, which waits for what is left of it.
 *
 * Asked at once, as `twgl.createProgramInfo` does, the page stands still for one program after another: a new browser
 * on Windows took 3.3 s over the map's two before it asked for the world. (A browser keeps what it has compiled: its
 * later visits wait a few hundredths.)
 */
import * as twgl from 'twgl.js';

export class LateProgram {
  private readonly program: WebGLProgram;
  private readonly shaders: WebGLShader[];
  private made: twgl.ProgramInfo | null = null;

  /** `places`: attributes given their places, so that a vertex array can be laid out before it has compiled. */
  constructor(
    private readonly gl: WebGL2RenderingContext,
    vertex: string,
    fragment: string,
    places: Readonly<Record<string, number>> = {},
  ) {
    this.program = gl.createProgram();
    this.shaders = ([[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const).map(([type, source]) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(this.program, shader);
      return shader;
    });
    for (const [name, place] of Object.entries(places)) gl.bindAttribLocation(this.program, place, name);
    gl.linkProgram(this.program);
  }

  /** Whether it has compiled, so that `info` waits for nothing; true too in a browser that cannot tell. */
  get ready(): boolean {
    if (this.made || this.gl.isContextLost()) return true;
    const ext = this.gl.getExtension('KHR_parallel_shader_compile');
    return ext === null || this.gl.getProgramParameter(this.program, ext.COMPLETION_STATUS_KHR) === true;
  }

  /** The program with its uniforms by name. The first call waits until it has compiled. */
  get info(): twgl.ProgramInfo {
    if (this.made) return this.made;
    const { gl, program } = this;
    const linked = gl.getProgramParameter(program, gl.LINK_STATUS) as boolean | null;
    // A lost context says no to everything: nothing is drawn with it, and its page boots again (`MapView.onContextLost`).
    if (gl.isContextLost()) return { program, uniformLocations: {}, attribLocations: {}, uniformSetters: {}, attribSetters: {} };
    if (!linked)
      throw new Error(`a WebGL program did not compile: ${[gl.getProgramInfoLog(program), ...this.shaders.map((s) => gl.getShaderInfoLog(s))].filter(Boolean).join('\n')}`);
    for (const s of this.shaders) gl.deleteShader(s);
    return (this.made = twgl.createProgramInfoFromProgram(gl, program));
  }

  dispose(): void {
    this.gl.deleteProgram(this.program);
  }
}
