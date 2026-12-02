# Builds assets/tiles/cpu.webp, net.webp, keeper.webp and challenge.webp (the gold gamepad, globe, crowned glove and three stars on a banner) from the frame and
# dark leather of settings.webp. Needs numpy, opencv and Pillow.  python3 make-home-tile-art.py [cpu net keeper challenge]   (OUT=/tmp/x/ to write elsewhere)
import numpy as np,cv2
from PIL import Image
import os
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','assets','tiles')+os.sep
S=2
OUT=os.environ.get('OUT')or R
def gold(mask,light=(-.5,-.7,.55),B=6):
    m=(mask>.5).astype(np.uint8)
    d=cv2.distanceTransform(m,cv2.DIST_L2,5).astype(np.float32)
    h=np.clip(d/(B*S),0,1);h=np.sin(h*np.pi/2)*B*S*.9
    h=cv2.GaussianBlur(h,(0,0),1.6)
    gx=cv2.Sobel(h,cv2.CV_32F,1,0,ksize=3)/8;gy=cv2.Sobel(h,cv2.CV_32F,0,1,ksize=3)/8
    n=np.dstack([-gx*3.0,-gy*3.0,np.ones_like(h)]);n/=np.linalg.norm(n,axis=2,keepdims=True)
    L=np.array(light,np.float32);L/=np.linalg.norm(L)
    dif=np.clip((n*L).sum(2),0,1)
    Hh=L+np.array([0,0,1],np.float32);Hh/=np.linalg.norm(Hh);spec=np.clip((n*Hh).sum(2),0,1)**38
    H,W=m.shape;yy=np.linspace(0,1,H)[:,None]
    s=np.clip(.18+.72*dif+.12*(1-yy),0,1)
    ramp=np.array([[70,44,8],[150,96,16],[214,152,34],[255,214,98],[255,244,190]],np.float32);xs=np.array([0,.3,.55,.8,1])
    col=np.dstack([np.interp(s,xs,ramp[:,i]) for i in range(3)])
    col=col+spec[...,None]*np.array([255,240,190],np.float32)*.7
    rim=np.clip(1-d/(1.6*S),0,1)[...,None]
    col=col*(1-.45*rim)
    return np.clip(col,0,255),cv2.GaussianBlur(mask.astype(np.float32),(0,0),1.1)
def shape_circle(canvas,c,r,v=1):cv2.circle(canvas,c,r,v,-1,cv2.LINE_AA)
K=.64
def p(n):return int(round(n*S*K))
def gamepad():
    W,H=405*S,300*S;M=np.zeros((H,W),np.float32)
    cx,cy=W//2,int(H*.52)
    body=np.zeros_like(M)
    cv2.rectangle(body,(cx-p(190)//1,cy-p(80)),(cx+p(190)//1,cy+p(25)),1,-1)
    for sx in (-1,1):
        cv2.ellipse(body,(cx+sx*p(150),cy-p(18)),(p(70),p(78)),0,0,360,1,-1)
        cv2.ellipse(body,(cx+sx*p(140),cy+p(48)),(p(50),p(82)),sx*-24,0,360,1,-1)
    body=cv2.GaussianBlur(body,(0,0),7);body=(body>.5).astype(np.float32)
    det=np.zeros_like(M)
    # d-pad
    dx,dy=cx-p(122),cy-p(30);cv2.rectangle(det,(dx-p(17),dy-p(52)),(dx+p(17),dy+p(52)),1,-1);cv2.rectangle(det,(dx-p(52),dy-p(17)),(dx+p(52),dy+p(17)),1,-1)
    # buttons
    bx,by=cx+p(122),cy-p(30)
    for ox,oy in ((0,-40),(0,40),(-40,0),(40,0)):cv2.circle(det,(bx+ox*S,by+oy*S),p(19),1,-1,cv2.LINE_AA)
    # sticks
    for sx in (-1,1):cv2.circle(det,(cx+sx*p(52),cy+p(34)),p(31),1,-1,cv2.LINE_AA)
    # centre pills
    for sx in (-1,1):cv2.ellipse(det,(cx+sx*p(26),cy-p(62)),(p(14),p(7)),0,0,360,1,-1,cv2.LINE_AA)
    gap=cv2.dilate(det,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(p(15),p(15))))
    mask=np.clip(body*(1-gap)+det,0,1)
    # stick inner ring (cut) for depth
    for sx in (-1,1):
        ring=np.zeros_like(M);cv2.circle(ring,(cx+sx*p(52),cy+p(34)),p(18),1,-1,cv2.LINE_AA);rg=cv2.dilate(ring,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(p(7),p(7))))-ring
        mask=np.clip(mask-rg,0,1)
    return mask
def globe():
    W,H=405*S,300*S;M=np.zeros((H,W),np.float32);cx,cy=W//2,H//2;r=p(118)
    cv2.circle(M,(cx,cy),r,1,-1,cv2.LINE_AA)
    cut=np.zeros_like(M);t=int(p(8))
    cv2.line(cut,(cx,cy-r),(cx,cy+r),1,t,cv2.LINE_AA);cv2.line(cut,(cx-r,cy),(cx+r,cy),1,t,cv2.LINE_AA)
    cv2.ellipse(cut,(cx,cy),(int(r*.52),r),0,0,360,1,t,cv2.LINE_AA)
    for k in (-.5,.5):
        y=int(cy+k*r);hw=int(np.sqrt(r*r-(k*r)**2));cv2.ellipse(cut,(cx,y),(hw,int(r*.16)),0,0 if k>0 else 180,180 if k>0 else 360,1,t,cv2.LINE_AA)
    mask=M*(1-np.clip(cut,0,1))
    # orbit ring: one tilted ellipse band, shaded once (so there is no seam). Its far half passes BEHIND the globe (the globe hides it), its
    # near half passes IN FRONT of the globe, with a thin dark gap where it crosses the globe so it reads as lying on top of it.
    ang=-20.0;ring=np.zeros_like(M);cv2.ellipse(ring,(cx,cy),(int(r*1.30),int(r*.30)),ang,0,360,1,int(p(12)),cv2.LINE_AA)
    a=np.deg2rad(ang);nx,ny=-np.sin(a),np.cos(a)          # the ring's "down": the side that faces us
    yy,xx=np.mgrid[0:H,0:W];side=(xx-cx)*nx+(yy-cy)*ny
    front=np.clip(side/1.5+.5,0,1).astype(np.float32);back=1-front
    disc=np.zeros_like(M);cv2.circle(disc,(cx,cy),r+int(p(3)),1,-1,cv2.LINE_AA)
    behind=back*(1-np.clip(disc,0,1))                      # the far half, wherever the globe does not cover it
    gap=cv2.dilate(ring*front,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(int(p(9))|1,int(p(9))|1)))   # where the near half lies on the globe
    mask=mask*(1-np.clip(gap,0,1)*np.clip(disc,0,1))
    return [(ring,behind),(mask,None),(ring,front)]
def blobify(m,r=5):
    """round the corners of a hard-edged shape (blur, then threshold): the same trick the gamepad uses"""
    return (cv2.GaussianBlur(m,(0,0),r)>.5).astype(np.float32)
def keeper():
    """a goalkeeper's glove, palm to us, with a crown above the fingers: the king of the goalkeepers"""
    W,H=405*S,300*S;u=S*.52                      # one unit in pixels
    ox,oy=W/2-22*u,366                           # the palm's centre line (the thumb makes the glove lean right, so it is shifted back); 362 centres crown-to-cuff in the hero zone
    X=lambda x:int(round(ox+x*u));Y=lambda y:int(round(oy+y*u));Rr=lambda r:max(1,int(round(r*u)))
    def rrect(m,x0,y0,x1,y1,r,v=1):
        cv2.rectangle(m,(X(x0)+Rr(r),Y(y0)),(X(x1)-Rr(r),Y(y1)),v,-1);cv2.rectangle(m,(X(x0),Y(y0)+Rr(r)),(X(x1),Y(y1)-Rr(r)),v,-1)
        for cx_,cy_ in ((x0+r,y0+r),(x1-r,y0+r),(x0+r,y1-r),(x1-r,y1-r)):cv2.circle(m,(X(cx_),Y(cy_)),Rr(r),v,-1,cv2.LINE_AA)
    g=np.zeros((H,W),np.float32)
    rrect(g,-100,-10,100,122,34)                                    # palm
    for cxf,top in ((-75,-70),(-25,-106),(25,-118),(75,-100)):      # four fingers, the middle ones tallest
        rrect(g,cxf-21,top,cxf+21,14,21)
    cv2.line(g,(X(104),Y(84)),(X(146),Y(14)),1,Rr(44),cv2.LINE_AA);cv2.circle(g,(X(146),Y(14)),Rr(22),1,-1,cv2.LINE_AA)   # the thumb
    rrect(g,-86,132,86,172,14)                                      # the cuff
    g=blobify(g,Rr(2.5))
    cut=np.zeros_like(g)
    cv2.line(cut,(X(-98),Y(-6)),(X(100),Y(-6)),1,Rr(5),cv2.LINE_AA)  # where the fingers meet the palm
    for cxf,top in ((-25,-106),(25,-118),(75,-100),(-75,-70)):       # the joint of each finger
        y=top+52;cv2.line(cut,(X(cxf-20),Y(y)),(X(cxf+20),Y(y)),1,Rr(4),cv2.LINE_AA)
    ball=np.zeros_like(g);cv2.circle(ball,(X(0),Y(62)),Rr(40),1,-1,cv2.LINE_AA);ball2=np.zeros_like(g);cv2.circle(ball2,(X(0),Y(62)),Rr(33),1,-1,cv2.LINE_AA)
    pent=np.zeros_like(g);cv2.fillPoly(pent,[np.array([[X(16*np.cos(np.deg2rad(-90+k*72))),Y(62+16*np.sin(np.deg2rad(-90+k*72)))] for k in range(5)],np.int32)],1,cv2.LINE_AA)
    cut=np.clip(cut+np.clip(ball-ball2,0,1)+pent,0,1)                # a ball in the palm: a groove round it and its centre patch
    cv2.line(cut,(X(-90),Y(126)),(X(90),Y(126)),1,Rr(6),cv2.LINE_AA)  # the gap above the cuff
    cv2.line(cut,(X(-30),Y(152)),(X(30),Y(152)),1,Rr(5),cv2.LINE_AA)  # the strap
    glove=np.clip(g*(1-np.clip(cut,0,1)),0,1)
    c=np.zeros_like(g)
    pts=np.array([[-80,-128],[-80,-200],[-40,-170],[0,-214],[40,-170],[80,-200],[80,-128]],np.float32)
    cv2.fillPoly(c,[np.array([[X(x),Y(y)] for x,y in pts],np.int32)],1,cv2.LINE_AA)
    for x,y in ((-80,-204),(0,-220),(80,-204)):cv2.circle(c,(X(x),Y(y)),Rr(11),1,-1,cv2.LINE_AA)
    c=blobify(c,Rr(2.2));ccut=np.zeros_like(c)
    cv2.line(ccut,(X(-90),Y(-158)),(X(90),Y(-158)),1,Rr(4.5),cv2.LINE_AA)
    for x in (-40,0,40):cv2.circle(ccut,(X(x),Y(-143)),Rr(7.5),1,-1,cv2.LINE_AA)
    crown=np.clip(c*(1-np.clip(ccut,0,1)),0,1)
    return [glove,crown]
def star_poly(cx,cy,R,rot=0.0,ratio=.5):
    pts=[]
    for k in range(10):
        r=R if k%2==0 else R*ratio;a=np.deg2rad(rot-90+k*36);pts.append((cx+r*np.cos(a),cy+r*np.sin(a)))
    return pts
def challenge():
    """three stars over a banner: the stars of the scenarios, kept"""
    W,H=405*S,300*S;u=S*.76
    ox,oy=W/2,334
    X=lambda x:int(round(ox+x*u));Y=lambda y:int(round(oy+y*u));Rr=lambda r:max(1,int(round(r*u)))
    st=np.zeros((H,W),np.float32)
    for cx_,cy_,R,rot in ((-122,-4,56,-14),(122,-4,56,14),(0,-44,82,0)):
        cv2.fillPoly(st,[np.array([[X(x),Y(y)] for x,y in star_poly(cx_,cy_,R,rot)],np.int32)],1,cv2.LINE_AA)
    st=blobify(st,Rr(3.2))
    gap=np.zeros_like(st)
    cv2.fillPoly(gap,[np.array([[X(x),Y(y)] for x,y in star_poly(0,-44,82,0)],np.int32)],1,cv2.LINE_AA)
    gap=cv2.dilate(gap,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(Rr(9)|1,Rr(9)|1)))
    side=np.clip(st*(1-gap),0,1)                                     # the small stars stay clear of the big one
    big=np.zeros_like(st);cv2.fillPoly(big,[np.array([[X(x),Y(y)] for x,y in star_poly(0,-44,82,0)],np.int32)],1,cv2.LINE_AA);big=blobify(big,Rr(3.2))
    inner=np.zeros_like(st);cv2.fillPoly(inner,[np.array([[X(x),Y(y)] for x,y in star_poly(0,-44,50,0)],np.int32)],1,cv2.LINE_AA);inner=blobify(inner,Rr(2))
    ring=np.clip(cv2.dilate(inner,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(Rr(5)|1,Rr(5)|1)))-inner,0,1)
    big=np.clip(big*(1-ring),0,1)                                    # a groove inside the big star
    b=np.zeros_like(st)
    body=np.array([[-158,76],[-116,76],[-116,70],[116,70],[116,76],[158,76],[134,104],[158,132],[116,132],[116,126],[-116,126],[-116,132],[-158,132],[-134,104]],np.float32)
    cv2.fillPoly(b,[np.array([[X(x),Y(y)] for x,y in body],np.int32)],1,cv2.LINE_AA);b=blobify(b,Rr(2.2))
    bcut=np.zeros_like(b)
    for y in (84,118):cv2.line(bcut,(X(-104),Y(y)),(X(104),Y(y)),1,Rr(3.5),cv2.LINE_AA)
    for sx in (-1,1):cv2.line(bcut,(X(sx*116),Y(70)),(X(sx*116),Y(132)),1,Rr(6),cv2.LINE_AA)
    med=np.zeros_like(st);cv2.circle(med,(X(0),Y(101)),Rr(40),1,-1,cv2.LINE_AA)
    around=cv2.dilate(med,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(Rr(15)|1,Rr(15)|1)))
    banner=np.clip(b*(1-np.clip(bcut,0,1))*(1-around),0,1)
    m2=np.zeros_like(st);cv2.circle(m2,(X(0),Y(101)),Rr(31),1,-1,cv2.LINE_AA);m3=np.zeros_like(st);cv2.circle(m3,(X(0),Y(101)),Rr(25),1,-1,cv2.LINE_AA)
    pn=np.zeros_like(st);cv2.fillPoly(pn,[np.array([[X(13*np.cos(np.deg2rad(-90+k*72))),Y(101+13*np.sin(np.deg2rad(-90+k*72)))] for k in range(5)],np.int32)],1,cv2.LINE_AA)
    medal=np.clip(med*(1-np.clip(m2-m3,0,1))*(1-pn),0,1)           # a medallion over the ribbon, with a ball's centre patch
    return [banner,side,big,medal]
def tile(name,accent,icon_fn):
    base=np.asarray(Image.open(R+'settings.webp').convert('RGBA')).copy();h,w=base.shape[:2]
    rgb=cv2.cvtColor(base[...,:3],cv2.COLOR_RGB2BGR)
    # erase the gear: inpaint every bright pixel in the icon zone
    zone=np.zeros((h,w),np.uint8);zone[20:235,60:345]=1
    bright=(cv2.cvtColor(rgb,cv2.COLOR_BGR2GRAY)>46).astype(np.uint8)*zone
    bright=cv2.dilate(bright,np.ones((9,9),np.uint8))
    clean=cv2.inpaint(rgb,bright,9,cv2.INPAINT_TELEA)
    clean=cv2.GaussianBlur(clean,(0,0),.6)
    rng=np.random.default_rng(3);noise=rng.normal(0,2.2,(h,w,1)).astype(np.float32)
    clean=np.clip(clean.astype(np.float32)+noise*(bright[...,None]>0),0,255)
    art=cv2.cvtColor(clean.astype(np.uint8),cv2.COLOR_BGR2RGB).astype(np.float32)
    # accent glow behind the icon
    yy,xx=np.mgrid[0:h,0:w];g=np.exp(-(((xx-w/2)/120)**2+((yy-128)/95)**2))[...,None]
    art=art*(1-.55*g)+np.array(accent,np.float32)*.55*g*np.array([1,1,1],np.float32)*(.55+.0)
    art=np.clip(art,0,255)
    res=icon_fn()
    # render icon pieces at 2x then shrink
    layers=res if isinstance(res,(tuple,list)) else (res,)
    big=np.zeros((300*S,405*S,3),np.float32);alpha=np.zeros((300*S,405*S),np.float32)
    shadow=np.zeros((300*S,405*S),np.float32);glow=np.zeros((300*S,405*S),np.float32)
    for mk in layers:
        cover=None
        if isinstance(mk,tuple):mk,cover=mk
        col,a=gold(mk)
        if cover is not None:a=a*cover;mk=mk*cover
        aa=a[...,None];big=big*(1-aa)+col*aa;alpha=np.clip(alpha+a*(1-alpha),0,1)
        shadow=np.maximum(shadow,mk);glow=np.maximum(glow,mk)
    sh=cv2.GaussianBlur(shadow,(0,0),9*S/2);sh=np.roll(np.roll(sh,10*S//2,0),5*S//2,1)
    gl=cv2.GaussianBlur(glow,(0,0),16*S/2)
    def down(x):return cv2.resize(x,(405,300),interpolation=cv2.INTER_AREA)
    big_s=down(big);al_s=down(alpha);sh_s=down(sh);gl_s=down(gl)
    # place into the tile: icon canvas (405x300) sits at top, y offset -10
    oy=-42;out=art.copy()
    def put(layer,y0=oy):
        L=np.zeros((h,w)+layer.shape[2:],np.float32);ys=max(0,y0);ye=min(h,y0+300)
        L[ys:ye,:405 if w>=405 else w]=layer[ys-y0:ye-y0,:min(405,w)];return L
    SH=put(sh_s);GL=put(gl_s);AL=put(al_s);BG=put(big_s)
    out=out*(1-.62*SH[...,None])
    out=out+GL[...,None]*np.array(accent,np.float32)*.22+GL[...,None]*np.array([255,190,60],np.float32)*.10
    out=out*(1-AL[...,None])+BG*AL[...,None]
    final=np.dstack([np.clip(out,0,255).astype(np.uint8),base[...,3]])
    # keep original frame/plate: take pixels outside the icon zone from the original
    keep=np.ones((h,w),np.float32);keep[18:238,60:345]=0
    keep=cv2.GaussianBlur(keep,(0,0),2);orig=base.astype(np.float32)
    f=final.astype(np.float32);f[...,:3]=orig[...,:3]*keep[...,None]+f[...,:3]*(1-keep[...,None]);f[...,3]=orig[...,3]
    Image.fromarray(np.clip(f,0,255).astype(np.uint8),'RGBA').save(OUT+name+'.webp',quality=90,method=6,lossless=False)
ALL={'cpu':((150,24,40),gamepad),'net':((20,90,150),globe),'keeper':((22,120,64),keeper),'challenge':((200,96,16),challenge)}
import sys
names=sys.argv[1:] or list(ALL)
for n in names:tile(n,*ALL[n])
# preview with neighbours
ims=[Image.open((OUT if f in names else R)+f+'.webp').convert('RGB') for f in (names+['settings','prac'])[:4]]
m=Image.new('RGB',(820,740))
for k,i in enumerate(ims):m.paste(i.resize((400,int(400*i.height/i.width))),((k%2)*410,(k//2)*370))
m.save('/tmp/home-tiles-preview.png')
