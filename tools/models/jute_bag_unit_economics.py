U2E=0.89  # 1 USD = 0.89 EUR ; Tk125/USD ; Tk140/EUR
tk=lambda t: t/140
bags = {
 # name: sourcing Tk, FOB USD, kg, cbm, MFN, buyer resale EUR, incentive rate
 'Plain shopper':      dict(src=88,  fob=0.85, kg=0.27, cbm=0.0015, mfn=0.027, resale=1.30, inc=0.10),
 'Laminated shopper':  dict(src=120, fob=1.15, kg=0.30, cbm=0.0015, mfn=0.027, resale=1.62, inc=0.10),
 'Printed juco tote':  dict(src=180, fob=1.75, kg=0.30, cbm=0.0017, mfn=0.027, resale=2.40, inc=0.10),
 'Designer tote':      dict(src=470, fob=4.50, kg=0.45, cbm=0.0040, mfn=0.037, resale=10.50, inc=0.10),
 'Coffee sack (food-grade)': dict(src=115, fob=1.10, kg=0.65, cbm=0.0020, mfn=0.04, resale=1.80, inc=0.05),
}
EXP_OH_USD = 0.05  # per bag: inland to port, docs, QC, bank, sampling amortised
# freight per bag EUR
def fcl(b):
    n = min(int(66/b['cbm']), int(26000/b['kg']))
    if n>60000: n=60000
    ocean = 5000*U2E; dest = 295+150+700; ins = 0.002*1.1*b['fob']*U2E*n
    return (ocean+dest+ins)/n, n
def lcl(b, cbm=5):
    n = cbm/b['cbm']
    return (115*U2E*cbm + 450 + 120)/n, n
def air(b, n=1000):
    kg=b['kg']*n
    return (5.5*U2E*kg + 150)/n
def express(b): return 10*U2E*b['kg']
print("FX: USD->EUR",U2E)
for name,b in bags.items():
    src_e = tk(b['src']); fob_e=b['fob']*U2E
    oh = EXP_OH_USD*U2E
    exp_m = fob_e-src_e-oh
    inc = b['inc']*fob_e
    f,n = fcl(b); l,nl=lcl(b); a=air(b); x=express(b)
    print(f"\n== {name}: src €{src_e:.2f} FOB €{fob_e:.2f} exporter margin €{exp_m:.2f} ({exp_m/fob_e*100:.0f}% of FOB) +incentive €{inc:.2f} => {(exp_m+inc)/fob_e*100:.0f}%")
    print(f"   freight/bag FCL40HC €{f:.3f} (n={n}), LCL5cbm €{l:.3f} (n={nl:.0f}), air1000 €{a:.2f}, express €{x:.2f}")
    for rname,fr in [('FCL',f),('LCL',l),('Air',a),('Express',x)]:
        cv = fob_e+fr  # customs value approx CIF + DE costs (overstates slightly)
        for dname,d in [('EBA',0),('MFN',b['mfn'])]:
            duty=d*cv; landed=fob_e+fr+duty
            vat=0.19*(cv+duty)
            gm=(b['resale']-landed)/b['resale']
            print(f"   {rname:7s} {dname}: duty €{duty:.3f} landed €{landed:.2f} importVAT(reclaim) €{vat:.2f} buyer margin {gm*100:.0f}% (€{b['resale']-landed:.2f})")
# 40HC container example laminated
b=bags['Laminated shopper']; f,n=fcl(b)
n=44000
fob_e=b['fob']*U2E; src=tk(b['src']); oh=EXP_OH_USD*U2E
print("\nContainer: n",n,"revenue FOB €",n*fob_e,"src",n*src,"oh",n*oh,"gross",n*(fob_e-src-oh),"incentive",n*fob_e*0.10)
print(" fixed: PSI/testing etc")
print(" buyer: landed", n*(fob_e+f), "resale", n*b['resale'], "margin", n*(b['resale']-fob_e-f))
# Amazon B2C
def amazon(name,price,fba,lclf):
    b=bags[name]; net=price/1.19; vat=price-net
    cost=tk(b['src'])+EXP_OH_USD*U2E  # seller = exporter sourcing directly
    ref=0.15*price; ads=0.10*net; ret=0.03*net; stor=0.10; peak=0.10; inbound=0.25 # DE inbound to FBA
    fixed=0.95
    tot=cost+lclf+inbound+ref+fba+stor+peak+ads+ret+fixed
    print(f"\nAmazon {name} @€{price}: net ex VAT {net:.2f}, VAT {vat:.2f}; product {cost:.2f}, sea {lclf:.2f}, inbound {inbound}, referral {ref:.2f}, FBA {fba}, storage+peak 0.20, ads {ads:.2f}, returns {ret:.2f}, fixed {fixed}; total {tot:.2f}; profit {net-tot:.2f} ({(net-tot)/net*100:.0f}% of net)")
for name,price,fba in [('Plain shopper',8.99,3.49),('Printed juco tote',12.95,3.49),('Printed juco tote',16.95,3.49),('Designer tote',24.95,4.03),('Designer tote',34.95,4.03)]:
    l,_=lcl(bags[name]); amazon(name,price,fba,l)
