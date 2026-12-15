"""Tidal basin at the end of the pier, all boats, causeway, ropes and
reflected light share one projection. Camera units below are plate pixels."""
import sys, json, time, random
from math import sin, cos, tau, pi, radians
from pathlib import Path
import bpy, bmesh
from mathutils import Vector
from blender_device_setup import parse_cf_args, configure_cycles_gpu

cf, modes = parse_cf_args()
out = Path(cf.out)
preview = 'preview' in modes
sys.path.insert(0, cf.inputs)
sys.argv = ['bake', '--', '--out', cf.out]
from bake import (
    box, disc, rod, stroke, light, ring, wall, slab, pick, U, join, solid, material,
    batches, local_lights, scene, sky, cam, camera, rgba, oak, walnut, rock,
    iron, bronze, glint, slate, gold, flame, trim, dark, bookpile, manuscript,
)
start = time.perf_counter()
gpu = configure_cycles_gpu(samples=9 if preview else 160, require_gpu=True)
random.seed(5147)
elevation = radians(22)
C, S = cos(elevation), sin(elevation)
camera.ortho_scale=25
cam.location=(0,-40*C,40*S)
cam.rotation_euler=(pi/2-elevation,0,0)
camera.clip_end=150
scene.render.resolution_x, scene.render.resolution_y = (1600,400) if preview else (4800,1200)
scene.cycles.max_bounces=6
scene.cycles.sample_clamp_indirect=8
scene.cycles.adaptive_threshold=.009
scene.render.use_persistent_data=False
sky.inputs[0].default_value=(.30,.50,.83,1)
sky.inputs[1].default_value=.45

def world(x,y,z):
    return x/64,(200-y)/(S*64),z/64

def sun(name, colour, energy, direction):
    data=bpy.data.lights.new(name,'SUN')
    data.color=rgba(colour)[:3]
    data.energy=energy
    data.angle=.20
    ob=bpy.data.objects.new(name,data)
    scene.collection.objects.link(ob)
    ob.rotation_euler=Vector(direction).to_track_quat('Z','Y').to_euler()

sun('Last light','ffce91',2.3,(-.82,.58,.29))
sun('Sky bounce','90ccea',.91,(.42,-.8,.39))
ash=material('Lime mortar','807c76','4f5a6a')
cream=material('Washed canvas','f1e8d8','af997c',freq=7)
verdigris=material('Old copper','286168','112431',.41,.35)
port=material('Livery','b62d24','661621',freq=5)
lead=material('Slate','23384a','141927',.27,.39)
marine=material('Blue enamel','086a7b','0c2636',.11,.37)
kelp=material('Wrack','325449','142728')
rope=material('Tarred hemp','c9a46b','88533a',freq=12)
wallstone=[material('Quay granite',c,'272f42',freq=5) for c in ['677686','88796a','52586a','776961']]
foam=material('Foam','a2d9d6','49858f')
sea=material('Tidal water','18485f','081c32',.56,.145,freq=.57)
lit=material('Gaslight','ffac45',emit=4)
room=material('Open shutters','ffc37a',emit=1.95)

def wire(a,b,sag,r,m):
    stroke([tuple(u+(v-u)*t/24-(sag*t*(24-t)/144 if i==2 else 0)
                  for i,(u,v) in enumerate(zip(a,b))) for t in range(25)],r,m)

def blocks(x,y,z,n,dx=36,dy=13,h=13):
    for i in range(n):
        box(x+dx*i,y,z,dx-.45,dy,h-.35,pick(wallstone),.8)

def roof(x,y,z,w,d,h):
    wall([(x-w/2,z),(x+w/2,z),(x,z+h)],y-d*.5,d,ash)
    for s in [-1,1]:
        for j in range(6):
            t=j/6
            box(x+s*(w/2+4)*t,y,z+h*(1-t)+1,w/5+1,d+5,3,lead,.5,roll=s*.55)
    box(x,y,z+h+2,6,d+7,6,verdigris,.6)

def quay():
    # A wave-scoured mole runs right out of the frame. A flight of steps
    # descends from the keeper's door to the low tide line.
    for row in range(4):
        blocks(169+row%2*12,307,5+12*row,20,35,46,12)
    for i in range(19):
        x=164+i*36
        box(x,307,52,35,49,6,pick(rock),1)
        if i%3==1:
            disc(x,327,55,5,13,iron)
            disc(x,327,67,7,3,bronze)
        if i>9 and i%3:
            box(x,320,75,35,8,37,ash,1.4)
    for j in range(11):
        box(190-j*8,334+j*.65,26-2.4*j,12,13,55-5*j,pick(wallstone),.65)
    # Fallen corner of the seawall under the steps and tide-worn courses.
    for j in range(4):
        box(153+j*10,323,8+j*10,77-j*15,24,11,pick(wallstone),.9)
    for j in range(2):
        box(237,326,7+j*18,108,22,19,pick(wallstone),.9)
    for j in range(5):
        box(238+j*4,329,43+j*2,65-j*2,26,5,pick(wallstone),.9)
    # The tower breaks up as it meets the storm beach.
    for i in range(117):
        x=U(78,815)
        if 102<x<208 or 297<x<417: continue
        y=U(330,356)
        d=U(4,22)
        disc(x,y,-3,d,d*U(.58,1.63),pick(wallstone+[kelp]),6,d*U(.38,.89))
    for i in range(28):
        x=U(113,756)
        y=U(334,358)
        rod((x,y,2),(x+U(5,19),y-.4,1.7),U(.5,1.25),foam,6,.15)
    for j in range(3):
        x=433+j*76
        disc(x,332,0,5,72,oak)
        disc(x,332,68,6,4,iron)
        if j<2: wire((x,332,63),(x+76,332,63),14,1.4,rope)
    # Keeper's house against the tower, then the remains of a roofless shed.
    box(351,301,84,104,37,58,ash,1.5)
    roof(351,301,113,108,37,31)
    box(378,296,141,13,7,40,port,1)
    box(378,296,161,17,10,5,lead,.5)
    for x in [319,349,380]:
        box(x,320,87,18,3,28,lead,.8)
        box(x,322,88,13,1,22,room)
        box(x,323,88,1,1.2,23,walnut)
        box(x,323,89,15,1.2,1,walnut)
    light(351,330,90,28,'ffae59',32)
    # A ladder and its shadow run from the keeper's landing down to the sea.
    for x in [377,394]:
        rod((x,334,3),(x,334,62),1.6,bronze)
        rod((x,334,62),(x,325,57),1.6,bronze)
    for j in range(7):
        rod((377,334,6+j*8),(394,334,6+j*8),1.3,bronze)
    for j in range(10):
        x=512+27*j
        for k in range(2+j%4):
            if 3<j<7: continue
            box(x,301,65+k*19,27,13,19,ash,.8)
    for x in [490,565,721]:
        box(x,301,111,9,12,102,oak,.8)
    rod((490,301,162),(598,305,75),5,oak)
    rod((708,301,153),(821,306,142),5,oak)
    for j in range(9):
        x=500+j*10
        box(x,306,141-j*8,8,40,3,lead,.7,roll=.6)

def tower(x=244,y=297):
    disc(x,y,54,60,12,iron,36,55)
    disc(x,y,66,55,7,trim,36,52)
    for j in range(5):
        r=49-j*4
        z=73+j*27
        disc(x,y,z,r,27,cream if j%2==0 else port,48,r-4)
        for a in [.92,1.92,2.54]:
            u=x+cos(a)*(r-2)
            v=y+sin(a)*(r-2)
            if j==0 or a==2.54 and j<3: continue
            box(u,v,z+12,8,4,16,lead,.7)
            box(u,v+2,z+12,4,2,12,glint if j==3 else dark,.4)
    box(x-8,y+48,91,24,5,38,iron,1)
    box(x-8,y+51,90,17,3,32,marine,.6)
    box(x-8,y+53,98,9,1,9,room)
    for j in range(4):
        box(x-8,y+52+j*3,70-j*4,27+j*3,6,5,ash,.6)
    disc(x,y,208,29,11,lead,32,39)
    disc(x,y,219,43,5,trim,32)
    for k in range(16):
        a=k*tau/16
        disc(x+40*cos(a),y+40*sin(a),223,1,14,iron)
        if k%2==0:
            disc(x+22*cos(a),y+22*sin(a),223,1.4,35,bronze)
    ring(x,y,237,40,1.4,iron)
    disc(x,y,224,20,32,lit,32)
    disc(x,y,256,30,5,lead,32)
    disc(x,y,261,30,18,port,32,3)
    disc(x,y,279,2,14,gold)
    light(x,y+26,240,130,'ffb844',21)
    light(x-21,y+63,97,18,'ffbc6b',11)

def vessel():
    # Port-side view of the ferry. A striped cloth hood, deep hull, wheel
    # house and brass signal bell. A manuscript lies on the loan counter.
    x,y=-238,347
    def rail(w,d,z):
        return [(x-w,y-d,z+4),(x+w*.72,y-d,z+5),(x+w,y-4,z+17),
                (x+w*.87,y+d*.42,z+9),(x+w*.55,y+d,z),(x-w*.96,y+d,z+4)]
    join(rail(128,20,-12),rail(148,28,31),marine,2)
    join(rail(145,27,21),rail(148,28,25),cream,.6)
    join(rail(148,28,31),rail(150,29,35),port,1.3)
    box(x-27,y-2,59,159,41,48,walnut,1.5)
    box(x-27,y+19,63,145,2,27,room)
    for j in range(7): box(x-100+24*j,y+20,62,4,3,34,marine,.5)
    for j in range(14):
        u=x-115+13*j
        c=cream if j%2 else marine
        box(u,y,85,13,55,5,c,.7,tilt=-.085)
        box(u,y+27,78,13,3,9,c,.9)
    # Give the room depth. A book rack, red shade pulls and an open book.
    for j in range(5):
        u=x-91+j*5
        box(u,y+22,57,4,4,14-j%3*2,[marine,port,verdigris][j%3])
    for j in [1,3,5]:
        u=x-100+j*24
        box(u+7,y+21,69+j,14,1,14-j*1.5,cream)
        rod((u+16,y+22,54),(u+16,y+22,74),.8,port)
    box(x-42,y+24,53,38,10,3,walnut)
    for k in [-1,1]:
        box(x-42+k*7,y+24,57,14,9,1.5,cream,.4,roll=-k*.24)
    box(x+67,y-1,68,42,41,59,cream,1)
    box(x+67,y+20,79,34,2,20,lead)
    box(x+67,y+21,80,3,1,19,oak)
    box(x+67,y,99,53,46,5,port,1)
    disc(x+64,y-1,100,2,26,iron)
    wall([(x+64,126),(x+28,121),(x+64,112)],y,1,port)
    disc(x-66,y-4,85,10,25,iron)
    disc(x-66,y-4,109,12,4,bronze)
    for u in [x-95,x+14,x+79]:
        ring(u,y+30,26,12,3.8,port,True)
        for s in [-1,1]:
            box(u+s*12,y+30,26,8,8,6,cream,.5)
    for u in [x-128,x+115]:
        disc(u,y+9,35,1.9,24,bronze)
        disc(u,y+9,59,4,12,lit)
        disc(u,y+9,71,5,3,bronze)
        light(u,y+14,65,11,'ffa72a',9)
    light(x-23,y+35,58,18,'ffbc62',27)
    # The gangplank and breast lines fasten to the pier timbers at y=400.
    for j in range(8):
        box(x-40,370+j*4.6,35-j*2,44,5,4,oak,.5)
    for u in [x-61,x-18]:
        rod((u,369,34),(u,369,54),1.7,bronze)
        rod((u,400,16),(u,400,38),1.7,bronze)
        wire((u,369,54),(u,400,38),4,1.25,rope)
    for u,b in [(x-134,-424),(x+124,-47)]:
        disc(b,397,-14,11,61,oak,14)
        disc(b,397,44,12,6,iron,14)
        for j in range(3): ring(b,397,32+j*3,11,1.5,rope)
        wire((u,365,40),(b,397,37),6,2,rope)

def sea_surface():
    v,f=[],[]
    for j in range(174):
        y=84+2*j
        for i in range(411):
            x=4*i-820
            z=.8*cos(y*.29+sin(x*.045))+.3*sin(x*.195+y*.09)+.37*cos(y*.11-x*.03)+U(-.08,.08)
            v.append((x,y,z))
            k=len(v)-1
            if i and j: f.append((k,k-411,k-412,k-1))
    solid(v,f,sea)

# Ground swells lie under the lantern at the foot of the causeway.
# Compress the cross-section in depth toward the vertical axis.
def place(part, warp):
    counts={b:len(v[0]) for b,v in batches.items()}
    n=len(local_lights)
    part()
    for b,(vs,fs,ms) in batches.items():
        start=counts.get(b,0)
        vs[start:]=[warp(*p) for p in vs[start:]]
    local_lights[n:]=[(*warp(*v[:3]),*v[3:]) for v in local_lights[n:]]

def frontage():
    for i in range(13):
        x=-409+68*i
        box(x,404,8,67,12,19,oak,1)
        for dx in [-18,18]:
            disc(x+dx,402,17,2,2,iron)
    for x in [40,198,369]:
        disc(x,396,-5,11,45,oak,16)
        disc(x,396,39,11,5,iron,16)
        for j in range(3):
            ring(x,396,28+j*3,11,1.9,rope)
    for x,b in [(40,198),(198,369)]:
        wire((x,396,32),(b,396,32),16,2,rope)
    # Loose pennants from the ferry office, salt-bleached to the fold.
    wire((-555,304,110),(-424,397,43),19,1.9,rope)
    for j in range(5):
        t=.065+.175*j
        x=-555+t*131
        y=304+93*t
        z=110-67*t-76*t*(1-t)
        wall([(x,z),(x+20,z-9),(x+3,z-31)],y,1,[port,cream,marine][j%3])
    disc(-555,304,0,9,118,oak)
    for i in range(17):
        x=-784+i*19
        disc(x,265+i*3,0,11,29+i%7*2,oak)

sea_surface()
quay()
place(tower,lambda x,y,z:(244+(x-244)*.88,305+(y-297)*.58,54+(z-54)*.815))
place(vessel,lambda x,y,z:(x,347+(y-347)*(.61 if y<371 else .61+.39*min(1,(y-371)/26))+(x+238)*.058*max(0,min(1,(391-y)/20)),z))
frontage()
for bevel,(vertices,faces,materials) in batches.items():
    me=bpy.data.meshes.new('Saltwater')
    me.from_pydata([world(*v) for v in vertices],[],faces)
    lookup={m:i for i,m in enumerate(dict.fromkeys(materials))}
    for m in lookup: me.materials.append(m)
    me.polygons.foreach_set('material_index',[lookup[m] for m in materials])
    bm=bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
    bm.to_mesh(me)
    bm.free()
    ob=bpy.data.objects.new('Harbour',me)
    scene.collection.objects.link(ob)
    if bevel:
        mod=ob.modifiers.new('Salt wear','BEVEL')
        mod.width=bevel/64
        mod.segments=2
for x,y,z,power,colour,r in local_lights:
    data=bpy.data.lights.new('Lamplight','POINT')
    data.energy=power
    data.color=rgba(colour)[:3]
    data.shadow_soft_size=r/64
    ob=bpy.data.objects.new('Lantern',data)
    scene.collection.objects.link(ob)
    ob.location=world(x,y,z)
scene.render.filepath=str(out/'harbour.png')
if not preview:
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'harbour.blend'),compress=True)
bpy.ops.render.render(write_still=True)
# Camera-visible material matte for painting the distant shore behind
# the broken roofs and in front of the long waves.
for mat in bpy.data.materials:
    if not mat.use_nodes: continue
    nodes=mat.node_tree.nodes
    emit=nodes.new('ShaderNodeEmission')
    emit.inputs[0].default_value=((0,0,0,1) if mat==sea else (1,1,1,1))
    output=next((n for n in nodes if n.type=='OUTPUT_MATERIAL'),None)
    if output: mat.node_tree.links.new(emit.outputs[0],output.inputs[0])
scene.cycles.samples=2
scene.cycles.use_denoising=False
scene.view_settings.view_transform='Standard'
scene.render.filepath=str(out/'foreground.png')
bpy.ops.render.render(write_still=True)
(out/'cycles.json').write_text(json.dumps(dict(gpu,seconds=round(time.perf_counter()-start,3)),indent=2))
