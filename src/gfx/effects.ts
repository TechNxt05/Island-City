// Optional extras. This file is only downloaded when one of them is switched on.
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline';
import { MirrorTexture } from '@babylonjs/core/Materials/Textures/mirrorTexture';
import { PostProcess } from '@babylonjs/core/PostProcesses/postProcess';
import { Plane } from '@babylonjs/core/Maths/math.plane';
import { env } from './env';
import '@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent';
import '@babylonjs/core/Rendering/depthRendererSceneComponent';
import { Effect, Matrix, Vector3, type AbstractMesh, type Scene, type TargetCamera } from './babylon';
import type { Sky } from '../world/sky';
import type { Water } from '../world/water';

// Bright sky smeared towards the camera from the sun. Only bright pixels contribute, so buildings cut shafts into it.
Effect.ShadersStore.raysFragmentShader = `precision highp float; varying vec2 vUV; uniform sampler2D textureSampler; uniform vec3 sun; uniform vec3 tint;
void main(){ vec4 c=texture2D(textureSampler,vUV); if(sun.z<.01){ gl_FragColor=c; return; } vec2 d=(vUV-sun.xy)*.055; vec2 p=vUV; float w=1.; vec3 s=vec3(0.); float j=fract(sin(dot(vUV,vec2(12.9898,78.233)))*43758.5453); p-=d*j;
 for(int i=0;i<14;i++){ p-=d; vec3 q=texture2D(textureSampler,clamp(p,.001,.999)).rgb; float l=dot(q,vec3(.3,.59,.11)); s+=q*smoothstep(.72,1.,l)*w; w*=.9; } gl_FragColor=vec4(c.rgb+s*tint*sun.z*.075,c.a); }`;

// Streaks towards the edges of the picture at speed. The middle, where the vehicle is, stays sharp.
Effect.ShadersStore.speedFragmentShader = `precision highp float; varying vec2 vUV; uniform sampler2D textureSampler; uniform vec2 k;
void main(){ vec4 c=texture2D(textureSampler,vUV); vec2 d=vUV-vec2(.5,.56); float r=length(d*vec2(k.y,1.)),m=smoothstep(.3,.95,r)*k.x; if(m<.004){ gl_FragColor=c; return; } float j=fract(sin(dot(vUV,vec2(12.9898,78.233)))*43758.5453); vec3 s=vec3(0.); for(int i=0;i<9;i++) s+=texture2D(textureSampler,vUV-d*m*(float(i)+j)*.0085).rgb; gl_FragColor=vec4(mix(c.rgb,s/9.,min(1.,m*3.)),c.a); }`;

export class Effects {
  private pipe: DefaultRenderingPipeline | null = null; private rays: PostProcess | null = null; private mirror: MirrorTexture | null = null; private speed: PostProcess | null = null; private rush = 0; private sun = new Vector3(); private t = 0; private inside = false;
  constructor(private scene: Scene, private cam: TargetCamera, private sky: Sky, private water: Water, private cells: AbstractMesh[]) {}
  set(o: { bloom: boolean; rays: boolean; mirror: boolean; blur: boolean; fine: boolean }) {
    if (o.bloom && !this.pipe) { const p = (this.pipe = new DefaultRenderingPipeline('extras', false, this.scene, [this.cam])); p.imageProcessingEnabled = false; p.samples = 4; p.bloomEnabled = true; p.bloomThreshold = 0.8; p.bloomWeight = 0.5; p.bloomKernel = o.fine ? 128 : 96; p.bloomScale = 0.5; } else if (!o.bloom && this.pipe) { this.pipe.dispose(); this.pipe = null; }
    if (o.rays && !this.rays) { const r = (this.rays = new PostProcess('rays', 'rays', ['sun', 'tint'], null, 1, this.cam)); if (!this.pipe) r.samples = 4; r.onApply = (e) => { e.setVector3('sun', this.sun); e.setColor3('tint', this.sky.sun.diffuse); }; } else if (!o.rays && this.rays) { this.rays.dispose(this.cam); this.rays = null; }
    if (o.blur && !this.speed) { const q = (this.speed = new PostProcess('speed', 'speed', ['k'], null, 1, this.cam)); if (!this.pipe && !this.rays) q.samples = 4; q.onApply = (e) => e.setFloat2('k', this.rush, q.width / Math.max(1, q.height)); } else if (!o.blur && this.speed) { this.speed.dispose(this.cam); this.speed = null; }
    if (o.mirror && !this.mirror) { const m = (this.mirror = new MirrorTexture('seaMirror', o.fine ? 1024 : 512, this.scene, true)); m.mirrorPlane = new Plane(0, -1, 0, 0); m.refreshRate = o.fine ? 1 : 2; m.renderList = []; m.onBeforeRenderObservable.add(() => { env.drawing = true; }); m.onAfterRenderObservable.add(() => { env.drawing = false; }); env.mirror = m; this.scene.customRenderTargets.push(m); this.water.setMirror(m); } else if (!o.mirror && this.mirror) { this.water.setMirror(null); env.mirror = null; env.vec('eMir', 0, 0, 1, 1); this.scene.customRenderTargets.splice(this.scene.customRenderTargets.indexOf(this.mirror), 1); this.mirror.dispose(); this.mirror = null; }
  }
  update(dt: number, v = 0, ground = 0) {
    // By day only the very brightest spots glow, after dark every neon tube and lit window does.
    if (this.pipe) { const n = this.sky.indoor ? 0.6 : this.sky.night, p = this.pipe; p.bloomThreshold = 0.82 - n * 0.42; p.bloomWeight = 0.4 + n * 0.75; }
    if (this.speed) { const want = Math.min(1, Math.max(0, (v - 20) / 34)); this.rush += (want - this.rush) * Math.min(1, dt * 3); }
    if (this.rays) { const e = this.cam.position, s = this.sky, p = Vector3.Project(new Vector3(e.x + s.dir.x * 500, e.y + s.dir.y * 500, e.z + s.dir.z * 500), Matrix.IdentityReadOnly, this.scene.getTransformMatrix(), this.cam.viewport), f = this.cam.getTarget().subtract(e).normalize(), facing = Vector3.Dot(f, s.dir); this.sun.set(p.x, 1 - p.y, Math.max(0, (facing - 0.2) / 0.8) * (1 - s.night) * (1 - s.wet) * (s.indoor || s.underwater ? 0 : 1)); }
    if (this.mirror) {
      const en = this.scene.getEngine(), s = this.sky, near = !s.indoor && this.cam.position.y > 0 && this.water.near(this.cam.position), floor = s.indoor ? 60 + s.storey : ground, on = s.indoor ? 0.75 : !near && s.wet > 0.15 && !s.underwater ? s.wet : 0;
      env.vec('eMir', on, floor, 1 / en.getRenderWidth(), 1 / en.getRenderHeight()); this.mirror.mirrorPlane.d = near ? 0 : floor + 0.01;
      this.t -= dt; if (this.t <= 0 || this.inside !== s.indoor) { this.t = 0.4; this.inside = s.indoor; const e = this.cam.position, sky = this.scene.getMeshByName('sky'), far = (m: AbstractMesh, d: number) => m.isEnabled() && Vector3.Distance(m.getBoundingInfo().boundingSphere.centerWorld, e) < d + Math.min(60, m.getBoundingInfo().boundingSphere.radiusWorld);
        this.mirror.renderList = near ? [...(sky ? [sky] : []), ...this.cells.filter((m) => far(m, 380))] : on ? this.scene.meshes.filter((m) => m === sky ? !s.indoor : m.isVisible && !!m.material && !this.water.owns(m) && (m.alwaysSelectAsActiveMesh ? m.isEnabled() : far(m, s.indoor ? 45 : 150))) : []; this.water.mirrorOn = near; }
    }
  }
}
