import {
  BoxGeometry, Color, DirectionalLight, Group, HemisphereLight, Mesh, MeshStandardMaterial,
  OrthographicCamera, Scene, WebGLRenderer,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

// All objects are built locally. The hero never requests a third-party model or texture.
export function mount(host: HTMLElement) {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true })
  const scene = new Scene()
  const camera = new OrthographicCamera(-4,4,3,-3,0.1,60)
  camera.position.set(4.6,6.2,11)
  camera.lookAt(0,0.25,0)
  const desk = new Group()
  scene.add(desk, new HemisphereLight(0xeaffff,0x72b2ca,1.7))
  const key = new DirectionalLight(0xfff9ef,2.3)
  key.position.set(-4,8,6)
  const rim = new DirectionalLight(0x65ffcf,3)
  rim.position.set(3,4,-6)
  scene.add(key,rim)

  const materials = new Map<string,MeshStandardMaterial>()
  const shapes = new Map<string,BoxGeometry>()
  function block(parent: Group, color:string, w:number,h:number,d:number,x:number,y:number,z:number,r=0) {
    const id = [w,h,d,r].join('/')
    if (!shapes.has(id)) shapes.set(id,r ? new RoundedBoxGeometry(w,h,d,2,r) : new BoxGeometry(w,h,d))
    if (!materials.has(color)) materials.set(color,new MeshStandardMaterial({
      color, roughness:0.38, metalness:0.17, emissive:new Color(color), emissiveIntensity:color===mint ? 0.48 : 0.04,
    }))
    const mesh = new Mesh(shapes.get(id),materials.get(color))
    mesh.position.set(x,y,z)
    parent.add(mesh)
    return mesh
  }
  const mint = '#5bffd0', ink = '#102b38', shell = '#98bdc7', pine = '#185663'
  // Three separated layers make the base legible from the orthographic camera.
  block(desk,ink,6.7,0.22,4.4,0,-1.23,0,0.11)
  block(desk,mint,6.41,0.045,4.11,0,-1.055,0,0.02)
  block(desk,pine,6.7,0.26,4.4,0,-0.86,0,0.12)
  for (let i=0;i<3;i++) block(desk,mint,0.13,0.04,0.03,-2.9+i*0.21,-0.86,2.2)
  // Laptop body, recessed keyboard, trackpad and gently tilted display.
  const laptop = new Group()
  desk.add(laptop)
  laptop.position.set(-0.78,-0.73,0.35)
  block(laptop,shell,4,0.19,2.65,0,0.105,0,0.09)
  block(laptop,pine,3.61,0.025,1.26,0,0.205,-0.39,0.012)
  for(let i=0;i<5;i++) for(let j=0;j<13;j++){
    if(i===4 && j>3 && j<9) continue
    block(laptop,ink,0.23,0.055,0.18,(j-6)*0.265,0.24,-0.86+i*0.235,0.025)
  }
  block(laptop,ink,1.28,0.055,0.18,0,0.24,0.08,0.025)
  block(laptop,'#719ba8',1.24,0.02,0.72,0,0.2,0.77,0.01)
  const lid = new Group()
  laptop.add(lid)
  lid.position.set(0,0.14,-1.22)
  lid.rotation.x=-0.22
  block(lid,shell,4,2.61,0.15,0,1.3,0,0.075)
  block(lid,ink,3.93,2.53,0.06,0,1.3,0.075,0.03)
  block(lid,'#0a4147',3.72,2.28,0.02,0,1.3,0.11)
  block(lid,mint,0.04,0.04,0.02,0,2.49,0.11)
  // Tiny inventory dashboard on the display.
  for(let i=0;i<4;i++) block(lid,i===0?mint:'#538c92',0.44,0.075,0.025,-1.49,2.17-i*0.26,0.14)
  block(lid,'#d1fff4',1.4,0.1,0.03,-0.22,2.14,0.14)
  for(let i=0;i<3;i++) block(lid,'#24636b',0.78,0.38,0.025,-0.54+i*0.92,1.69,0.14)
  const heights = [0.33,0.58,0.44,0.77,0.55,0.84,0.98]
  heights.forEach((height,i)=>{
    block(lid,i===6?mint:'#34b6a0',0.24,height,0.025,-0.76+i*0.38,0.33+height/2,0.14)
  })
  for(let i=0;i<4;i++){
    const y=-0.44+i*0.59
    block(desk,i===3?'#bfdfdf':shell,1.53,0.52,2.1,2.17,y,-0.48,0.1)
    block(desk,ink,1.36,0.34,0.06,2.17,y,0.57,0.03)
    for(let j=0;j<5;j++) block(desk,pine,0.045,0.17,0.025,1.65+j*0.1,y,0.61)
    block(desk,mint,0.18,0.055,0.025,2.56,y,0.61)
  }
  const check = new Group()
  desk.add(check)
  check.position.set(2.34,0.14,1.48)
  check.rotation.y=0.25
  block(check,'#10a682',1.17,1.17,0.29,0,0,0,0.14)
  block(check,'#effff8',0.39,0.12,0.07,-0.19,-0.055,0.16,0.03).rotation.z=-0.77
  block(check,'#effff8',0.67,0.12,0.07,0.105,0.052,0.16,0.03).rotation.z=0.83

  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let target=0, frame=0
  function paint(){
    frame=0
    desk.rotation.y+=(target-desk.rotation.y)*0.13
    renderer.render(scene,camera)
    if(Math.abs(target-desk.rotation.y)>0.001) schedule()
  }
  function schedule(){ if(!frame) frame=requestAnimationFrame(paint) }
  function move(event:PointerEvent){
    const box=host.getBoundingClientRect()
    target=reduced.matches ? 0 : ((event.clientX-box.left)/box.width-0.5)*0.55
    schedule()
  }
  function reset(){target=0; schedule()}
  const observer = new ResizeObserver(()=>{
    const {clientWidth:w,clientHeight:h}=host
    if(!w || !h) return
    const height=Math.max(6.5,8.6*h/w)
    camera.top=height/2
    camera.bottom=-camera.top
    camera.right=height*w/h/2
    camera.left=-camera.right
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.75))
    renderer.setSize(w,h,false)
    schedule()
  })
  observer.observe(host)
  host.addEventListener('pointermove',move)
  host.addEventListener('pointerleave',reset)
  renderer.domElement.addEventListener('webglcontextrestored',schedule)
  host.append(renderer.domElement)
  return ()=>{
    observer.disconnect()
    cancelAnimationFrame(frame)
    host.removeEventListener('pointermove',move)
    host.removeEventListener('pointerleave',reset)
    renderer.domElement.removeEventListener('webglcontextrestored',schedule)
    renderer.domElement.remove()
    shapes.forEach(shape=>shape.dispose())
    materials.forEach(material=>material.dispose())
    renderer.dispose()
  }
}
