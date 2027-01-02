"""Rome. Local origin at the rotunda. North points out through the portico.
A procedural approximation, including the porch inscription in cut strokes."""
from math import sin, cos, pi
from shape import Shape

def inscription(s):
    # Each digit selects a point on a 3 by 3 grid of the letter.
    glyphs = dict(M='06482', A='072 35', G='86025 45', R='06853 42',
                  I='17', P='06853', L='602', F='068 34', C='8602', O='06820',
                  S='863520', E='8602 34', V='618', T='68 71')
    line='M·AGRIPPA·L·F·COS·TERTIVM·FECIT'
    for i,c in enumerate(line):
        x=((len(line)-1)/2-i)*.86
        if c=='·':
            s.box(x,50.49,19.23,.14,.06,.14,'#46352b')
            continue
        for path in glyphs[c].split():
            points=[(x-(int(n)%3-1)*.305,50.49,18.77+int(n)//3*.56) for n in path]
            s.tube(points,.067,'#483728',4)

def make(out):
    s=Shape()
    stone, edge, dark, clay = '#c9ae87','#ead9b5','#786048','#a16a51'
    # Drum, brick bands and the stepped spring of the dome.
    s.turned(0,0,[(28.4,-2),(28.4,31.5)],clay,80)
    for z in (2,14,23,30.8):
        s.turned(0,0,[(28.45,z),(28.95,z+.32),(28.95,z+.55),(28.4,z+.67)],stone,80,top=False)
    for i in range(6):
        r=27.6-i*1.23
        s.turned(0,0,[(r,31.4+i*.69),(r,32.15+i*.69)],'#b8a387',80)
    dome=[(21*cos(a),35.2+9.6*sin(a)) for a in (i*1.36/18 for i in range(19))]
    s.turned(0,0,dome,'#97938b',96,top=False)
    for i in range(32):
        a=i*pi/16
        s.tube([(r*cos(a),r*sin(a),h+.025) for r,h in dome[::2]],.085,'#b6b1a4',4)
    s.turned(0,0,[(4.5,44.5),(4.55,44.85),(4.23,44.85),(4.23,44.2)],'#c0a875',64,top=False)
    s.turned(0,0,[(4.26,44.1),(4.26,44.22)],'#282321',64)
    # Recessed bronze door and the two masonry wings behind the porch.
    s.box(0,24,0,34,12,25,clay)
    # The brick attic behind the lower gable, with its projecting trim.
    s.box(0,23,25,35,11,3,clay)
    for z in (24.85,27.7):
        s.box(0,23,z,35.6,11.5,.36,stone)
    s.tri((-17.5,28.68,26.5),(0,28.68,32.1),(17.5,28.68,26.5),clay)
    for k in (-1,1):
        s.tube([(0,28.85,32.1),(k*17.5,28.85,26.5)],.25,stone,6)
    for x in (-11,11):
        s.box(x,31,.6,11,3,16,'#83644c')
        s.box(x,32.6,.8,6,.3,12,'#4b392c')
    s.box(0,30.3,.5,8,1,14,dark)
    s.box(0,31,.6,6,.5,12,'#342b20')
    for i in range(4):
        s.box(0,40,-1+i*.42,36.4-i*.42,23-i*.42,.48,stone)
    for y in (48.6,43.6,38.6):
        for i in (range(8) if y==48.6 else (0,2,5,7)):
            x=(i-3.5)*4.64
            s.box(x,y,.74,2.22,2.22,.46,stone)
            s.turned(x,y,[(1.1,1.18),(1.12,1.43),(.94,1.66),(.91,2),(.83,13.3),(.92,13.5)],
                     ['#998779','#948578','#ab9680','#a49382'][i%4],16)
            s.turned(x,y,[(.86,13.5),(1.05,14.1),(.94,14.2),(1.32,14.95)],stone,12)
            for k in range(8):
                a=k*pi/4
                s.turned(x+cos(a),y+sin(a),[(.08,13.65),(.32,14.4),(.18,14.8)],edge,5)
            s.box(x,y,14.96,2.58,2.58,.47,edge)
    # Deep soffit, architrave, relief mouldings, frieze and dentils.
    s.box(0,40,15.4,35,20,1.4,dark)
    for x in range(-16,17,2):
        s.box(x,40,15.24,.22,19,.27,stone)
    for z,w,d,h,c in [(15.4,35.6,20.6,1.55,stone),(16.95,35.9,21,.27,edge),
                      (17.22,35.5,20.6,.6,stone),(17.82,36,21.1,.4,edge),
                      (18.22,35.8,20.9,2.13,'#cfb48e'),(20.35,36.5,21.7,.48,edge)]:
        s.box(0,40,z,w,d,h,c)
    inscription(s)
    for j in range(-33,34): s.box(.535*j,50.61,20.02,.25,.3,.34,stone)
    s.tri((-18,50.3,20.78),(0,50.3,26.6),(18,50.3,20.78),'#ae9173')
    for sign in (-1,1):
        x=sign*18.65
        panel=[(x,29,20.75),(x,51,20.75),(0,51,26.7),(0,29,26.7)]
        s.quad(*panel[::sign],'#835441')
        for y,z,r,c in [(50.53,20.45,.26,dark),(50.81,20.84,.41,edge),(50.91,21.22,.14,stone)]:
            s.tube([(0,y,z+5.9),(x,y,z)],r,c,6)
        for j in range(1,25):
            y=29+j*.87
            s.tube([(0,y,26.8),(x,y,20.9)],.09,'#b77854',4)
    out.add(s,(0,-6.6,0),5.4)
