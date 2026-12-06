from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor, white
from pathlib import Path
import math

OUT = Path('output/pdf'); OUT.mkdir(parents=True, exist_ok=True)
W, H = 720, 405
NAVY = HexColor('#202D49'); TEAL = HexColor('#109F8F'); LIGHT = HexColor('#F1F4F8')
INK = HexColor('#202D49'); MUTED = HexColor('#647087')

def text(c,x,y,s,size=14,color=INK,bold=False,align='left'):
    c.setFillColor(color); c.setFont('Helvetica-Bold' if bold else 'Helvetica',size)
    {'left':c.drawString,'center':c.drawCentredString,'right':c.drawRightString}[align](x,y,s)
def page(c,n,title,subtitle):
    c.setFillColor(NAVY); c.rect(0,H-56,W,56,fill=1,stroke=0)
    text(c,36,H-38,f'{n}. {title}',24,white,True)
    if subtitle: text(c,36,H-82,subtitle,12,MUTED)
def block(c,x,y,w,h,label,fill=LIGHT,color=INK,size=13,bold=False):
    c.setFillColor(fill); c.rect(x,y,w,h,fill=1,stroke=0)
    lines=label.split('\n'); gap=size+3; yy=y+h/2+(len(lines)-1)*gap/2-size*.35
    for s in lines: text(c,x+w/2,yy,s,size,color,bold,'center'); yy-=gap
def line(c,x1,y1,x2,y2,label=None,arrow=True,dashed=False):
    c.setStrokeColor(TEAL); c.setFillColor(TEAL); c.setLineWidth(1.5)
    if dashed: c.setDash(6,5)
    c.line(x1,y1,x2,y2); c.setDash()
    if arrow:
        a=math.atan2(y2-y1,x2-x1); ah=7
        c.line(x2,y2,x2-ah*math.cos(a-.45),y2-ah*math.sin(a-.45))
        c.line(x2,y2,x2-ah*math.cos(a+.45),y2-ah*math.sin(a+.45))
    if label: text(c,(x1+x2)/2,(y1+y2)/2+7,label,9,INK,False,'center')
def stickman(c,x,y,label):
    c.setStrokeColor(NAVY); c.setFillColor(NAVY); c.setLineWidth(2)
    c.circle(x,y+38,10,fill=0,stroke=1)
    c.line(x,y+28,x,y-2); c.line(x,y+20,x-18,y+7); c.line(x,y+20,x+18,y+7)
    c.line(x,y-2,x-16,y-25); c.line(x,y-2,x+16,y-25)
    text(c,x,y-48,label,12,NAVY,True,'center')
def save(c,n): c.showPage(); c.save(); print(n)

def use_case():
    n='EasyPlan_Use_Case_Diagram.pdf'; pw,ph=595,842; c=canvas.Canvas(str(OUT/n),pagesize=(pw,ph))
    def oval(x,y,w,h,label):
        c.setFillColor(HexColor('#6AA8F5')); c.setStrokeColor(HexColor('#6AA8F5')); c.ellipse(x,y,x+w,y+h,fill=1,stroke=1)
        text(c,x+w/2,y+h/2-4,label,10,INK,False,'center')
    def actor(x,y,label):
        c.setStrokeColor(HexColor('#555555')); c.setLineWidth(1)
        c.circle(x,y+42,12,fill=0,stroke=1); c.line(x,y+30,x,y-5); c.line(x,y+20,x-24,y+8); c.line(x,y+20,x+24,y+8); c.line(x,y-5,x-20,y-35); c.line(x,y-5,x+20,y-35)
        text(c,x,y-55,label,10,INK,False,'center')
    def assoc(x1,y1,x2,y2): c.setStrokeColor(HexColor('#555555')); c.setLineWidth(1); c.line(x1,y1,x2,y2)
    def rel(x1,y1,x2,y2,label):
        c.setStrokeColor(HexColor('#666666')); c.setFillColor(INK); c.setDash(6,5); c.line(x1,y1,x2,y2); c.setDash()
        a=math.atan2(y2-y1,x2-x1); ah=7
        c.line(x2,y2,x2-ah*math.cos(a-.45),y2-ah*math.sin(a-.45)); c.line(x2,y2,x2-ah*math.cos(a+.45),y2-ah*math.sin(a+.45))
        text(c,(x1+x2)/2,(y1+y2)/2+7,f'<<{label}>>',9,INK,False,'center')
    c.setStrokeColor(HexColor('#555555')); c.setLineWidth(1); c.roundRect(105,35,385,770,5,fill=0,stroke=1)
    text(c,297,782,'EasyPlan project management system',13,INK,True,'center')
    actor(45,600,'Owner'); actor(550,390,'Staff')
    oval(155,650,145,68,'Invite staff'); oval(315,650,145,68,'Create project')
    oval(155,515,145,68,'Add tasks'); oval(315,515,145,68,'Update task')
    oval(155,380,145,68,'Add purchase'); oval(315,380,145,68,'Record payment')
    oval(155,245,145,68,'See dashboard'); oval(315,245,145,68,'Update status')
    assoc(57,642,155,684); assoc(57,620,155,549); assoc(57,606,155,414); assoc(57,592,155,279)
    assoc(538,432,460,684); assoc(538,418,460,549); assoc(538,404,460,414); assoc(538,390,460,279)
    rel(300,684,315,684,'include'); rel(300,549,315,549,'include'); rel(300,414,315,414,'include'); rel(300,279,315,279,'extend')
    c.showPage(); c.save(); print(n)
def activity():
    n='EasyPlan_Activity_Diagram.pdf'; c=canvas.Canvas(str(OUT/n),pagesize=(W,H)); page(c,2,'Activity Diagram','Inviting a staff member')
    for x,s,f in [(60,'Enter email',NAVY),(220,'Send invite',TEAL),(380,'Staff accepts',NAVY),(540,'Staff added',TEAL)]: block(c,x,170,120,58,s,f,white,12,True)
    for x in [180,340,500]: line(c,x,199,x+40,199)
    save(c,n)
def dfd():
    n='EasyPlan_Data_Flow_Diagram.pdf'; c=canvas.Canvas(str(OUT/n),pagesize=(W,H)); page(c,3,'Data Flow Diagram','Simple information flow through EasyPlan')
    block(c,45,160,125,65,'OWNER',NAVY,white,14,True); block(c,298,145,125,95,'EASYPLAN',TEAL,white,15,True); block(c,550,160,125,65,'STAFF',NAVY,white,14,True)
    line(c,170,198,298,198,'projects and money'); line(c,423,198,550,198,'assigned tasks'); line(c,550,178,423,178,'task status'); line(c,298,178,170,178,'dashboard'); save(c,n)
def erd():
    n='EasyPlan_ERD_Diagram.pdf'; pw,ph=1000,700; c=canvas.Canvas(str(OUT/n),pagesize=(pw,ph))
    dark=HexColor('#505864'); pale=HexColor('#F0F1F3'); ink=HexColor('#303640')
    def entity(x,y,w,name,fields):
        h=38+25*len(fields); c.setStrokeColor(ink); c.setLineWidth(1.4); c.setFillColor(pale); c.rect(x,y,w,h,fill=1,stroke=1)
        c.setFillColor(dark); c.rect(x,y+h-38,w,38,fill=1,stroke=0); text(c,x+w/2,y+h-25,name,14,white,True,'center')
        yy=y+h-58
        for f in fields: text(c,x+10,yy,f,10,ink); yy-=25
        return (x,y,w,h)
    def rel(x1,y1,x2,y2,label,card1,card2):
        c.setStrokeColor(ink); c.setLineWidth(1.2); c.line(x1,y1,x2,y2)
        text(c,(x1+x2)/2,(y1+y2)/2+10,label,9,ink,False,'center'); text(c,x1+4,y1+7,card1,9,ink); text(c,x2-4,y2+7,card2,9,ink,False,'right')
    entity(35,445,230,'COMPANY',['PK company_id: String','name: String'])
    entity(35,180,230,'MEMBER',['PK member_id: String','FK company_id: String','name: String','email: String','password: String','role: String'])
    entity(385,445,230,'PROJECT',['PK project_id: String','FK company_id: String','name: String','status: String'])
    entity(385,165,230,'TASK',['PK task_id: String','FK project_id: String','FK member_id: String','title: String','status: String'])
    entity(735,445,230,'PURCHASE',['PK purchase_id: String','FK project_id: String','item: String','amount: double'])
    entity(735,190,230,'PAYMENT',['PK payment_id: String','FK purchase_id: String','amount: double','date: Date'])
    rel(265,500,385,500,'owns','1','0..*'); rel(150,445,150,360,'has','1','0..*'); rel(500,445,500,328,'contains','1','0..*'); rel(615,500,735,500,'records','1','0..*'); rel(850,445,850,365,'receives','1','0..*'); rel(265,255,385,255,'assigned to','1','0..*')
    text(c,500,650,'EasyPlan Entity Relationship Diagram',20,ink,True,'center'); c.showPage(); c.save(); print(n)
def sequence():
    n='EasyPlan_Sequence_Diagram.pdf'; c=canvas.Canvas(str(OUT/n),pagesize=(W,H)); page(c,5,'Sequence Diagram','Adding a task')
    for x,s,f in [(150,'OWNER',NAVY),(360,'SYSTEM',TEAL),(570,'DATABASE',NAVY)]: block(c,x-58,250,116,52,s,f,white,12,True); line(c,x,250,x,70,None,False,True)
    line(c,150,205,360,205,'1  task details'); line(c,360,165,570,165,'2  save task'); line(c,570,125,150,125,'3  confirmation'); save(c,n)
def state():
    n='EasyPlan_State_Diagram.pdf'; c=canvas.Canvas(str(OUT/n),pagesize=(W,H)); page(c,6,'Task State Diagram','How a task moves through EasyPlan')
    for s,x,f in [('TO DO',70,NAVY),('DOING',295,TEAL),('DONE',520,NAVY)]: block(c,x,175,130,58,s,f,white,14,True)
    line(c,200,204,295,204,'start'); line(c,425,204,520,204,'finish'); save(c,n)
def dashboard():
    n='EasyPlan_Dashboard_Diagram.pdf'; c=canvas.Canvas(str(OUT/n),pagesize=(W,H)); page(c,7,'Owner Dashboard Example','A small summary of projects, tasks, and payments')
    text(c,36,260,'OWNER DASHBOARD',18,TEAL,True); block(c,36,95,290,120,'Projects\nTasks\nPurchases\nPayments',LIGHT,INK,17,True)
    block(c,370,205,145,50,'3 PROJECTS',NAVY,white,13,True); block(c,535,205,145,50,'12 TASKS',TEAL,white,13,True); block(c,370,135,145,50,'8 DONE',TEAL,white,13,True); block(c,535,135,145,50,'PAID 600',NAVY,white,13,True)
    text(c,370,100,'Remaining: 400',13,MUTED); save(c,n)
def class_diagram():
    n='EasyPlan_Class_Diagram.pdf'; pw,ph=1000,700; c=canvas.Canvas(str(OUT/n),pagesize=(pw,ph))
    dark=HexColor('#505864'); pale=HexColor('#F0F1F3'); ink=HexColor('#303640')
    def cls(x,y,w,name,attrs,methods,stereo=None):
        h=38+24*len(attrs)+24*len(methods)+(20 if stereo else 0)
        c.setStrokeColor(ink); c.setLineWidth(1.5); c.setFillColor(pale); c.rect(x,y,w,h,fill=1,stroke=1)
        c.setFillColor(dark); c.rect(x,y+h-38,w,38,fill=1,stroke=0)
        yy=y+h-25
        if stereo: text(c,x+w/2,yy+12,stereo,9,white,False,'center')
        text(c,x+w/2,yy,name,15,white,True,'center')
        c.setStrokeColor(ink); c.line(x,y+h-38-(20 if stereo else 0),x+w,y+h-38-(20 if stereo else 0))
        yy=y+h-58-(20 if stereo else 0)
        for a in attrs: text(c,x+12,yy,a,11,ink); yy-=24
        c.line(x,y+24*len(methods),x+w,y+24*len(methods))
        yy=y+24*len(methods)-17
        for m in methods: text(c,x+12,yy,m,11,ink); yy-=24
        return (x,y,w,h)
    def conn(x1,y1,x2,y2,label='',arrow=False,dashed=False):
        c.setStrokeColor(ink); c.setFillColor(ink); c.setLineWidth(1.2)
        if dashed: c.setDash(6,5)
        c.line(x1,y1,x2,y2); c.setDash()
        if arrow:
            c.line(x2,y2,x2-8,y2+5); c.line(x2,y2,x2-8,y2-5)
        if label: text(c,(x1+x2)/2,(y1+y2)/2+8,label,10,ink,False,'center')
    company=cls(40,470,210,'Company',['+ id: String','+ name: String'],['+ inviteMember(): void','+ getDashboard(): void'])
    member=cls(40,220,210,'Member',['+ id: String','+ name: String','+ email: String','+ password: String','+ role: String'],['+ login(): boolean','+ logout(): void'])
    project=cls(390,470,220,'Project',['+ id: String','+ name: String','+ status: String'],['+ addTask(): void','+ getProgress(): int'])
    task=cls(390,190,220,'Task',['+ id: String','+ title: String','+ status: String','+ projectId: String','+ assignedMemberId: String'],['+ updateStatus(): void','+ assignTo(): void'])
    purchase=cls(740,470,220,'Purchase',['+ id: String','+ item: String','+ amount: double','+ projectId: String'],['+ getRemaining(): double'])
    payment=cls(740,220,220,'Payment',['+ id: String','+ amount: double','+ date: Date','+ purchaseId: String'],['+ record(): void'])
    conn(250,530,390,530,'has 1..*'); conn(145,470,145,400,'members'); conn(250,300,390,300,'assigned to 0..*'); conn(500,470,500,405,'has 1..*'); conn(610,530,740,530,'has 0..*'); conn(850,470,850,405,'has 0..*')
    text(c,500,660,'EasyPlan Class Diagram',20,ink,True,'center'); c.showPage(); c.save(); print(n)
for f in [use_case,activity,dfd,erd,sequence,state,dashboard,class_diagram]: f()
