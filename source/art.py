import cairocffi as cairo, numpy as np, cv2, math, random, os
W,H=900,1125
OUT=os.path.join(os.path.dirname(__file__),'..','site','assets','img')
def rgb(h): return np.array([int(h[i:i+2],16)/255 for i in (0,2,4)])
def art(name,bg,cols,seed,kind):
    r=random.Random(seed)
    s=cairo.ImageSurface(cairo.FORMAT_ARGB32,W,H); c=cairo.Context(s)
    c.set_source_rgb(*rgb(bg)); c.paint()
    g=cairo.RadialGradient(W*.62,H*.3,20,W*.62,H*.3,H*.8)
    g.add_color_stop_rgba(0,*rgb(cols[1]),.45); g.add_color_stop_rgba(1,*rgb(cols[1]),0)
    c.set_source(g); c.paint()
    locks=[(r.random(),r.random()) for _ in range(9)]
    N=2600
    for i in range(N):
        k=i/N
        li=r.randrange(9); a,b=locks[li]
        j=r.gauss(0,.035)
        u=(li+.5)/9+j
        def p(t):
            if kind=='wave':   return (W*(u*1.3-.15+.13*math.sin(t*5.2+u*4+a)), H*(t*1.2-.1))
            if kind=='curl':   return (W*(u*1.1-.05+.055*math.sin(t*15+a*1.6+u*3)+.12*t*t), H*(t*1.2-.1))
            if kind=='sleek':  return (W*(u*1.2-.1+.35*(t-.5)**2+.02*a*math.sin(t*3)), H*(t*1.2-.1))
            if kind=='swirl':
                ang=t*4.6+u*2.2; rad=(.08+u*.9)*W*(1-.25*t)
                return (W*.72+rad*math.cos(ang), H*.55+rad*1.1*math.sin(ang))
        col=rgb(cols[min(len(cols)-1,int(abs(r.gauss(0,1))*1.2))])
        shade=.55+.6*k
        col=np.clip(col*shade,0,1)
        c.set_source_rgba(col[0],col[1],col[2],r.uniform(.25,.75)); c.set_line_width(r.uniform(.5,2.2))
        c.move_to(*p(0))
        for n in range(1,61): c.line_to(*p(n/60))
        c.stroke()
    s.flush()
    img=np.frombuffer(s.get_data(),np.uint8).reshape(H,W,4)[:,:,:3].copy()
    small=cv2.resize(img,(W//4,H//4))
    glow=cv2.resize(cv2.GaussianBlur(small,(0,0),7),(W,H))
    img=cv2.addWeighted(img,1,glow,.22,0)
    yy,xx=np.mgrid[0:H,0:W]
    sheen=np.exp(-((yy-H*.42-60*np.sin(xx/170))/110.0)**2)*.38
    lum=img.astype(np.float32)
    lum=lum+(255-lum)*(sheen[...,None]*(lum/255))
    noise=np.random.default_rng(seed).normal(0,3,(H,W,1))
    cv2.imwrite(f'{OUT}/{name}.webp',np.clip(lum+noise,0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,80])
art('cut','1c1016',['6b4a3a','a8785a','d9b08c'],1,'sleek')
art('color','2a0f1c',['8c2f47','c4586a','e8a08f'],2,'wave')
art('care','3a2a22',['b58d6a','e4c9ab','8a6248'],13,'wave')
art('style','14100f',['9a6b3f','d29a56','f1d3a0'],4,'curl')
art('bride','d8c6c0',['f3e4cf','c9a27e','fff6ea'],5,'wave')
