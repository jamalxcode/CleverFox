# CleverFox mascot in 3D (decision 129). Run: blender -b -noaudio --python fox3d.py -- OUT.png SAMPLES HEIGHT hair full|head 9000
# Built from solid shapes fused into one body, colours painted on, fur grown with geometry nodes, rendered in Cycles.
import bpy, bmesh, math, sys
from mathutils import Vector, Matrix
argv = sys.argv[sys.argv.index('--')+1:]
OUT, SAMPLES, RES = argv[0], int(argv[1]), int(argv[2]); HAIR = len(argv)>3 and argv[3]=='hair'
VIEW = argv[4] if len(argv)>4 else 'full'
FURD = float(argv[5]) if len(argv)>5 else 9000
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
def srgb(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple((x/12.92) if x<=0.04045 else ((x+0.055)/1.055)**2.4 for x in c)
ORANGE, CREAM, DARK = srgb('e2490f'), srgb('f5e4d4'), srgb('3b1c12')
up = Vector((0,0,1))
parts = []
def ell(c, r, d=None, roll=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, location=c)
    o = bpy.context.object; o.scale = r
    if d is not None:
        o.rotation_mode='QUATERNION'; o.rotation_quaternion = Vector((1,0,0)).rotation_difference(Vector(d).normalized())
    parts.append(o); return o
def tube(pts, rads):
    for i in range(len(pts)-1):
        a,b = Vector(pts[i]),Vector(pts[i+1]); n = max(2,int((b-a).length/0.04))
        for k in range(n):
            t=k/n; r = rads[i]*(1-t)+rads[i+1]*t; ell(a.lerp(b,t),(r,r,r))
    r=rads[-1]; ell(pts[-1],(r,r,r))

# body (fox faces +x / -y: viewer's right)
ell((0.0, 0.12, 0.85), (0.55, 0.5, 0.8))           # torso
ell((0.06, -0.1, 1.38), (0.4, 0.38, 0.45))        # chest/shoulders
ell((0.1, -0.13, 1.72), (0.32, 0.3, 0.32))         # neck
ell((0.46, 0.05, 0.42), (0.48, 0.58, 0.44))         # right haunch (near)
ell((-0.4, 0.18, 0.42), (0.45, 0.55, 0.42))          # left haunch
ell((0.14, -0.36, 1.3), (0.28, 0.17, 0.45))        # chest fluff
LEGS = [-0.1, 0.25]
for x in LEGS:
    tube([(x,-0.34,0.95),(x+0.01,-0.42,0.45),(x+0.02,-0.45,0.12)],[0.15,0.125,0.115])
    ell((x+0.03,-0.55,0.08),(0.16,0.2,0.085))      # front paws
ell((0.66,-0.22,0.07),(0.16,0.22,0.08)); ell((-0.58,-0.12,0.07),(0.15,0.2,0.08))  # hind paws
# head
H = Vector((0.14,-0.16,2.2)); F = Vector((0.5,-0.86,-0.05)).normalized(); S = F.cross(up).normalized()  # S = fox's right
ell(H,(0.5,0.47,0.44))
ell(H+F*0.34+up*0.03,(0.38,0.32,0.3),F)
ell(H+F*0.68-up*0.1,(0.38,0.17,0.14),F)             # muzzle
ell(H+F*0.15-up*0.25,(0.36,0.33,0.18),F)             # jaw
for s in (1,-1): ell(H+S*0.42*s-up*0.2+F*0.02,(0.26,0.16,0.21),F)   # cheek ruffs
for s in (1,-1): ell(H+S*0.24*s-up*0.4-F*0.05,(0.17,0.15,0.15))     # chin fluff
# tail
tp=[];tr=[]
for i in range(9):
    t=i/8
    tp.append((-0.55-1.2*math.sin(t*math.pi*0.55), 0.5-0.25*t, 0.25+1.75*t**1.1))
    tr.append(0.2+0.56*math.sin(math.pi*min(1,t*1.05+0.08))*(1-0.3*t))
tr[-1]=0.12
tube(tp,tr)
ell(Vector(tp[-1])+Vector((0.22,0,0.12)),(0.2,0.12,0.1),(1,0,0.4))   # tip curl to the right
# fuse
for o in parts: o.select_set(True)
bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.join()
body = bpy.context.object; body.name='Fox'
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
rm = body.modifiers.new('r','REMESH'); rm.mode='VOXEL'; rm.voxel_size=0.018
bpy.ops.object.modifier_apply(modifier='r')
sm = body.modifiers.new('s','SMOOTH'); sm.factor=1.0; sm.iterations=18
bpy.ops.object.modifier_apply(modifier='s')
bpy.ops.object.shade_smooth()

# colour regions: soft ellipsoids, later entries win
def region(c,r,d=None):
    M = Matrix.Identity(3)
    if d is not None: M = Vector((1,0,0)).rotation_difference(Vector(d).normalized()).to_matrix()
    return (Vector(c), Vector(r), M.transposed())
cream = [region((0.14,-0.4,1.35),(0.32,0.24,0.55)), region((0.12,-0.4,0.85),(0.16,0.2,0.35)),
         region(H+F*0.72-up*0.15,(0.42,0.2,0.13),F), region(H+F*0.15-up*0.3,(0.48,0.36,0.18),F),
         region(H+S*0.44-up*0.24,(0.27,0.22,0.24)), region(H-S*0.44-up*0.24,(0.27,0.22,0.24)),
         region(Vector(tp[-1])+Vector((0.05,0,0.0)),(0.55,0.55,0.4))]
dark = [region((x+0.01,-0.43,0.48),(0.2,0.2,0.5)) for x in LEGS] + [region((x+0.03,-0.55,0.08),(0.24,0.28,0.15)) for x in LEGS] + \
       [region((0.66,-0.22,0.07),(0.22,0.28,0.12)), region((-0.58,-0.12,0.07),(0.22,0.26,0.12))]
def w(p,regs):
    best=0
    for c,r,Mt in regs:
        q = Mt@(p-c); d = math.sqrt((q.x/r.x)**2+(q.y/r.y)**2+(q.z/r.z)**2)
        best=max(best, min(1,max(0,(1.15-d)/0.3)))
    return best
ca = body.data.color_attributes.new('Col','FLOAT_COLOR','POINT')
import random; random.seed(3)
for v in body.data.vertices:
    p = v.co; c = Vector(ORANGE)
    # deeper orange underneath, a little variation
    c = c*(0.85+0.15*min(1,max(0,p.z/1.5)))
    a = w(p,cream); c = c.lerp(Vector(CREAM), a)
    b = w(p,dark); c = c.lerp(Vector(DARK), b)
    ca.data[v.index].color = (*c,1)

def principled(name, base=None, rough=0.6, sss=0.0, spec=0.4, coat=0.0, attr=False, sheen=0.0, bump=0.0):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']
    if attr:
        at=nt.nodes.new('ShaderNodeAttribute'); at.attribute_name='Col'; nt.links.new(at.outputs['Color'],b.inputs['Base Color'])
    else: b.inputs['Base Color'].default_value=(*base,1)
    b.inputs['Roughness'].default_value=rough; b.inputs['Subsurface Weight'].default_value=sss
    b.inputs['Subsurface Radius'].default_value=(0.4,0.15,0.08); b.inputs['Subsurface Scale'].default_value=0.05
    b.inputs['Specular IOR Level'].default_value=spec; b.inputs['Coat Weight'].default_value=coat
    b.inputs['Sheen Weight'].default_value=sheen
    if bump:
        n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=220; n.inputs['Detail'].default_value=8
        bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=0.004
        nt.links.new(n.outputs['Fac'],bp.inputs['Height']); nt.links.new(bp.outputs['Normal'],b.inputs['Normal'])
    return m
body.data.materials.append(principled('Fur', attr=True, rough=0.62, sss=0.08, spec=0.3, sheen=0.12, bump=0.3))

# ears (separate, thin, with dark backs and pale insides)
EARS=[]
def ear(base, tip, width, depth=0.13):
    base,tip=Vector(base),Vector(tip); bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=1, radius2=0.0, depth=1)
    o=bpy.context.object; d=tip-base
    o.scale=(width, depth, d.length); o.rotation_mode='QUATERNION'
    o.rotation_quaternion = Vector((0,0,1)).rotation_difference(d.normalized()); o.location=(base+tip)/2
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    sub=o.modifiers.new('sub','SUBSURF'); sub.levels=3; sub.render_levels=3
    ca=o.data.color_attributes.new('Col','FLOAT_COLOR','POINT')
    for v in o.data.vertices:
        t=(v.co-base).dot(d.normalized())/d.length
        c=Vector(ORANGE).lerp(Vector(DARK), min(1,max(0,(t-0.38)/0.1)))
        ca.data[v.index].color=(*c,1)
    o.data.materials.append(body.data.materials[0]); bpy.ops.object.shade_smooth(); EARS.append(o)
    # inner ear
    bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=1, radius2=0.0, depth=1)
    i=bpy.context.object; d2=d*0.64
    i.scale=(width*0.62, depth*0.35, d2.length); i.rotation_mode='QUATERNION'
    i.rotation_quaternion=Vector((0,0,1)).rotation_difference(d2.normalized()); i.location=base+d2/2+Vector((0.02,-depth*0.72,0.02))
    s=i.modifiers.new('sub','SUBSURF'); s.levels=3; s.render_levels=3
    i.data.materials.append(principled('Inner', srgb('f2d3c6'), 0.7, 0.4, 0.2, sheen=0.6, bump=0.3)); bpy.ops.object.shade_smooth()
ear(H+Vector((-0.26,0.08,0.26)), H+Vector((-0.62,0.16,1.25)), 0.3, 0.15)
ear(H+Vector((0.34,0.0,0.28)), H+Vector((0.62,0.04,1.3)), 0.3, 0.15)

# nose
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.07, location=H+F*1.04-up*0.06, segments=48, ring_count=24)
n=bpy.context.object; n.scale=(1.25,1.0,0.9); n.data.materials.append(principled('Nose', srgb('1c1616'), 0.25, spec=0.7)); bpy.ops.object.shade_smooth()
# sunglasses (wayfarer-ish)
glass = principled('Glass', srgb('010101'), 0.08, spec=0.35, coat=0.25)
frame = principled('Frame', srgb('080808'), 0.3, spec=0.4, coat=0.3)
def lensframe(dirv, R, size, m, thick):
    dirv=dirv.normalized(); c=H+up*0.06+dirv*R
    n=(dirv+F*1.2).normalized()
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, location=c); o=bpy.context.object
    o.scale=(size[0], thick, size[1]); o.rotation_mode='QUATERNION'
    # local -y -> n, keep local z near world up
    q1=Vector((0,-1,0)).rotation_difference(n); o.rotation_quaternion=q1
    zl=q1@Vector((0,0,1)); ang=math.atan2(zl.cross(up).dot(n), zl.dot(up)); from mathutils import Quaternion
    o.rotation_quaternion=Quaternion(n, ang)@q1
    o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o, c, n
EY=[]
for s_ in (1,-1):
    d=F*0.9 - S*0.42*s_ + up*0.18
    lensframe(d, 0.6, (0.235,0.15), frame, 0.035)
    o,c,n=lensframe(d, 0.625, (0.21,0.125), glass, 0.03); EY.append((c,n))
(c1,n1),(c2,n2)=EY
mid=(c1+c2)/2+up*0.04+F*0.02
bpy.ops.mesh.primitive_cylinder_add(radius=0.03, depth=(c1-c2).length*0.35, location=mid, vertices=24)
o=bpy.context.object; o.rotation_mode='QUATERNION'; o.rotation_quaternion=up.rotation_difference(c1-c2); o.data.materials.append(frame)
for (c,n),s_ in zip(EY,(1,-1)):
    a=c - S*0.2*s_ + up*0.02; b=H - S*0.4*s_ + up*0.2 - F*0.3
    bpy.ops.mesh.primitive_cylinder_add(radius=0.024, depth=(b-a).length, location=(a+b)/2, vertices=24)
    o=bpy.context.object; o.rotation_mode='QUATERNION'; o.rotation_quaternion=up.rotation_difference(b-a); o.data.materials.append(frame)


# smile: a thin dark curve along the mouth
cu=bpy.data.curves.new('smile','CURVE'); cu.dimensions='3D'; cu.bevel_depth=0.012; cu.bevel_resolution=4
sp=cu.splines.new('POLY'); P=[]
for k in range(9):
    t=k/8; P.append(H+F*(0.45+0.45*t) - S*(0.17*(1-t)) - up*(0.2+0.07*math.sin(math.pi*t*0.9)-0.06*t*t))
sp.points.add(len(P)-1)
for p_,v in zip(sp.points,P): p_.co=(*v,1)
so=bpy.data.objects.new('smile',cu); sc.collection.objects.link(so); cu.materials.append(principled('Mouth', srgb('2a1410'), 0.6))
# hair
def fur(target, density, length, radius, droop=0.45):
    fo=bpy.data.objects.new('FurCurves', bpy.data.hair_curves.new('FurCurves')); sc.collection.objects.link(fo)
    fo.data.materials.append(hairmat)
    md=fo.modifiers.new('fur','NODES'); ng=bpy.data.node_groups.new('Fur','GeometryNodeTree'); md.node_group=ng
    ng.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
    ng.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    N=ng.nodes; L=ng.links
    gi=N.new('NodeGroupInput'); go=N.new('NodeGroupOutput')
    dist=N.new('GeometryNodeDistributePointsOnFaces'); dist.inputs['Density'].default_value=density; dist.inputs['Seed'].default_value=7
    oi=N.new('GeometryNodeObjectInfo'); oi.inputs['Object'].default_value=target; oi.transform_space='RELATIVE'
    L.new(oi.outputs['Geometry'], dist.inputs['Mesh'])
    line=N.new('GeometryNodeCurvePrimitiveLine'); line.inputs['Start'].default_value=(0,0,0); line.inputs['End'].default_value=(0,0,1)
    res=N.new('GeometryNodeResampleCurve'); res.inputs['Count'].default_value=4; L.new(line.outputs[0], res.inputs['Curve'])
    # direction: normal blended with gravity plus noise
    nrm=N.new('GeometryNodeInputNormal')
    sc_=N.new('ShaderNodeVectorMath'); sc_.operation='SCALE'; sc_.inputs['Scale'].default_value=1-droop; L.new(dist.outputs['Normal'], sc_.inputs[0])
    rnd=N.new('FunctionNodeRandomValue'); rnd.data_type='FLOAT_VECTOR'; rnd.inputs['Min'].default_value=(-0.35,-0.35,-0.35); rnd.inputs['Max'].default_value=(0.35,0.35,0.35)
    add=N.new('ShaderNodeVectorMath'); add.operation='ADD'; L.new(sc_.outputs[0], add.inputs[0]); add.inputs[1].default_value=(0,0.12,-droop)
    add2=N.new('ShaderNodeVectorMath'); add2.operation='ADD'; L.new(add.outputs[0], add2.inputs[0]); L.new(rnd.outputs['Value'], add2.inputs[1])
    nz=N.new('ShaderNodeVectorMath'); nz.operation='NORMALIZE'; L.new(add2.outputs[0], nz.inputs[0])
    align=N.new('FunctionNodeAlignEulerToVector'); align.axis='Z'; L.new(nz.outputs[0], align.inputs['Vector'])
    rl=N.new('FunctionNodeRandomValue'); rl.data_type='FLOAT'; rl.inputs['Min'].default_value=length*0.6; rl.inputs['Max'].default_value=length*1.25
    inst=N.new('GeometryNodeInstanceOnPoints'); L.new(dist.outputs['Points'], inst.inputs['Points']); L.new(res.outputs[0], inst.inputs['Instance'])
    L.new(align.outputs[0], inst.inputs['Rotation']); L.new(rl.outputs[1], inst.inputs['Scale'])
    real=N.new('GeometryNodeRealizeInstances'); L.new(inst.outputs[0], real.inputs[0])
    par=N.new('GeometryNodeSplineParameter'); mr=N.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value=radius; mr.inputs['To Max'].default_value=radius*0.15
    L.new(par.outputs['Factor'], mr.inputs['Value'])
    srad=N.new('GeometryNodeSetCurveRadius'); L.new(real.outputs[0], srad.inputs['Curve']); L.new(mr.outputs['Result'], srad.inputs['Radius'])
    smat=N.new('GeometryNodeSetMaterial'); L.new(srad.outputs[0], smat.inputs['Geometry']); smat.inputs['Material'].default_value=hairmat
    L.new(smat.outputs[0], go.inputs[0])
if HAIR:
    hairmat=bpy.data.materials.new('Hair'); hairmat.use_nodes=True; nt=hairmat.node_tree; out=nt.nodes['Material Output']
    nt.nodes.remove(nt.nodes['Principled BSDF'])
    hb=nt.nodes.new('ShaderNodeBsdfHairPrincipled'); hb.parametrization='COLOR'
    at=nt.nodes.new('ShaderNodeAttribute'); at.attribute_name='Col'
    # hair colour a touch lighter at the tips
    hsv=nt.nodes.new('ShaderNodeHueSaturation'); hsv.inputs['Value'].default_value=0.85; hsv.inputs['Saturation'].default_value=1.0; hsv.inputs['Hue'].default_value=0.497; nt.links.new(at.outputs['Color'], hsv.inputs['Color'])
    nt.links.new(hsv.outputs['Color'], hb.inputs['Color'])
    hb.inputs['Roughness'].default_value=0.35; hb.inputs['Radial Roughness'].default_value=0.5; hb.inputs['Coat'].default_value=0.1
    nt.links.new(hb.outputs[0], out.inputs['Surface'])
    fur(body, FURD, 0.06, 0.005)
    for e in EARS: fur(e, FURD*1.3, 0.025, 0.004, droop=0.15)

# camera & light
cam=bpy.data.cameras.new('cam'); cam.lens=60; co=bpy.data.objects.new('cam',cam); sc.collection.objects.link(co); sc.camera=co
if VIEW=='head':
    co.location=Vector((0.6,-6.5,2.6)); tgt=Vector((0.12,0,2.35)); cam.lens=95
else:
    co.location=Vector((0.9,-10,2.6)); tgt=Vector((-0.15,0,1.62))
co.rotation_euler=(tgt-co.location).to_track_quat('-Z','Y').to_euler()
def light(loc,energy,size,col):
    l=bpy.data.lights.new('L','AREA'); l.energy=energy; l.size=size; l.color=col
    o=bpy.data.objects.new('L',l); sc.collection.objects.link(o); o.location=loc
    o.rotation_euler=(Vector((0,0,1.5))-Vector(loc)).to_track_quat('-Z','Y').to_euler()
light((-4,-6,6),2200,5,(1,0.95,0.88)); light((6,-5,2.5),700,6,(0.85,0.9,1)); light((1,6,5),1800,3,(1,0.92,0.85))
wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; bg=wd.node_tree.nodes['Background']; bg.inputs['Color'].default_value=(0.85,0.87,0.9,1); bg.inputs['Strength'].default_value=0.4
bpy.ops.mesh.primitive_plane_add(size=30); bpy.context.object.is_shadow_catcher=True
sc.render.engine='CYCLES'; sc.cycles.samples=SAMPLES; sc.cycles.use_denoising=False; sc.cycles.device='CPU'
sc.render.film_transparent=True; sc.view_settings.view_transform='Filmic'; sc.view_settings.look='Medium High Contrast'
sc.render.resolution_x=int(RES*(1 if VIEW=='head' else 0.87)); sc.render.resolution_y=RES
sc.render.filepath=OUT; sc.render.image_settings.color_mode='RGBA'
bpy.ops.render.render(write_still=True)
