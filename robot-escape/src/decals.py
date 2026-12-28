# 집 안의 그림판들 (Pillow로 그린다)
import random, math, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter
S = '/tmp/claude-0/s/183381342805/scratchpad'; F = S+'/fonts/'; O = S+'/decal/'; os.makedirs(O, exist_ok=True)
jua = lambda s: ImageFont.truetype(F+'jua-korean-400-normal.ttf', s)
juaL = lambda s: ImageFont.truetype(F+'jua-latin-400-normal.ttf', s)
gae = lambda s: ImageFont.truetype(F+'gaegu-korean-700-normal.ttf', s)
gaeL = lambda s: ImageFont.truetype(F+'gaegu-latin-700-normal.ttf', s)
blk = lambda s: ImageFont.truetype(F+'black-han-sans-korean-400-normal.ttf', s)
R = random.Random(7)

def wob(d, pts, col, w, j=2.2, n=3):
    """크레파스 선: 떨리는 선을 여러 번 겹친다"""
    for k in range(n):
        q = []
        for a, b in zip(pts, pts[1:]):
            m = max(2, int(math.hypot(b[0]-a[0], b[1]-a[1])/9))
            q += [(a[0]+(b[0]-a[0])*i/m+R.uniform(-j, j), a[1]+(b[1]-a[1])*i/m+R.uniform(-j, j)) for i in range(m)]
        q.append(pts[-1]); d.line(q, fill=col, width=max(1, int(w*R.uniform(.6, 1.1))), joint='curve')
def circ(d, x, y, rx, ry, col, w, fill=None):
    if fill: d.ellipse([x-rx, y-ry, x+rx, y+ry], fill=fill)
    wob(d, [(x+rx*math.cos(t*math.pi/9), y+ry*math.sin(t*math.pi/9)) for t in range(19)], col, w)
def grain(im, amt=10):
    n = Image.effect_noise(im.size, amt*2).convert('L'); r, g, b = im.convert('RGB').split()
    f = lambda c: Image.blend(c, Image.merge('L', [n]), .06)
    return Image.merge('RGB', [f(r), f(g), f(b)])

# 키재기 자 (아이방 문 옆). 맨 아래 9.5cm에 '먼지' 표시. 그림 높이 = 1.3m
def growth():
    W, H = 320, 1664; im = Image.new('RGB', (W, H), '#f7ecd6'); d = ImageDraw.Draw(im); y = lambda cm: H-cm*H/130
    d.rectangle([0, 0, 26, H], fill='#e2603c')
    for c in range(0, 131):
        L = 90 if c % 10 == 0 else 56 if c % 5 == 0 else 30
        d.line([26, y(c), 26+L, y(c)], fill='#7a5a44', width=3 if c % 10 == 0 else 2)
        if c % 10 == 0 and 0 < c < 130: d.text((124, y(c)), str(c), font=juaL(40), fill='#7a5a44', anchor='lm')
    for cm, t, col in ((74, '한 살', '#d9543a'), (88, '두 살', '#e28a2b'), (96, '세 살', '#4e9a5b'), (103, '네 살', '#3a7fb5'), (109, '다섯 살', '#8a5bb5'), (115, '여섯 살', '#d9543a')):
        wob(d, [(110, y(cm)), (W-8, y(cm))], col, 7); d.text((W-10, y(cm)-4), t, font=gae(38), fill=col, anchor='rb')
    wob(d, [(40, y(9.5)), (W-8, y(9.5))], '#e2603c', 11); d.text((W-14, y(9.5)-6), '먼지', font=gae(82), fill='#e2603c', anchor='rb')
    grain(im).save(O+'growth.png')

def robot_doodle(d, x, y, s, col='#e2603c'):
    circ(d, x, y, s, s*.42, '#5a5148', s*.09, '#fff7ea'); d.ellipse([x-s*.45, y-s*.16, x-s*.28, y+s*.06], fill='#3a332c'); d.ellipse([x+s*.28, y-s*.16, x+s*.45, y+s*.06], fill='#3a332c')
    wob(d, [(x-s*.2, y+s*.08), (x, y+s*.2), (x+s*.2, y+s*.08)], col, s*.07)
def person(d, x, y, h, col, hair, skirt=False):
    r = h*.17; circ(d, x, y-h+r, r, r, '#5a4636', h*.025, '#ffe2c6')
    d.pieslice([x-r*1.05, y-h-r*.1, x+r*1.05, y-h+r*1.8], 180, 360, fill=hair)
    for e in (-.4, .4): d.ellipse([x+e*r-3, y-h+r*1.1, x+e*r+4, y-h+r*1.1+8], fill='#33281f')
    wob(d, [(x-r*.4, y-h+r*1.5), (x, y-h+r*1.72), (x+r*.4, y-h+r*1.5)], '#d9543a', h*.02)
    b = [(x-h*.12, y-h+2*r), (x+h*.12, y-h+2*r), (x+h*(.22 if skirt else .15), y-h*.28), (x-h*(.22 if skirt else .15), y-h*.28)]; d.polygon(b, fill=col); wob(d, b+[b[0]], col, h*.025)
    for e in (-1, 1): wob(d, [(x+e*h*.07, y-h*.28), (x+e*h*.08, y)], '#5a4636', h*.035); wob(d, [(x+e*h*.12, y-h*.6), (x+e*h*.27, y-h*.45)], '#5a4636', h*.03)
def cat(d, x, y, s):
    circ(d, x, y, s, s*.75, '#b06a2a', s*.08, '#f3a951'); circ(d, x-s*.8, y-s*.6, s*.5, s*.45, '#b06a2a', s*.07, '#f3a951')
    for e in (-1.15, -.5): d.polygon([(x+e*s-s*.15, y-s*.9), (x+e*s, y-s*1.35), (x+e*s+s*.2, y-s*.95)], fill='#f3a951', outline='#b06a2a')
    for e in (-1, -.62): d.ellipse([x+e*s-4, y-s*.68, x+e*s+5, y-s*.56], fill='#33281f')
    wob(d, [(x+s*.9, y), (x+s*1.4, y-s*.5), (x+s*1.25, y-s)], '#b06a2a', s*.12)

# 아이 그림 '우리 가족': 먼지도 가족이다
def family():
    W, H = 900, 640; im = Image.new('RGB', (W, H), '#fffaf0'); d = ImageDraw.Draw(im)
    for i in range(26): x = i*36; wob(d, [(x, H-92), (x+30, H-72)], '#6bb36a', 12)
    circ(d, 810, 90, 46, 46, '#f0b429', 12, '#ffd65c'); [wob(d, [(810+62*math.cos(a), 90+62*math.sin(a)), (810+92*math.cos(a), 90+92*math.sin(a))], '#f0b429', 9) for a in [i*math.pi/4 for i in range(8)]]
    person(d, 130, 560, 390, '#4c6fae', '#3a2c22'); person(d, 300, 565, 360, '#e58aa0', '#5a3a26', True); person(d, 450, 570, 240, '#f0b429', '#3a2c22'); cat(d, 620, 520, 52); robot_doodle(d, 780, 530, 82)
    for x, t, c in ((130, '아빠', '#4c6fae'), (300, '엄마', '#d4617c'), (450, '나', '#d08a10'), (610, '사장님', '#c0702a'), (780, '먼지', '#e2603c')): d.text((x, 606), t, font=gae(44), fill=c, anchor='mm')
    d.text((60, 74), '우리 가족', font=gae(96), fill='#e2603c', anchor='lm'); grain(im).save(O+'family.png')

def photo(n, fn, bg):
    W, H = 512, 640; im = Image.new('RGB', (W, H), bg[0]); d = ImageDraw.Draw(im)
    for y in range(H): t = y/H; d.line([0, y, W, y], fill=tuple(int(a+(b-a)*t) for a, b in zip(bg[0], bg[1])))
    fn(d); im = im.filter(ImageFilter.GaussianBlur(1.1)); grain(im, 14).save(O+f'photo{n}.png')
def soft(d, x, y, rx, ry, c): d.ellipse([x-rx, y-ry, x+rx, y+ry], fill=c)
def doll(d, x, y, s, coat, hair='#33251c', skin='#f6cfae'):
    d.rounded_rectangle([x-s*.5, y, x+s*.5, y+s*1.5], s*.38, fill=coat); soft(d, x, y-s*.35, s*.5, s*.5, hair); soft(d, x, y-s*.2, s*.42, s*.4, skin)
    for e in (-.16, .16): soft(d, x+e*s, y-s*.17, s*.035, s*.05, '#2a1f18')
    d.arc([x-s*.12, y-s*.12, x+s*.12, y+s*.04], 20, 160, fill='#c0563e', width=max(2, int(s*.035)))
def back(d, x, y, s, coat, hair='#33251c', bun=0, hat=None):   # 뒷모습. 먼지는 식구들 얼굴을 본 적이 없다
    d.rounded_rectangle([x-s*.5, y, x+s*.5, y+s*1.9], s*.38, fill=coat); soft(d, x, y+s*.02, s*.16, s*.12, '#eec4a2'); soft(d, x, y-s*.28, s*.44, s*.46, hat or hair)
    if bun: soft(d, x, y-s*.72, s*.2, s*.18, hair)
    if hat: soft(d, x, y-s*.78, s*.13, s*.13, '#fff4e2'); d.rounded_rectangle([x-s*.45, y-s*.16, x+s*.45, y+s*.02], s*.08, fill='#b83a34')
    d.arc([x-s*.36, y+s*.1, x+s*.36, y+s*.5], 200, 340, fill=tuple(int(int(coat[i:i+2], 16)*.8) for i in (1, 3, 5)), width=max(2, int(s*.03)))
def feet(d, x, y, s, c, sole='#fff4e2'):
    for e in (-1, 1): d.rounded_rectangle([x+e*s*.30-s*.24, y-s*1.6, x+e*s*.30+s*.24, y+s*.1], s*.2, fill='#f3cfae'); soft(d, x+e*s*.30, y+s*.20, s*.29, s*.36, sole); soft(d, x+e*s*.30, y+s*.12, s*.27, s*.33, c)
def photos():
    def a(d):
        soft(d, 256, 250, 92, 92, '#ffe9b0'); soft(d, 256, 700, 460, 250, '#d8b98a'); soft(d, 60, 480, 150, 60, '#b9c9a0'); soft(d, 470, 490, 150, 56, '#aebf98')
        back(d, 150, 330, 140, '#3f5f8f'); back(d, 372, 345, 130, '#f0d9d0', '#5a3a26', 1); back(d, 262, 470, 84, '#ffcf4c', hat='#d23c3c'); d.line([218, 520, 196, 500], fill='#ffcf4c', width=20); d.line([306, 520, 326, 500], fill='#ffcf4c', width=20)
    def b(d):
        d.rectangle([0, 0, 512, 640], fill='#cda274'); [d.line([0, y, 512, y], fill='#bb8f61', width=5) for y in range(70, 640, 118)]; d.rounded_rectangle([-40, -60, 560, 150], 40, fill='#8fb0c8')
        feet(d, 120, 300, 92, '#40536e'); feet(d, 392, 306, 84, '#eda3a0'); feet(d, 258, 300, 52, '#ffd65c'); soft(d, 256, 520, 92, 90, '#ece4d6'); soft(d, 256, 520, 78, 76, '#f8f2e6'); soft(d, 256, 500, 24, 22, '#e6dccb'); soft(d, 228, 548, 7, 7, '#e2603c'); soft(d, 284, 548, 7, 7, '#e2603c'); d.arc([228, 540, 284, 580], 20, 160, fill='#e2603c', width=6)
    def b0(d): d.rectangle([0, 430, 512, 640], fill='#c99a66'); soft(d, 200, 420, 70, 62, '#f6cfae'); soft(d, 300, 450, 100, 58, '#fff2dc'); soft(d, 180, 410, 6, 8, '#2a1f18'); soft(d, 215, 408, 6, 8, '#2a1f18'); soft(d, 200, 366, 20, 14, '#4a3626'); soft(d, 400, 530, 86, 30, '#fbf4e6'); soft(d, 400, 516, 30, 9, '#4a4a50')
    def c(d): soft(d, 256, 600, 300, 160, '#f7f9ff'); [soft(d, 256, y, r, r, '#ffffff') for y, r in ((420, 110), (270, 78))]; soft(d, 236, 262, 6, 8, '#222'); soft(d, 280, 262, 6, 8, '#222'); d.polygon([(256, 280), (256, 296), (312, 292)], fill='#f0883a'); back(d, 118, 390, 84, '#ffcf4c', hat='#d23c3c')
    photo(1, a, ((196, 214, 206), (236, 214, 184))); photo(2, b, ((238, 222, 200), (222, 190, 150))); photo(3, c, ((128, 160, 204), (206, 222, 240)))

# 한글 블록 여섯 면
def blocks():
    im = Image.new('RGB', (768, 512)); d = ImageDraw.Draw(im)
    for i, (t, c) in enumerate(zip('ㄱㄴㄷㄹㅁㅂ', ('#e2603c', '#f0b429', '#4e9a5b', '#3a7fb5', '#d4617c', '#8a5bb5'))):
        x, y = i % 3*256, i//3*256; d.rectangle([x, y, x+256, y+256], fill='#f3dfbd'); d.rounded_rectangle([x+22, y+22, x+234, y+234], 26, outline=c, width=16); d.text((x+128, y+128), t, font=blk(170), fill=c, anchor='mm')
    grain(im).save(O+'blocks.png')

# 선물 상자 라벨: 게임에서 리본이 뒷글자를 가린다
def label():
    im = Image.new('RGB', (1024, 420), '#fbf3e4'); d = ImageDraw.Draw(im); d.rounded_rectangle([14, 14, 1010, 406], 22, outline='#d9543a', width=10)
    d.text((60, 120), '신형 배터리', font=blk(150), fill='#d9543a', anchor='lm'); d.text((64, 250), '로봇청소기 6년형 호환', font=jua(62), fill='#5a4636', anchor='lm'); d.text((64, 335), '받는 이  먼지', font=gae(72), fill='#3a7fb5', anchor='lm')
    grain(im).save(O+'label.png')

def book():
    W, H = 640, 860; im = Image.new('RGB', (W, H), '#22406e'); d = ImageDraw.Draw(im)
    for i in range(60): x, y, r = R.randrange(W), R.randrange(H), R.uniform(2, 6); soft(d, x, y, r, r, '#fff6dc')
    soft(d, 545, 480, 62, 62, '#ffe9a8'); d.polygon([(0, H), (0, 640), (200, 520), (420, 660), (W, 560), (W, H)], fill='#e9f0fb'); robot_doodle(d, 250, 610, 90)
    d.text((W/2, 96), '집을 나간', font=jua(96), fill='#fff', anchor='mm'); d.text((W/2, 330), '작은 별', font=jua(130), fill='#ffd65c', anchor='mm'); grain(im).save(O+'book.png')

def notice():
    im = Image.new('RGB', (512, 640), '#fff6c9'); d = ImageDraw.Draw(im); d.text((256, 90), '분리수거', font=gae(110), fill='#33506e', anchor='mm')
    for i, t in enumerate(('목요일 밤', '- 종이 상자', '- 플라스틱', '- 고장난 것')): d.text((70, 210+i*92), t, font=gae(70), fill='#4a4036' if i < 3 else '#d9543a', anchor='lm')
    wob(d, [(66, 540), (330, 536)], '#d9543a', 8); grain(im).save(O+'notice.png')

def rug():
    W, H = 1024, 864; im = Image.new('RGB', (W, H), '#efe3cf'); d = ImageDraw.Draw(im)
    d.rectangle([44, 44, W-44, H-44], outline='#c8643c', width=16); d.rectangle([76, 76, W-76, H-76], outline='#2f4a66', width=8)
    for j in range(5):
        for i in range(6):
            x, y = 130+i*153, 128+j*152; c = ('#c8643c', '#2f4a66', '#d9a441')[(i+j) % 3]
            d.polygon([(x, y-44), (x+44, y), (x, y+44), (x-44, y)], outline=c, width=9); soft(d, x, y, 11, 11, c)
    im = im.filter(ImageFilter.GaussianBlur(1.4)); grain(im, 40).save(O+'rug.png')

def tent():
    im = Image.new('RGB', (512, 512), '#f4e7d2'); d = ImageDraw.Draw(im)
    for i in range(46):
        x, y = R.randrange(512), R.randrange(512); s = R.uniform(9, 17); a = R.random()*6
        d.polygon([(x+s*(1 if k % 2 else .42)*math.cos(a+k*math.pi/5), y+s*(1 if k % 2 else .42)*math.sin(a+k*math.pi/5)) for k in range(10)], fill=R.choice(('#e2a03c', '#d9704a', '#6f9fb8')))
    im.save(O+'tent.png')
def blanket():
    im = Image.new('RGB', (512, 512), '#31507e'); d = ImageDraw.Draw(im)
    for i in range(40):
        x, y = R.randrange(512), R.randrange(512); s = R.uniform(8, 20); a = R.random()*6
        d.polygon([(x+s*(1 if k % 2 else .42)*math.cos(a+k*math.pi/5), y+s*(1 if k % 2 else .42)*math.sin(a+k*math.pi/5)) for k in range(10)], fill=R.choice(('#ffd65c', '#fff2d0', '#8fb4dd')))
    im.save(O+'blanket.png')
def city():
    # 창밖 아파트 단지: 번진 불빛
    W, H = 1024, 512; im = Image.new('RGB', (W, H)); d = ImageDraw.Draw(im)
    for y in range(H): t = y/H; d.line([0, y, W, y], fill=(int(14+30*t), int(22+34*t), int(48+44*t)))
    for bx, bw, top in ((20, 170, 120), (230, 150, 60), (420, 190, 150), (650, 150, 90), (840, 170, 40)):
        d.rectangle([bx, top, bx+bw, H], fill=(24, 32, 56))
        for y in range(top+16, H-10, 22):
            for x in range(bx+10, bx+bw-12, 24):
                if R.random() < .42: d.rectangle([x, y, x+13, y+11], fill=R.choice(((255, 214, 140), (255, 236, 200), (190, 214, 255), (255, 190, 110))))
    im.filter(ImageFilter.GaussianBlur(3.2)).save(O+'city.png')

# 벽에 크레파스로 그린 낙서 (흰 바탕 = 벽 그대로, 화면에서 곱하기로 얹는다)
def wax(im, name, sd):
    import numpy as np
    r = np.random.default_rng(sd); a = np.asarray(im.convert('RGB')).astype('f4')/255; h, w = a.shape[:2]
    n = np.asarray(Image.fromarray((r.random((h//2+1, w//2+1))*255).astype('u1')).resize((w, h), Image.BILINEAR)).astype('f4')/255
    k = np.clip((n-.18)*2.6, 0, 1)[:, :, None]*.92; Image.fromarray(((1-(1-a)*k)*255).astype('u1')).save(O+name+'.png')
def crayons():
    im = Image.new('RGB', (900, 640), '#fff'); d = ImageDraw.Draw(im); O1, B1, G1 = '#e2603c', '#3a7fb5', '#4e9a5b'   # 충전대 위 '먼지 집'
    wob(d, [(120, 610), (120, 300), (450, 70), (780, 300), (780, 610)], O1, 15); wob(d, [(80, 330), (450, 60), (820, 330)], O1, 15)
    circ(d, 450, 250, 44, 44, '#e28a2b', 11); wob(d, [(450, 208), (450, 294)], '#e28a2b', 8); wob(d, [(408, 250), (492, 250)], '#e28a2b', 8)
    d.text((450, 420), '먼지 집', font=gae(170), fill=B1, anchor='mm'); wob(d, [(250, 505), (650, 500)], '#ecb535', 13)
    for x, c in ((40, '#d9617c'), (860, '#8a5bb5')): wob(d, [(x, 620), (x, 520)], G1, 9); [circ(d, x+19*math.cos(a*1.257), 500+19*math.sin(a*1.257), 11, 11, c, 8) for a in range(5)]
    wax(im, 'crayon_home', 1)
    W, H = 2000, 500; im = Image.new('RGB', (W, H), '#fff'); d = ImageDraw.Draw(im)      # 복도: 현관까지 가는 길 (왼쪽이 현관)
    robot_doodle(d, 1830, 370, 112); d.text((1830, 262), '먼지', font=gae(86), fill=O1, anchor='mm')
    q = [(1690, 390)]; q += [(1690-t*7.6, 370+60*math.sin(t*.075)) for t in range(1, 60)]; x0, y0 = q[-1]
    q += [(x0-14-t*3.0+78*math.sin(t*.21), y0-88+88*math.cos(t*.21)) for t in range(1, 30)]; x0, y0 = q[-1]; q += [(x0-t*8, y0+(360-y0)*min(1, t/30)+34*math.sin(t*.12)) for t in range(1, 62)]
    wob(d, q, B1, 13, 1.6, 3); x0, y0 = q[-1]; wob(d, [(x0+52, y0-46), (x0-8, y0), (x0+54, y0+44)], B1, 14)
    person(d, 1480, 300, 230, '#ecb535', '#3a2c22'); cat(d, 1180, 170, 48)
    circ(d, 300, 330, 122, 112, '#6f9fc4', 13); circ(d, 300, 160, 82, 76, '#6f9fc4', 13); [d.ellipse([x-8, 142, x+8, 160], fill='#33281f') for x in (272, 326)]; d.polygon([(298, 166), (298, 188), (226, 180)], fill='#f0883a'); wob(d, [(262, 200), (300, 214), (336, 198)], '#33281f', 7)
    wob(d, [(180, 300), (90, 220)], '#7a5a44', 10); wob(d, [(420, 300), (500, 226)], '#7a5a44', 10); wob(d, [(232, 100), (368, 100)], O1, 16); wob(d, [(258, 100), (262, 40), (340, 40), (344, 100)], O1, 16)
    for x, y, r_ in ((70, 90, 34), (560, 70, 30), (480, 420, 26), (96, 420, 28), (900, 50, 24)):
        for a in (0, 1.047, 2.094): wob(d, [(x-r_*math.cos(a), y-r_*math.sin(a)), (x+r_*math.cos(a), y+r_*math.sin(a))], '#6f9fc4', 8, 1, 2)
    d.text((820, 158), '눈 오면', font=gae(120), fill='#4e9a5b', anchor='mm'); d.text((790, 268), '같이 나가자', font=gae(120), fill='#4e9a5b', anchor='mm')
    wax(im, 'crayon_map', 2)
    im = Image.new('RGB', (900, 460), '#fff'); d = ImageDraw.Draw(im); cat(d, 240, 300, 96); d.text((590, 150), '사장님', font=gae(140), fill='#c0702a', anchor='mm'); d.text((590, 270), '화장실', font=gae(140), fill='#c0702a', anchor='mm')
    wob(d, [(590, 350), (590, 440)], '#d9543a', 13); wob(d, [(555, 405), (590, 444), (628, 404)], '#d9543a', 13); wax(im, 'crayon_cat', 3)
def runner():
    W, H = 1600, 340; im = Image.new('RGB', (W, H), '#b8482f'); d = ImageDraw.Draw(im)
    for i, (c, w) in enumerate((('#f0e2c8', 10), ('#2f4a66', 26), ('#f0e2c8', 8))): m = 16+i*30; d.rectangle([m, m, W-m, H-m], outline=c, width=w)
    for i in range(12):
        x = 150+i*118; c = ('#f0e2c8', '#ecb535')[i % 2]; d.polygon([(x, 110), (x+42, 170), (x, 230), (x-42, 170)], fill=c); d.polygon([(x, 140), (x+21, 170), (x, 200), (x-21, 170)], fill='#2f4a66')
    grain(im, 18).save(O+'runner.png')
for f in (crayons, runner, growth, family, photos, blocks, label, book, notice, rug, tent, blanket, city): f()
W = 8
fs = sorted(x for x in os.listdir(O) if x != 'sheet.png'); sh = Image.new('RGB', (1400, 700), '#333')
for i, f in enumerate(fs):
    im = Image.open(O+f); im.thumbnail((220, 330)); sh.paste(im, (i % 6*232, i//6*232 if i < 6 else 340 if i < 12 else 560))
sh.save(O+'sheet.png')
