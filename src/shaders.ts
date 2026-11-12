export type ShaderSettings = {
  preset: string;
  code: string;
  speed: number;
  scale: number;
  quality: number;
};
export const shaderDefaults: ShaderSettings = {
  preset: "aurora",
  code: "",
  speed: 30,
  scale: 100,
  quality: 1,
};
export const shaderModels = [
  { id: "aurora", name: "Aurora" },
  { id: "liquid", name: "Ondas líquidas" },
  { id: "iridescent", name: "Iridescente" },
  { id: "mist", name: "Névoa" },
];
export const shaderExample = `vec3 deckColor(vec2 uv, float time) {
  float wave = sin(uv.x * 6.0 + uv.y * 3.0 + time) * 0.5 + 0.5;
  return mix(u_primary, u_secondary, wave) * (0.5 + 0.5 * uv.y);
}`;
export function shaderSource(s: ShaderSettings) {
  const custom = s.preset === "custom";
  if (
    custom &&
    (!s.code.includes("vec3 deckColor") ||
      s.code.length > 6000 ||
      /\b(for|while|do|discard|sampler\w*)\b|#|gl_Frag/.test(s.code))
  )
    throw Error(
      "Use vec3 deckColor(vec2 uv, float time), até 6.000 caracteres, sem loops, texturas ou diretivas.",
    );
  const modes: Record<string, string> = {
    aurora: `float a = sin(uv.x*4.0+sin(uv.y*3.0+time*.4)+time*.3); float b=exp(-pow(abs((uv.y-.5)*3.0+a),2.0)); return mix(u_primary,u_secondary,uv.x)*b + u_highlight*pow(b,8.0)*.5;`,
    liquid: `vec2 p=uv*3.0; float w=sin(p.x+sin(p.y+time*.3))*cos(p.y+sin(p.x-time*.4)); return mix(u_primary,u_secondary,w*.5+.5)*(.25+.75*smoothstep(-.8,.5,w))+u_highlight*pow(1.0-abs(w),18.0)*.3;`,
    iridescent: `vec2 p=uv-.5; p.x+=sin(p.y*3.0+time*.3)*.18; float d=length(p*vec2(.9,1.3)); float edge=exp(-pow(abs((d-.35)*32.0),2.0)); float hue=sin(atan(p.y,p.x)*2.0+time*.2)*.5+.5; return mix(u_primary,u_secondary,smoothstep(.1,.5,d))*.5+mix(u_highlight,u_secondary,hue)*edge;`,
    mist: `float a=sin(uv.x*4.0+time*.15+sin(uv.y*5.0))*sin(uv.y*3.0-time*.2); float b=sin(uv.x*2.0-uv.y*4.0+time*.25)*.5+.5; return mix(u_primary,u_secondary,a*.5+.5)*.7+u_highlight*pow(b,4.0)*.25;`,
  };
  return `precision mediump float;
uniform vec2 u_resolution; uniform float u_time; uniform float u_scale;
uniform vec3 u_primary; uniform vec3 u_secondary; uniform vec3 u_highlight;
${custom ? s.code : `vec3 deckColor(vec2 uv,float time){${modes[s.preset] || modes.aurora}}`}
void main(){vec2 uv=gl_FragCoord.xy/u_resolution;uv=(uv-.5)*vec2(u_resolution.x/u_resolution.y,1.0)/u_scale+.5;gl_FragColor=vec4(clamp(deckColor(uv,u_time),0.0,1.0),1.0);}`;
}

