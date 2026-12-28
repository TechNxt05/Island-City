// Optional extras. This file is only downloaded when one of them is switched on.
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline';
import { MirrorTexture } from '@babylonjs/core/Materials/Textures/mirrorTexture';
import { PostProcess } from '@babylonjs/core/PostProcesses/postProcess';
import { Plane } from '@babylonjs/core/Maths/math.plane';
import '@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent';
import '@babylonjs/core/Rendering/depthRendererSceneComponent';
import { Effect, Matrix, Vector3, type AbstractMesh, type Scene, type TargetCamera } from './babylon';
import type { Sky } from '../world/sky';
import type { Water } from '../world/water';

// Bright sky smeared towards the camera from the sun. Only bright pixels contribute, so buildings cut shafts into it.
Effect.ShadersStore.raysFragmentShader = `precision highp float; varying vec2 vUV; uniform sampler2D textureSampler; uniform vec3 sun; uniform vec3 tint;
void main(){ vec4 c=texture2D(textureSampler,vUV); if(sun.z<.01){ gl_FragColor=c; return; } vec2 d=(vUV-sun.xy)*.055; vec2 p=vUV; float w=1.; vec3 s=vec3(0.); float j=fract(sin(dot(vUV,vec2(12.9898,78.233)))*43758.5453); p-=d*j;
 for(int i=0;i<14;i++){ p-=d; vec3 q=texture2D(textureSampler,clamp(p,.001,.999)).rgb; float l=dot(q,vec3(.3,.59,.11)); s+=q*smoothstep(.72,1.,l)*w; w*=.9; } gl_FragColor=vec4(c.rgb+s*tint*sun.z*.075,c.a); }`;

export class Effects {
  private pipe: DefaultRenderingPipeline | null = null; private rays: PostProcess | null = null; private mirror: MirrorTexture | null = null; private sun = new Vector3(); private t = 0;
  constructor(private scene: Scene, private cam: TargetCamera, private sky: Sky, private water: Water, private cells: AbstractMesh[]) {}
  set(o: { bloom: boolean; rays: boolean; mirror: boolean }) {
    if (o.bloom && !this.pipe) { const p = (this.pipe = new DefaultRenderingPipeline('extras', false, this.scene, [this.cam])); p.imageProcessingEnabled = false; p.samples = 4; p.bloomEnabled = true; p.bloomThreshold = 0.78; p.bloomWeight = 0.42; p.bloomKernel = 56; p.bloomScale = 0.5; } else if (!o.bloom && this.pipe) { this.pipe.dispose(); this.pipe = null; }
    if (o.rays && !this.rays) { const r = (this.rays = new PostProcess('rays', 'rays', ['sun', 'tint'], null, 1, this.cam)); if (!this.pipe) r.samples = 4; r.onApply = (e) => { e.setVector3('sun', this.sun); e.setColor3('tint', this.sky.sun.diffuse); }; } else if (!o.rays && this.rays) { this.rays.dispose(this.cam); this.rays = null; }
    if (o.mirror && !this.mirror) { const m = (this.mirror = new MirrorTexture('seaMirror', 512, this.scene, true)); m.mirrorPlane = new Plane(0, -1, 0, 0); m.refreshRate = 2; m.renderList = []; this.scene.customRenderTargets.push(m); this.water.setMirror(m); } else if (!o.mirror && this.mirror) { this.water.setMirror(null); this.scene.customRenderTargets.splice(this.scene.customRenderTargets.indexOf(this.mirror), 1); this.mirror.dispose(); this.mirror = null; }
  }
  update(dt: number) {
    if (this.rays) { const e = this.cam.position, s = this.sky, p = Vector3.Project(new Vector3(e.x + s.dir.x * 500, e.y + s.dir.y * 500, e.z + s.dir.z * 500), Matrix.IdentityReadOnly, this.scene.getTransformMatrix(), this.cam.viewport), f = this.cam.getTarget().subtract(e).normalize(), facing = Vector3.Dot(f, s.dir); this.sun.set(p.x, 1 - p.y, Math.max(0, (facing - 0.2) / 0.8) * (1 - s.night) * (1 - s.wet) * (s.indoor || s.underwater ? 0 : 1)); }
    if (this.mirror) { this.t -= dt; if (this.t <= 0) { this.t = 0.4; const e = this.cam.position, sky = this.scene.getMeshByName('sky'), near = e.y > 0 && this.water.near(e); this.mirror.renderList = near ? [...(sky ? [sky] : []), ...this.cells.filter((m) => m.isEnabled() && Vector3.Distance(m.getBoundingInfo().boundingBox.centerWorld, e) < 380)] : []; this.water.mirrorOn = near; } }
  }
}
