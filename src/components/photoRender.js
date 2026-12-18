import { DepthTexture, HalfFloatType, ShaderMaterial, Vector2, WebGLRenderTarget } from 'three'
import { FullScreenQuad } from 'three-stdlib'

const fragmentShader = `
#include <tonemapping_pars_fragment>
uniform sampler2D frame, depthMap;
uniform float nearZ, farZ, focus, blur, exposure, contrast, saturation, vignette, grain, cool;
uniform vec2 pixel;
uniform bool flip;
varying vec2 coord;
void main(){
  vec2 uv = vec2(coord.x, flip ? 1.-coord.y : coord.y);
  vec3 rgb = texture2D(frame,uv).rgb;
  if (blur > 0.) {
    float depth = texture2D(depthMap,uv).r;
    float z = nearZ*farZ/(farZ-depth*(farZ-nearZ));
    float radius = blur * min(1.,abs(z-focus)/max(z,.1)) * .009/pixel.y;
    if(radius > .5){
      for(int i=1;i<=16;i++){
        float a=float(i)*2.4;
        rgb += texture2D(frame, uv+pixel*radius*sqrt(float(i)/16.)*vec2(cos(a),sin(a))).rgb;
      }
      rgb /= 17.;
    }
  }
  rgb = sRGBTransferOETF(vec4(ACESFilmicToneMapping(rgb * exp2(exposure)),1.)).rgb;
  rgb *= vec3(1.-cool,1.,1.+cool);
  rgb = mix(vec3(dot(rgb,vec3(.2126,.7152,.0722))),rgb,saturation);
  rgb = (rgb-.5)*contrast+.5;
  rgb *= 1.-vignette*smoothstep(.17,.74,length(uv-.5));
  if(grain>0.) rgb += grain*(fract(52.982*fract(dot(uv/pixel,vec2(.06711,.005837))))-.5);
  gl_FragColor=vec4(rgb,1.);
}`

function buffer(w,h) {
  return new WebGLRenderTarget(w,h,{type:HalfFloatType,depthTexture:new DepthTexture(w,h)})
}

export function photoRenderer(gl, scene, lens) {
  const size = new Vector2()
  const uniforms = { pixel:{value:new Vector2()} }
  const effects = ['blur','exposure','contrast','saturation','vignette','grain','cool']
  for (const name of [...effects,'toneMappingExposure','focus','nearZ','farZ','flip','frame','depthMap'])
    uniforms[name] = {value:null}
  const quad = new FullScreenQuad(new ShaderMaterial({
    uniforms, depthTest:false, depthWrite:false, toneMapped:false, fragmentShader,
    vertexShader:'varying vec2 coord; void main(){coord=uv; gl_Position=vec4(position.xy,0.,1.);}'
  }))
  let preview
  function draw(s, input, output) {
    for (const name of effects) uniforms[name].value = s[name]
    uniforms.focus.value = s.focus
    uniforms.toneMappingExposure.value = gl.toneMappingExposure
    uniforms.nearZ.value = lens.near
    uniforms.farZ.value = lens.far
    uniforms.flip.value = !!output
    uniforms.pixel.value.set(1/input.width,1/input.height)
    uniforms.frame.value = input.texture
    uniforms.depthMap.value = input.depthTexture
    gl.setRenderTarget(input)
    gl.render(scene,lens)
    gl.setRenderTarget(output)
    quad.render(gl)
  }
  return {
    render(s) {
      gl.getDrawingBufferSize(size)
      if (!s.blur && !s.exposure && s.contrast===1 && s.saturation===1 && !s.vignette && !s.grain && !s.cool) {
        preview?.dispose()
        preview = null
        gl.render(scene,lens)
        return
      }
      preview ??= buffer(size.x,size.y)
      preview.setSize(size.x,size.y)
      draw(s,preview,null)
    },
    capture(s, done) {
      const w = s.width || size.x, h = s.width ? w*9/16 : size.y
      const aspect = lens.aspect
      const input = buffer(w,h)
      const output = new WebGLRenderTarget(w,h,{depthBuffer:false})
      const bytes = new Uint8Array(w*h*4)
      try {
        lens.aspect = w/h
        lens.updateProjectionMatrix()
        draw(s,input,output)
        gl.readRenderTargetPixels(output,0,0,w,h,bytes)
      } finally {
        gl.setRenderTarget(null)
        input.dispose()
        output.dispose()
        lens.aspect = aspect
        lens.updateProjectionMatrix()
      }
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(bytes.buffer),w,h),0,0)
      canvas.toBlob(blob => done(blob,w,h))
    },
    dispose() {
      preview?.dispose()
      quad.material.dispose()
      quad.dispose()
    }
  }
}
