// Coordinates are measured in half-wingspans. The thorax is the origin.
// Render a pair of hinged, cambered shells and a separate articulated body.
function createButterfly(canvas, atlas) {
  const gl = canvas.getContext('webgl', { alpha:true, antialias:true, depth:true });
  if (!gl) return null;
  const program = gl.createProgram();
  function shader(type, source) {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program, s);
    gl.deleteShader(s);
  }
  shader(gl.VERTEX_SHADER, `
    attribute vec3 p;
    attribute vec2 uv;
    attribute float part;
    uniform vec4 pose;
    uniform vec2 view;
    varying vec2 tex;
    varying float kind, sheen, depth;
    mat2 rotate(float a) {
      return mat2(cos(a),sin(a),-sin(a),cos(a));
    }
    void main() {
      tex=uv;
      kind=part;
      vec3 v=p;
      float span=abs(p.x);
      float theta=0.;
      if(part<0.5){
        // A wave travels outwards. The trailing edge lags the leading edge.
        float lag=span*.50+p.y*.32;
        theta=.27+pose.y*(.5+.5*sin(pose.x-lag))+.04*p.x;
        float root=.023*sign(p.x);
        v.x-=root;
        v.z+=.093*sin(span*3.14)-.12*span*p.y*p.y;
        v.xz=rotate(sign(p.x)*theta)*v.xz;
        v.x+=root;
        v.y+=.043*span*sin(pose.x-lag-.9);
      }
      v.xz=rotate(pose.w)*v.xz;
      v.yz=rotate(view.x)*v.yz;
      v.xy=rotate(pose.z)*v.xy;
      v.y-=view.y;
      depth=v.z;
      sheen=sin(4.2*theta+2.4*p.x-1.5*p.y+pose.w*3.);
      // Perspective with positive Z toward the viewer.
      gl_Position=vec4(v.x/1.19,-v.y/1.035,-v.z*.42,1.-v.z*.145);
    }`);
  shader(gl.FRAGMENT_SHADER, `
    precision mediump float;
    uniform sampler2D atlas;
    varying vec2 tex;
    varying float kind, sheen, depth;
    void main(){
      vec4 c;
      if(kind<.5){
        // Exclude the centre of the atlas. Body, eyes and antennae are separate meshes.
        float u=abs(tex.x-.5);
        if((tex.y<.345 && u<(.345-tex.y)*.53+.028) ||
           (tex.y>.46 && u<.016) || u<.009) discard;
        c=texture2D(atlas,tex);
        if(c.a<.08) discard;
        float flash=.5+.5*sheen;
        c.rgb*=vec3(1.04,.97,1.09)+vec3(.21,.27,.04)*flash+depth*.13;
        c.rgb+=vec3(.18,.105,.19)*pow(flash,6.)*(.18+c.r);
      } else if(kind<1.5) {
        c=vec4(texture2D(atlas,tex).rgb*1.25+vec3(.052,.019,.04),1.);
      } else {
        float rim=pow(abs(cos(tex.x*6.283)),6.);
        c=vec4(vec3(.11,.037,.112)+vec3(.83,.42,.49)*rim*.83,1.);
        if(kind>2.5) c.rgb=vec3(.056,.03,.09)+vec3(.45,.22,.42)*rim+
          .9*exp(-180.*distance(tex,vec2(.32,.31))*distance(tex,vec2(.32,.31)));
      }
      gl_FragColor=vec4(c.rgb*c.a,c.a);
    }`);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const verts=[], indices=[], tau=Math.PI*2;
  function surface(w,h,part,point){
    const first=verts.length/6;
    for(let j=0;j<=h;j++) for(let i=0;i<=w;i++){
      verts.push(...point(i/w,j/h),part);
      if(i && j){
        const n=first+j*(w+1)+i;
        indices.push(n-w-2,n-1,n,n,n-w-1,n-w-2);
      }
    }
  }
  function oval(x,y,z,rx,ry,rz,part){
    surface(24,20,part,(u,v)=>{
      const r=Math.sin(v*Math.PI), dx=rx*r*Math.cos(tau*u), dy=-ry*Math.cos(v*Math.PI);
      return [x+dx,y+dy,z+rz*r*Math.sin(tau*u),
        part===1 ? .5+dx*.47 : u, part===1 ? .395+(y+dy)*.75 : v];
    });
  }
  function filament(path,radius){
    surface(8,28,2,(u,v)=>{
      const [x,y,z]=path(v),[a,b]=path(v+.001);
      const angle=Math.atan2(b-y,a-x), r=radius(v), q=r*Math.cos(tau*u);
      return [x-q*Math.sin(angle),y+q*Math.cos(angle),z+r*Math.sin(tau*u),u,v];
    });
  }
  oval(0,.226,.012,.026,.216,.028,1);
  oval(0,.015,.029,.059,.115,.053,1);
  oval(0,-.114,.036,.043,.044,.041,2);
  for(const side of [-1,1]){
    surface(52,32,0,(u,v)=>[side*u,(v-.395)*4/3, .0,.5+side*u*.5,v]);
    oval(side*.031,-.125,.054,.022,.026,.022,3);
    filament(t=>[side*(.016+.29*t-.066*t*t),-.135-.34*t-.027*t*t,.05+.13*t*t],
      t=>.0025+.009*Math.exp(-((t-.96)**2)/.0019));
    for(let k=0;k<3;k++) {
      const joint=[side*(.09+.015*k),-.105+.092*k,-.074];
      filament(t=>[side*.03*(1-t)+joint[0]*t,(-.045+k*.04)*(1-t)+joint[1]*t,-.074*t],()=>.004);
      filament(t=>[joint[0]+side*.044*t,joint[1]+(k-1)*.12*t,joint[2]-.104*t],t=>.0035-.002*t);
    }
  }
  function upload(type,data){
    const buffer=gl.createBuffer();
    gl.bindBuffer(type,buffer);
    gl.bufferData(type,data,gl.STATIC_DRAW);
  }
  upload(gl.ARRAY_BUFFER,new Float32Array(verts));
  upload(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices));
  for(const [name,size,offset] of [['p',3,0],['uv',2,12],['part',1,20]]){
    const a=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a,size,gl.FLOAT,false,24,offset);
  }
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);
  for(const param of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D,param,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  const pose=gl.getUniformLocation(program,'pose'), view=gl.getUniformLocation(program,'view');
  return (phase,amplitude,bank,yaw,pitch)=>{
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform4f(pose,phase,amplitude,bank,yaw);
    gl.uniform2f(view,pitch,.085);
    gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
  };
}
