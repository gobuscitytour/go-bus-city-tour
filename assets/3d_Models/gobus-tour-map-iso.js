/* =====================================================================
   STATIC-CAMERA 3D version (lightweight): the isometric city is rendered
   once and the camera never moves. Only the coach moves: it is built once
   per heading (cached), then just translated each frame.
   Runs on #tourMap and on any element with data-gbmap
   (data-offset = how far left of centre the coach sits, data-zoom = view width factor).
   GoBus — live 3D Chicago City Tour map (section background)
   Real Chicago street grid + landmarks, a modern coach that drives the
   tour route, turns at real intersections, stops at each stop and goes
   behind buildings. Used by index.html: <div class="tour__map" id="tourMap"><svg></svg></div>
   ===================================================================== */
(()=>{
const run=host=>{
  host.classList.add('is-live');
  const NS='http://www.w3.org/2000/svg';
  const svg=host.querySelector('svg');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let mode='3d';
  const C=Math.cos(Math.PI/6);
  const HS=0.5;   // building height scale (1 = true height)
  /* ---------- Geo: lat/lng -> local meters (x east, y south), origin State & Madison ---------- */
  const O={lat:41.8820,lng:-87.6278};
  const KX=111320*Math.cos(O.lat*Math.PI/180),KY=110574;
  const LL=(lat,lng)=>[(lng-O.lng)*KX,(O.lat-lat)*KY];
  let OSM=null;

  /* ---------- Projection ---------- */
  const P=(x,y,z=0)=>mode==='3d'?[(x-y)*C,(x+y)*.5-z]:[x,y];
  const groundTf=()=>mode==='3d'?`matrix(${C} .5 ${-C} .5 0 0)`:'';
  const pstr=a=>a.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ');
  const el=(tag,attrs,parent)=>{const e=document.createElementNS(NS,tag);if(attrs)for(const k in attrs)e.setAttribute(k,attrs[k]);if(parent)parent.appendChild(e);return e;};

  /* =====================================================================
     STREETS (real lat/lng). [name, lat, lngWest, lngEast, widthMeters]
     ===================================================================== */
  const EW=[
    ['Chicago Ave',41.8966,-87.6370,-87.6225,20],
    ['Superior St',41.8956,-87.6370,-87.6175,12],
    ['Huron St',41.8947,-87.6370,-87.6175,12],
    ['Erie St',41.8940,-87.6370,-87.6165,12],
    ['Ontario St',41.8932,-87.6370,-87.6165,14],
    ['Ohio St',41.8924,-87.6370,-87.6160,14],
    ['Grand Ave',41.8917,-87.6370,-87.6128,16],
    ['Illinois St',41.8909,-87.6370,-87.6128,14],
    ['Hubbard St',41.8900,-87.6370,-87.6228,12],
    ['Wacker Dr',41.8866,-87.6366,-87.6180,22],
    ['Lake St',41.8857,-87.6435,-87.6203,14],
    ['Randolph St',41.8846,-87.6435,-87.6180,16],
    ['Washington St',41.8834,-87.6435,-87.6244,14],
    ['Madison St',41.8820,-87.6435,-87.6244,14],
    ['Monroe St',41.8806,-87.6435,-87.6180,16],
    ['Adams St',41.8794,-87.6435,-87.6244,14],
    ['Jackson Blvd',41.8781,-87.6435,-87.6180,16],
    ['Van Buren St',41.8768,-87.6435,-87.6244,12],
    ['Congress Pkwy',41.8757,-87.6435,-87.6180,26],
    ['Harrison St',41.8742,-87.6435,-87.6244,12],
    ['Balbo Ave',41.8730,-87.6355,-87.6180,12],
    ['8th St',41.8718,-87.6355,-87.6244,10],
    ['9th St',41.8707,-87.6355,-87.6244,10],
    ['11th St',41.8691,-87.6355,-87.6244,10],
    ['Roosevelt Rd',41.8675,-87.6435,-87.6150,22]
  ];
  // [name, lng, latSouth, latNorth, widthMeters]
  const NSs=[
    ['Jefferson St',-87.6427,41.8665,41.8857,12],
    ['Clinton St',-87.6410,41.8665,41.8857,12],
    ['Canal St',-87.6396,41.8665,41.8866,12],
    ['Wacker Dr',-87.6366,41.8757,41.8866,22],
    ['Orleans St',-87.6367,41.8872,41.8966,12],
    ['Franklin St',-87.6355,41.8675,41.8966,14],
    ['Wells St',-87.6339,41.8675,41.8966,14],
    ['LaSalle St',-87.6324,41.8675,41.8966,16],
    ['Clark St',-87.6309,41.8675,41.8966,14],
    ['Dearborn St',-87.6294,41.8675,41.8966,14],
    ['State St',-87.6278,41.8675,41.8966,18],
    ['Michigan Ave',-87.6244,41.8675,41.8966,24],
    ['St Clair St',-87.6228,41.8900,41.8966,12],
    ['Stetson Ave',-87.6222,41.8846,41.8866,12],
    ['Columbus Dr',-87.6203,41.8675,41.8966,18],
    ['Streeter Dr',-87.6128,41.8905,41.8930,12]
  ];
  const POLY=[ // polylines: [name, width, [[lat,lng]...]]
    ['Wabash Ave',14,[[41.8675,-87.6260],[41.8866,-87.6260],[41.8880,-87.6262],[41.8966,-87.6264]]],
    ['Lake Shore Dr',30,[[41.8640,-87.6180],[41.8866,-87.6180],[41.8885,-87.6172],[41.8917,-87.6168],[41.8945,-87.6172],[41.8955,-87.6178],[41.8965,-87.6190],[41.8975,-87.6205]]]
  ];

  /* Water, parks, pier (real lat/lng, simplified outlines) */
  const SHORE=[[41.8975,-87.6192],[41.8960,-87.6162],[41.8948,-87.6148],[41.8935,-87.6125],[41.8923,-87.6122],[41.8911,-87.6122],[41.8900,-87.6114],[41.8889,-87.6108],[41.8871,-87.6108],[41.8864,-87.6135],[41.8852,-87.6150],[41.8700,-87.6152],[41.8688,-87.6142],[41.8683,-87.6120],[41.8679,-87.6085],[41.8670,-87.6056],[41.8656,-87.6054],[41.8652,-87.6090],[41.8646,-87.6125],[41.8636,-87.6146],[41.8622,-87.6156]];
  const LAKE=[...SHORE,[41.8622,-87.5985],[41.8982,-87.5985],[41.8982,-87.6196]];
  const RIVER=[ // real width ~70-80 m
    [[41.8880,-87.6385],[41.8880,-87.6108],[41.8872,-87.6108],[41.8872,-87.6385]],               // main branch
    [[41.8880,-87.6386],[41.8880,-87.6377],[41.8975,-87.6404],[41.8975,-87.6413]],               // north branch
    [[41.8872,-87.6386],[41.8872,-87.6378],[41.8660,-87.6381],[41.8660,-87.6389]]                // south branch
  ];
  const PARKS=[
    [[41.8845,-87.6242],[41.8845,-87.6183],[41.8676,-87.6183],[41.8676,-87.6242]],               // Grant Park (incl. Millennium Park)
    [[41.8672,-87.6177],[41.8672,-87.6150],[41.8686,-87.6145],[41.8682,-87.6122],[41.8678,-87.6087],[41.8668,-87.6060],[41.8658,-87.6058],[41.8655,-87.6090],[41.8649,-87.6125],[41.8640,-87.6145],[41.8640,-87.6177]], // Museum Campus
    [[41.8863,-87.6201],[41.8863,-87.6184],[41.8848,-87.6184],[41.8848,-87.6201]]                // Maggie Daley / lakefront strip
  ];

  /* Landmarks: real centers, footprint (m) and real height tiers (m) */
  const LANDMARKS=[
    {n:'Willis Tower',c:[41.87878,-87.63605],tiers:[[68,68,205],[56,56,280],[44,44,368],[30,30,442]],ant:527,hi:1},
    {n:'311 S Wacker',c:[41.87745,-87.63600],tiers:[[54,54,230],[36,36,293]]},
    {n:'Chase Tower',c:[41.88130,-87.63015],tiers:[[60,40,259]]},
    {n:'Aon Center',c:[41.88515,-87.62150],tiers:[[59,59,346]],hi:1},
    {n:'Two Prudential',c:[41.88515,-87.62300],tiers:[[44,44,250],[28,28,303]]},
    {n:'St. Regis',c:[41.88610,-87.61920],tiers:[[42,30,363]]},
    {n:'Trump Tower',c:[41.88930,-87.62580],tiers:[[50,40,160],[42,32,280],[30,24,360],[18,16,423]],hi:1},
    {n:'Wrigley Building',c:[41.88980,-87.62485],tiers:[[35,40,100],[16,16,134]]},
    {n:'Tribune Tower',c:[41.89035,-87.62345],tiers:[[44,44,120],[24,24,141]]},
    {n:'Marina City W',c:[41.88930,-87.62895],tiers:[[30,30,179]]},
    {n:'Marina City E',c:[41.88930,-87.62830],tiers:[[30,30,179]]},
    {n:'Lake Point Tower',c:[41.89130,-87.61500],tiers:[[36,36,197]]},
    {n:'Art Institute',c:[41.87930,-87.62340],tiers:[[95,150,22]],low:1},
    {n:'Art Institute Modern Wing',c:[41.88010,-87.62200],tiers:[[120,60,20]],low:1},
    {n:'Field Museum',c:[41.86630,-87.61630],tiers:[[140,100,30]],hi:1,low:1},
    {n:'Shedd Aquarium',c:[41.86780,-87.61380],tiers:[[90,70,22]],hi:1,low:1},
    {n:'Adler Planetarium',c:[41.86630,-87.60680],tiers:[[50,40,16]],hi:1,low:1},
    {n:'Navy Pier Headhouse',c:[41.89170,-87.61080],tiers:[[120,70,18]],low:1},
    {n:'Navy Pier Festival Hall',c:[41.89170,-87.60300],tiers:[[180,85,20]],low:1}
  ];
  const PIER=[[41.8922,-87.6125],[41.8922,-87.6005],[41.8912,-87.6005],[41.8912,-87.6125]];

  /* Building districts: grid cells between real streets */
  const DISTRICTS=[
    {name:'loop',xs:[-87.6366,-87.6355,-87.6339,-87.6324,-87.6309,-87.6294,-87.6278,-87.6260,-87.6244],ys:[41.8866,41.8857,41.8846,41.8834,41.8820,41.8806,41.8794,41.8781,41.8768,41.8757]},
    {name:'south',xs:[-87.6376,-87.6355,-87.6339,-87.6324,-87.6309,-87.6294,-87.6278,-87.6260,-87.6244],ys:[41.8757,41.8742,41.8730,41.8718,41.8707,41.8691,41.8675]},
    {name:'west',xs:[-87.6435,-87.6427,-87.6410,-87.6396],ys:[41.8857,41.8846,41.8834,41.8820,41.8806,41.8794,41.8781,41.8768,41.8757,41.8742,41.8675]},
    {name:'lse',xs:[-87.6244,-87.6222,-87.6203,-87.6180],ys:[41.8866,41.8857,41.8846]},
    {name:'rn',xs:[-87.6367,-87.6355,-87.6339,-87.6324,-87.6309,-87.6294,-87.6278,-87.6263,-87.6244],ys:[41.8881,41.8900,41.8909,41.8917,41.8924,41.8932,41.8940,41.8947,41.8956,41.8966,41.8975]},
    {name:'sv',xs:[-87.6244,-87.6228,-87.6203,-87.6172,-87.6128],ys:[41.8881,41.8900,41.8909,41.8917,41.8924,41.8932,41.8940,41.8947,41.8956,41.8966,41.8975]}
  ];

  /* =====================================================================
     TOUR ROUTE — every vertex is a real intersection; every leg runs
     along a real street. stop:{...} marks a stop at that vertex.
     ===================================================================== */
  const ROUTE_DEF=[
    {ll:[41.8806,-87.6244],on:'Michigan Ave',stop:{name:'Michigan Ave & Monroe',t:0,desc:'Boarding point in the Loop, steps from Millennium Park and the Art Institute.'}},
    {ll:[41.8834,-87.6244],on:'Michigan Ave',stop:{name:'Cloud Gate',t:8,desc:'Millennium Park at Michigan & Washington, home of Cloud Gate, known to everyone as The Bean.'}},
    {ll:[41.8917,-87.6244],on:'Grand Ave'},
    {ll:[41.8917,-87.6128],on:'Streeter Dr',stop:{name:'Navy Pier',t:24,desc:'Grand Ave & Streeter Dr at the Navy Pier entrance: rides, restaurants and skyline views over Lake Michigan.'}},
    {ll:[41.8909,-87.6128],on:'Illinois St'},
    {ll:[41.8909,-87.6203],on:'Columbus Dr'},
    {ll:[41.8866,-87.6203],on:'Wacker Dr'},
    {ll:[41.8866,-87.6278],on:'Wacker Dr',stop:{name:'Chicago Riverwalk',t:42,desc:'Wacker Dr & State St on the river, with views of Marina City, Trump Tower and the Wrigley Building.'}},
    {ll:[41.8866,-87.6366],on:'Wacker Dr'},
    {ll:[41.8794,-87.6366],on:'Wacker Dr',stop:{name:'Willis Tower',t:55,desc:'Wacker Dr & Adams St. Once the Sears Tower; the Skydeck is on the 103rd floor, with a glass Ledge.'}},
    {ll:[41.8757,-87.6366],on:'Congress Pkwy'},
    {ll:[41.8757,-87.6203],on:'Columbus Dr'},
    {ll:[41.8675,-87.6203],on:'Roosevelt Rd'},
    {ll:[41.8675,-87.6180],on:'Lake Shore Dr',stop:{name:'Museum Campus',t:72,desc:'Roosevelt Rd & Lake Shore Dr, gateway to the Field Museum, Shedd Aquarium and Adler Planetarium.'}},
    {ll:[41.8806,-87.6180],on:'Monroe St'},
    {ll:[41.8806,-87.6244],on:'Michigan Ave'}
  ];

  /* ---------- Build geometry in meters ---------- */
  const toXY=a=>a.map(p=>LL(p[0],p[1]));
  let roads=[],water=[],parks=[],piers=[],buildings=[];

  const fallbackRoads=()=>{
    const r=[];
    EW.forEach(([n,lat,a,b,w])=>r.push({n,w,pts:[LL(lat,a),LL(lat,b)]}));
    NSs.forEach(([n,lng,a,b,w])=>r.push({n,w,pts:[LL(a,lng),LL(b,lng)]}));
    POLY.forEach(([n,w,p])=>r.push({n,w,pts:toXY(p)}));
    return r;
  };
  const lakeXY=toXY(LAKE);

  const inPoly=(pt,poly)=>{let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const[xi,yi]=poly[i],[xj,yj]=poly[j];if((yi>pt[1])!==(yj>pt[1])&&pt[0]<(xj-xi)*(pt[1]-yi)/(yj-yi)+xi)c=!c;}return c;};
  const rectPts=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];

  let seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;

  function buildFallback(){
    roads=fallbackRoads();
    water=RIVER.map(toXY);
    parks=PARKS.map(toXY);
    piers=[];
    // obstacles a building may not touch: road bands (sampled every 10 m), river, landmarks
    const bands=[];
    roads.forEach(r=>{const hw=r.w/2+3;for(let i=0;i<r.pts.length-1;i++){const[a,b]=[r.pts[i],r.pts[i+1]],L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(L/10));
      const axis=Math.abs(b[0]-a[0])>Math.abs(b[1]-a[1])?'h':'v';
      for(let k=0;k<n;k++){const p0=[a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n],p1=[a[0]+(b[0]-a[0])*(k+1)/n,a[1]+(b[1]-a[1])*(k+1)/n];
        bands.push(axis==='h'?[Math.min(p0[0],p1[0]),Math.min(p0[1],p1[1])-hw,Math.max(p0[0],p1[0]),Math.max(p0[1],p1[1])+hw]:[Math.min(p0[0],p1[0])-hw,Math.min(p0[1],p1[1]),Math.max(p0[0],p1[0])+hw,Math.max(p0[1],p1[1])]);}}});
    const obst=[...bands];
    water.forEach(w=>{const xs=w.map(p=>p[0]),ys=w.map(p=>p[1]);obst.push([Math.min(...xs)-4,Math.min(...ys)-4,Math.max(...xs)+4,Math.max(...ys)+4]);});
    // landmark boxes
    const lm=[];
    LANDMARKS.forEach(L=>{const[cx,cy]=LL(...L.c);let z0=0;L.tiers.forEach((t,i)=>{const[w,d,top]=t;const b=[cx-w/2,cy-d/2,cx+w/2,cy+d/2];
      lm.push({pts:rectPts(...b),bb:b,z0:z0*HS,z1:top*HS,cls:L.hi?'hi':'lm',name:L.n,ant:i===L.tiers.length-1&&L.ant?L.ant*HS:0});z0=top;});
      const t0=L.tiers[0];obst.push([cx-t0[0]/2-8,cy-t0[1]/2-8,cx+t0[0]/2+8,cy+t0[1]/2+8]);});
    // clip a rect away from an obstacle, keeping the largest remaining piece
    const clip=(R,o)=>{if(R[0]>=o[2]||R[2]<=o[0]||R[1]>=o[3]||R[3]<=o[1])return R;
      const c=[[R[0],R[1],Math.min(R[2],o[0]),R[3]],[Math.max(R[0],o[2]),R[1],R[2],R[3]],[R[0],R[1],R[2],Math.min(R[3],o[1])],[R[0],Math.max(R[1],o[3]),R[2],R[3]]];
      let best=null,ba=0;c.forEach(r=>{const a=Math.max(0,r[2]-r[0])*Math.max(0,r[3]-r[1]);if(a>ba){ba=a;best=r;}});return best;};
    const parkXY=parks;
    const heightFor=(d)=>{const r=rnd();switch(d){
      case'loop':return 40+Math.pow(r,1.5)*190;case'lse':return 70+r*160;case'sv':return 30+Math.pow(r,1.4)*170;
      case'rn':return 20+Math.pow(r,1.8)*140;case'south':return 15+Math.pow(r,2)*120;default:return 12+Math.pow(r,2.2)*90;}};
    DISTRICTS.forEach(D=>{
      for(let i=0;i<D.xs.length-1;i++)for(let j=0;j<D.ys.length-1;j++){
        const a=LL(D.ys[j],D.xs[i]),b=LL(D.ys[j+1],D.xs[i+1]);
        let R=[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1])];
        for(const o of obst){R=clip(R,o);if(!R||R[2]-R[0]<12||R[3]-R[1]<12){R=null;break;}}
        if(!R)continue;
        const cen=[(R[0]+R[2])/2,(R[1]+R[3])/2];
        if(parkXY.some(p=>inPoly(cen,p)))continue;
        if(rectPts(...R).some(p=>inPoly(p,lakeXY)))continue;
        // split into lots with alleys
        const w=R[2]-R[0],h=R[3]-R[1],lots=[];
        const nx=w>95?2:1,ny=h>120?2:1,al=5;
        for(let ix=0;ix<nx;ix++)for(let iy=0;iy<ny;iy++){
          const x0=R[0]+(w+al)*ix/nx,x1=R[0]+(w+al)*(ix+1)/nx-al,y0=R[1]+(h+al)*iy/ny,y1=R[1]+(h+al)*(iy+1)/ny-al;
          if(rnd()>.62&&x1-x0>34){const m=x0+(x1-x0)*(.4+rnd()*.2);lots.push([x0,y0,m-2,y1],[m+2,y0,x1,y1]);}else lots.push([x0,y0,x1,y1]);
        }
        lots.forEach(L=>{let hgt=heightFor(D.name);if(rnd()<.12)hgt=10+rnd()*20;buildings.push({pts:rectPts(...L),bb:L,z0:0,z1:hgt*HS,cls:''});});
      }
    });
    buildings.push(...lm);
    const pb=toXY(PIER),pxs=pb.map(p=>p[0]),pys=pb.map(p=>p[1]);
    buildings.push({pts:pb,bb:[Math.min(...pxs),Math.min(...pys),Math.max(...pxs),Math.max(...pys)],z0:0,z1:3,cls:'deck'});
  }

  function buildOSM(){
    const flat=a=>{const o=[];for(let i=0;i<a.length;i+=2)o.push([a[i],a[i+1]]);return o;};
    roads=OSM.roads.map(r=>({w:r[0],pts:flat(r[1]),n:r[2]||''}));
    water=OSM.water.map(flat);parks=OSM.parks.map(flat);piers=(OSM.piers||[]).map(flat);
    const hiPts=LANDMARKS.filter(l=>l.hi).map(l=>LL(...l.c));
    buildings=OSM.buildings.map(b=>{const pts=flat(b[1]),xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
      return{pts,bb:[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)],z0:(b[2]||0)*HS,z1:Math.max(3,b[0])*HS,cls:hiPts.some(h=>inPoly(h,pts))?'hi':''};});
  }


  /* ---------- Route (rebuilt when exact OSM data arrives) ---------- */
  let ROUTE,RP,seg,total,STOPS;
  function setupRoute(){
    ROUTE=ROUTE_DEF.map(r=>({...r,p:LL(...r.ll)}));
    if(OSM){const verts=[];roads.forEach(r=>r.pts.forEach(p=>verts.push(p)));
      ROUTE.forEach(r=>{let best=null,bd=40;verts.forEach(v=>{const d=Math.hypot(v[0]-r.p[0],v[1]-r.p[1]);if(d<bd){bd=d;best=v;}});if(best)r.p=best.slice();});}
    RP=ROUTE.map(r=>r.p);seg=[];total=0;
    for(let i=0;i<RP.length-1;i++){const a=RP[i],b=RP[i+1],len=Math.hypot(b[0]-a[0],b[1]-a[1]);seg.push({a,b,len,d0:total});total+=len;}
    STOPS=[];ROUTE.forEach((r,i)=>{if(r.stop&&i<ROUTE.length-1)STOPS.push({...r.stop,p:r.p,d:i===0?0:seg[i].d0});});
  }
  const pos=d=>{d=((d%total)+total)%total;for(const s of seg){if(d<=s.d0+s.len){const k=(d-s.d0)/s.len;return[s.a[0]+(s.b[0]-s.a[0])*k,s.a[1]+(s.b[1]-s.a[1])*k];}}return RP[0].slice();};

  /* ---------- Depth ordering (isometric painter's sort) ---------- */
  const sxr=b=>[b.bb[0]-b.bb[3],b.bb[2]-b.bb[1]];
  // returns -1 if A must be drawn before B, 1 if after, 0 if independent
  function order(A,B){
    const a=sxr(A),b=sxr(B);if(a[1]<=b[0]||b[1]<=a[0])return 0;
    const e=.01;
    if(A.bb[2]<=B.bb[0]+e||A.bb[3]<=B.bb[1]+e)return -1;
    if(B.bb[2]<=A.bb[0]+e||B.bb[3]<=A.bb[1]+e)return 1;
    if(A.z1<=B.z0+e)return -1;if(B.z1<=A.z0+e)return 1;
    return 0;
  }
  function depthSort(list){
    const n=list.length,indeg=new Array(n).fill(0),out=Array.from({length:n},()=>[]);
    const idx=list.map((b,i)=>i).sort((i,j)=>sxr(list[i])[0]-sxr(list[j])[0]);
    for(let ii=0;ii<n;ii++){const i=idx[ii],ri=sxr(list[i])[1];
      for(let jj=ii+1;jj<n;jj++){const j=idx[jj];if(sxr(list[j])[0]>=ri)break;
        const o=order(list[i],list[j]);if(o<0){out[i].push(j);indeg[j]++;}else if(o>0){out[j].push(i);indeg[i]++;}}}
    const key=i=>list[i].bb[0]+list[i].bb[1]+list[i].bb[2]+list[i].bb[3]+list[i].z0*.01;
    // min-heap on depth key
    const h=[];const push=i=>{h.push(i);let c=h.length-1;while(c>0){const p=(c-1)>>1;if(key(h[p])<=key(h[c]))break;[h[p],h[c]]=[h[c],h[p]];c=p;}};
    const pop=()=>{const t=h[0],l=h.pop();if(h.length){h[0]=l;let c=0;for(;;){let m=c;const a=2*c+1,b=a+1;if(a<h.length&&key(h[a])<key(h[m]))m=a;if(b<h.length&&key(h[b])<key(h[m]))m=b;if(m===c)break;[h[m],h[c]]=[h[c],h[m]];c=m;}}return t;};
    for(let i=0;i<n;i++)if(!indeg[i])push(i);
    const res=[],done=new Uint8Array(n);
    while(res.length<n){
      if(!h.length){let bi=-1;for(let i=0;i<n;i++)if(!done[i]&&(bi<0||key(i)<key(bi)))bi=i;indeg[bi]=0;push(bi);} // break cycles
      const i=pop();if(done[i])continue;done[i]=1;res.push(list[i]);
      out[i].forEach(j=>{if(--indeg[j]<=0&&!done[j])push(j);});
    }
    return res;
  }

  /* ---------- Prism (extruded footprint) ---------- */
  /* ---------- Window textures: tiling patterns skewed onto the two visible wall planes ---------- */
  function windowDefs(svgEl){
    const defs=el('defs',{},svgEl);
    let s=97;const r=()=>(s=(s*16807)%2147483647)/2147483647;
    const TW=24,TH=18; // tile = 4 window columns x 4 floors (scene units)
    const make=(id,bg,win,lit,tf,litP)=>{
      const p=el('pattern',{id,patternUnits:'userSpaceOnUse',width:TW,height:TH,patternTransform:tf},defs);
      el('rect',{class:bg,x:0,y:0,width:TW,height:TH},p);
      for(let row=0;row<4;row++){
        el('rect',{class:'wf',x:0,y:row*4.5,width:TW,height:.55},p);           // floor slab line
        for(let col=0;col<4;col++)el('rect',{class:r()<litP?lit:win,x:col*6+1.1,y:row*4.5+1.15,width:3.8,height:2.5},p);
      }
    };
    const S=`matrix(${C} .5 0 1 0 0)`,E=`matrix(${-C} .5 0 1 0 0)`;
    for(let k=0;k<3;k++){make('gbWs'+k,'wb-s','ww','wl',S,[.12,.22,.32][k]);make('gbWe'+k,'wb-e','ww','wl',E,[.12,.22,.32][k]);}
    make('gbWsH','wbh-s','whw','wl',S,.15);make('gbWeH','wbh-e','whw','wl',E,.15);
  }
  const hashB=b=>Math.abs(Math.round(b.bb[0]*7+b.bb[1]*13+b.bb[2]*3))%1000;
  function prism(g,pts,z0,z1,cls,bld){
    const grp=el('g',{class:cls},g);
    const tall=bld&&mode==='3d'&&z1-z0>6&&!/deck/.test(cls||'');
    const v=bld?hashB(bld)%3:0,hi=/\bhi\b/.test(cls||'');
    if(mode==='3d'){
      let A=0;for(let i=0;i<pts.length;i++){const p=pts[i],q=pts[(i+1)%pts.length];A+=p[0]*q[1]-q[0]*p[1];}
      const walls=[];
      for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length],dx=b[0]-a[0],dy=b[1]-a[1];
        const nx=A>0?dy:-dy,ny=A>0?-dx:dx;
        if(nx+ny>0)walls.push({a,b,k:a[0]+a[1]+b[0]+b[1],c:Math.abs(ny)>=Math.abs(nx)?'s':'e'});}
      walls.sort((p,q)=>p.k-q.k).forEach(w=>{
        const at={class:w.c,points:pstr([P(w.a[0],w.a[1],z0),P(w.b[0],w.b[1],z0),P(w.b[0],w.b[1],z1),P(w.a[0],w.a[1],z1)])};
        if(tall)at.style=`fill:url(#gbW${w.c}${hi?'H':v})`;
        el('polygon',at,grp);
        // ground-floor band (lobby / storefronts) on taller buildings
        if(tall&&z1-z0>14&&z0===0)el('polygon',{class:'gs',points:pstr([P(w.a[0],w.a[1],0),P(w.b[0],w.b[1],0),P(w.b[0],w.b[1],2.6),P(w.a[0],w.a[1],2.6)])},grp);
      });
    }
    el('polygon',{class:'t',points:pstr(pts.map(p=>P(p[0],p[1],mode==='3d'?z1:0)))},grp);
    // roof: parapet inset + mechanical penthouse on bigger roofs
    if(tall&&bld.bb[2]-bld.bb[0]>16&&bld.bb[3]-bld.bb[1]>16&&!bld.ant){
      const[x0,y0,x1,y1]=bld.bb,i=2.2;
      if(pts.length===4)el('polygon',{class:'gb-roof',points:pstr([[x0+i,y0+i],[x1-i,y0+i],[x1-i,y1-i],[x0+i,y1-i]].map(p=>P(p[0],p[1],z1)))},grp);
      const h=hashB(bld),cx=x0+(x1-x0)*(.35+(h%30)/100),cy=y0+(y1-y0)*(.35+(h%23)/100),w=Math.min(14,(x1-x0)*.3),d=Math.min(12,(y1-y0)*.28),hh=2+(h%5);
      const pp=[[cx-w/2,cy-d/2],[cx+w/2,cy-d/2],[cx+w/2,cy+d/2],[cx-w/2,cy+d/2]];
      if(pts.length===4||pp.every(q=>inPoly(q,pts))){
        const sub=el('g',{class:'gb-pent'},grp);
        el('polygon',{class:'s',points:pstr([P(pp[0][0],pp[3][1],z1),P(pp[1][0],pp[3][1],z1),P(pp[1][0],pp[3][1],z1+hh),P(pp[0][0],pp[3][1],z1+hh)])},sub);
        el('polygon',{class:'e',points:pstr([P(pp[1][0],pp[0][1],z1),P(pp[1][0],pp[3][1],z1),P(pp[1][0],pp[3][1],z1+hh),P(pp[1][0],pp[0][1],z1+hh)])},sub);
        el('polygon',{class:'t',points:pstr(pp.map(q=>P(q[0],q[1],z1+hh)))},sub);
        if(h%4===0&&z1>60){const a=P(cx,cy,z1+hh),b=P(cx,cy,z1+hh+10+(h%9));el('line',{class:'gb-mast',x1:a[0],y1:a[1],x2:b[0],y2:b[1]},grp);}
      }
    }
    return grp;
  }




  // shadow of a box footprint: convex hull of footprint + shifted footprint
  function hull8(a,b){const P0=[...a,...b].map(p=>[p[0],p[1]]).sort((p,q)=>p[0]-q[0]||p[1]-q[1]);
    const cr=(o,p,q)=>(p[0]-o[0])*(q[1]-o[1])-(p[1]-o[1])*(q[0]-o[0]);const lo=[],up=[];
    for(const p of P0){while(lo.length>1&&cr(lo[lo.length-2],lo[lo.length-1],p)<=0)lo.pop();lo.push(p);}
    for(let i=P0.length-1;i>=0;i--){const p=P0[i];while(up.length>1&&cr(up[up.length-2],up[up.length-1],p)<=0)up.pop();up.push(p);}
    return lo.slice(0,-1).concat(up.slice(0,-1));}

  /* ---------- Render the city ---------- */
  let gB,busNode,busSlot=-1,gStops,sorted=[],fixed=[],K=1;
  const pin=(g,x,y)=>{fixed.push({g,x,y});g.setAttribute('transform',`translate(${x} ${y}) scale(${K})`);return g;};
  function groundText(g,txt,x,y,size,cls,vertical){
    el('text',{class:cls,x:0,y:0,'font-size':size,'text-anchor':'middle','dominant-baseline':'central',transform:`translate(${x.toFixed(1)} ${y.toFixed(1)})${vertical?' rotate(-90)':''}`},g).textContent=txt;
  }
  function render(){
    svg.innerHTML='';fixed=[];
    windowDefs(svg);
    const world=el('g',{},svg);
    const xsAll=[...lakeXY.map(p=>p[0]),...roads.flatMap(r=>r.pts.map(p=>p[0]))],ysAll=[...lakeXY.map(p=>p[1]),...roads.flatMap(r=>r.pts.map(p=>p[1]))];
    const X0=Math.min(...xsAll),X1=Math.max(...xsAll),Y0=Math.min(...ysAll),Y1=Math.max(...ysAll);
    window.__gbExt=[X0,Y0,X1,Y1];

    // ---- Ground (drawn in plan meters through one affine transform) ----
    const G=el('g',{transform:groundTf()},world);
    el('rect',{class:'gb-land',x:X0,y:Y0,width:X1-X0,height:Y1-Y0},G);
    parks.forEach(p=>el('polygon',{class:'gb-park',points:pstr(p)},G));
    el('polygon',{class:'gb-water',points:pstr(lakeXY)},G);
    water.forEach(w=>el('polygon',{class:'gb-water',points:pstr(w)},G));
    piers.forEach(p=>el('polygon',{class:'gb-pier',points:pstr(p),'stroke-width':1},G));
    const RE=el('g',{},G),RS=el('g',{},G);
    const SHD=el('g',{class:'gb-shadow'},G);
    roads.forEach(r=>{el('polyline',{class:'gb-road-edge',points:pstr(r.pts),'stroke-width':r.w+3},RE);el('polyline',{class:'gb-road',points:pstr(r.pts),'stroke-width':r.w},RS);});
    // street names painted on the road
    const SL=el('g',{},G);
    const lab=[['Michigan Ave',41.8728,'ns'],['State St',41.8722,'ns'],['LaSalle St',41.8722,'ns'],['Dearborn St',41.8935,'ns'],['Columbus Dr',41.8735,'ns'],['Lake Shore Dr',41.8740,'ns'],['Wacker Dr',41.8830,'nsw'],['Wells St',41.8935,'ns'],['Clark St',41.8722,'ns'],['Franklin St',41.8935,'ns'],
               ['Wacker Dr',-87.6325,'ew'],['Congress Pkwy',-87.6315,'ew'],['Roosevelt Rd',-87.6318,'ew'],['Grand Ave',-87.6320,'ew'],['Illinois St',-87.6175,'ew'],['Randolph St',-87.6330,'ew'],['Monroe St',-87.6212,'ew'],['Jackson Blvd',-87.6212,'ew'],['Ohio St',-87.6320,'ew'],['Chicago Ave',-87.6320,'ew'],['Madison St',-87.6330,'ew'],['Lake St',-87.6420,'ew']];
    lab.forEach(([n,v,t])=>{
      if(t==='ew'){const r=EW.find(e=>e[0]===n);if(r){const[x,y]=LL(r[1],v);groundText(SL,n.toUpperCase(),x,y,Math.min(9,r[4]*.55),'gb-st',false);}}
      else{const r=t==='nsw'?NSs.find(e=>e[0]===n):(NSs.find(e=>e[0]===n)||POLY.find(e=>e[0]===n));if(!r)return;
        const lng=Array.isArray(r[2])?r[2][0][1]:r[1],w=Array.isArray(r[2])?r[1]:r[4];const[x,y]=LL(v,lng);groundText(SL,n.toUpperCase(),x,y,Math.min(9,w*.55),'gb-st',true);}
    });
    // water / park names
    const[lx,ly]=LL(41.8790,-87.6080);groundText(G,'LAKE MICHIGAN',lx,ly,46,'gb-area w',true);
    const[rx,ry]=LL(41.8876,-87.6345);groundText(G,'CHICAGO RIVER',rx,ry,9,'gb-area w',false);
    const[gx,gy]=LL(41.8712,-87.6222);groundText(G,'GRANT PARK',gx,gy,20,'gb-area g',false);
    const[mx,my]=LL(41.8830,-87.6222);groundText(G,'MILLENNIUM PARK',mx,my,12,'gb-area g',false);
    const[cx,cy]=LL(41.8647,-87.6105);groundText(G,'MUSEUM CAMPUS',cx,cy,13,'gb-area g',false);
    const[nx,ny]=LL(41.8928,-87.6060);groundText(G,'NAVY PIER',nx,ny,14,'gb-area w',false);

    buildings.forEach(b=>{if(b.z1<4)return;const o=Math.min(90,b.z1*.55),dx=o*.55,dy=-o*.85;const pts=b.pts,sh=pts.map(p=>[p[0]+dx,p[1]+dy]);
      const xs=[...pts,...sh].map(p=>p[0]),ys=[...pts,...sh].map(p=>p[1]);el('polygon',{points:pstr([...pts,...sh].length===8?hull8(pts,sh):sh)},SHD);});

    // ---- Route on the road surface (under buildings, so nearer buildings hide it) ----
    const rp=pstr(RP);
    el('polyline',{class:'gb-route-glow',points:rp,'stroke-width':26},G);
    el('polyline',{class:'gb-route-case',points:rp,'stroke-width':11},G);
    el('polyline',{class:'gb-route',points:rp,'stroke-width':6},G);
    if(false)el('polyline',{class:'gb-flow',points:rp,'stroke-width':2,'stroke-dasharray':'6 54'},G);
    RP.slice(0,-1).forEach((p,i)=>{if(ROUTE[i].stop)el('circle',{class:'gb-ring',cx:p[0],cy:p[1],r:16,'stroke-width':1.5},G);else el('circle',{class:'gb-vertex',cx:p[0],cy:p[1],r:4.5,'stroke-width':2},G);});

    // ---- Buildings, depth sorted; the bus is slotted into this order every frame ----
    gB=el('g',{},world);
    sorted=mode==='3d'?depthSort(buildings):buildings;
    sorted.forEach(b=>{b.node=prism(gB,b.pts,b.z0,b.z1,'gb-b '+(b.cls||''),b);
      if(b.ant&&mode==='3d'){const c=[(b.bb[0]+b.bb[2])/2,(b.bb[1]+b.bb[3])/2];[[-6,-4],[6,4]].forEach(o=>{const p0=P(c[0]+o[0],c[1]+o[1],b.z1),p1=P(c[0]+o[0],c[1]+o[1],b.ant);el('line',{x1:p0[0],y1:p0[1],x2:p1[0],y2:p1[1],stroke:'#8E9AAB','stroke-width':1.3},b.node);});}});
    busNode=el('g',{class:'gb-bus'});busSlot=-1;

    // ---- Ghost of the route where buildings hide it ----
    if(mode==='3d'){const GG=el('g',{transform:groundTf()},world);el('polyline',{class:'gb-ghost',points:rp,'stroke-width':3,'stroke-dasharray':'8 10'},GG);}

    // ---- Neighbourhood names (floating) ----
    const HD=el('g',{},world);
    [['THE LOOP',41.8800,-87.6320],['RIVER NORTH',41.8935,-87.6320],['STREETERVILLE',41.8945,-87.6200],['WEST LOOP',41.8810,-87.6420],['SOUTH LOOP',41.8710,-87.6300],['LAKESHORE EAST',41.8858,-87.6195]].forEach(([t,a,b])=>{const[x,y]=LL(a,b),q=P(x,y,mode==='3d'?120:0);el('text',{class:'gb-hood',x:0,y:0},pin(el('g',{},HD),q[0],q[1])).textContent=t;});

    // ---- Bus tag + stops (always on top) ----
    gStops=el('g',{},world);
    STOPS.forEach((s,i)=>{
      const g=el('g',{class:'gb-stop'+(i===0?' start':''),'data-i':i},gStops);
      const base=P(s.p[0],s.p[1],0),top=P(s.p[0],s.p[1],mode==='3d'?70:0);
      if(mode==='3d')el('line',{class:'stem',x1:base[0],y1:base[1],x2:top[0],y2:top[1],'vector-effect':'non-scaling-stroke'},g);
      const pg=pin(el('g',{},g),top[0],top[1]);
      el('circle',{class:'pin',cx:0,cy:0,r:10},pg);
      el('text',{class:'num',x:0,y:3.5},pg).textContent=i+1;
      const left=[0,2,4].includes(i);
      el('text',{class:'lbl',x:left?-15:15,y:4,'text-anchor':left?'end':'start'},pg).textContent=s.name;
    });

    busNode=el('g',{class:'gb-bus'});busSlot=-1;
  }


  /* =====================================================================
     MODERN COACH — built from boxes in the bus's own frame
     (u = forward, v = sideways, z = up). Sized ×2.2 so it reads at city scale.
     ===================================================================== */
  const S=2.5, BL=6.85*S, BW=1.28*S, BH=3.7*S, LIFT=.35*S;   // half-length, half-width, height, ground clearance
  const hex=(h,k)=>{const n=parseInt(h.slice(1),16);let r=n>>16,g=n>>8&255,b=n&255;r=Math.round(r*k);g=Math.round(g*k);b=Math.round(b*k);return`rgb(${Math.min(255,r)},${Math.min(255,g)},${Math.min(255,b)})`;};
  let F; // current frame {x,y,ux,uy,vx,vy}
  const W=(a,b,z)=>[F.x+F.ux*a+F.vx*b,F.y+F.uy*a+F.vy*b,z];
  const PJ=q=>P(q[0],q[1],q[2]);
  const poly=(g,pts,fill,extra)=>el('polygon',Object.assign({points:pstr(pts.map(PJ)),fill},extra||{}),g);
  // normals of the 4 sides in world space; visible when facing the viewer (+x,+y)
  const faceVis=(nx,ny)=>nx+ny>0.02;
  const light=(nx,ny)=>.82+.18*Math.max(0,ny-nx*.4);      // south-facing faces brighter, east-facing darker
  function box(g,a0,a1,b0,b1,z0,z1,col,opt={}){
    const sides=[
      {n:[F.ux,F.uy],q:[[a1,b0],[a1,b1]],id:'front'},
      {n:[-F.ux,-F.uy],q:[[a0,b1],[a0,b0]],id:'back'},
      {n:[F.vx,F.vy],q:[[a1,b1],[a0,b1]],id:'left'},
      {n:[-F.vx,-F.vy],q:[[a0,b0],[a1,b0]],id:'right'}];
    const vis=sides.filter(s=>faceVis(s.n[0],s.n[1]));
    vis.sort((s,t)=>{const k=f=>{const p=W(...f.q[0],0),q=W(...f.q[1],0);return p[0]+p[1]+q[0]+q[1];};return k(s)-k(t);});
    vis.forEach(s=>{const[A,B]=s.q;poly(g,[W(A[0],A[1],z0),W(B[0],B[1],z0),W(B[0],B[1],z1),W(A[0],A[1],z1)],hex(opt[s.id]||col,light(s.n[0],s.n[1])),{stroke:'rgba(5,15,30,.55)','stroke-width':.6,'stroke-linejoin':'round'});});
    if(!opt.noTop)poly(g,[W(a0,b0,z1),W(a1,b0,z1),W(a1,b1,z1),W(a0,b1,z1)],opt.top||col,{stroke:'rgba(5,15,30,.45)','stroke-width':.6,'stroke-linejoin':'round'});
    return vis.map(s=>s.id);
  }
  // a flat panel painted on a side face (b fixed) or front/back face (a fixed)
  const sidePanel=(g,b,a0,a1,z0,z1,fill,extra)=>poly(g,[W(a0,b,z0),W(a1,b,z0),W(a1,b,z1),W(a0,b,z1)],fill,extra);
  const endPanel=(g,a,b0,b1,z0,z1,fill,extra)=>poly(g,[W(a,b0,z0),W(a,b1,z0),W(a,b1,z1),W(a,b0,z1)],fill,extra);
  function wheel(g,b,a){ // wheel disc in the side plane
    const r=.5*S,cz=.5*S,pts=[];for(let i=0;i<14;i++){const t=i/14*Math.PI*2;pts.push(W(a+Math.cos(t)*r,b,cz+Math.sin(t)*r));}
    poly(g,pts,'#0B0F16');
    const hub=[];for(let i=0;i<10;i++){const t=i/10*Math.PI*2;hub.push(W(a+Math.cos(t)*r*.45,b,cz+Math.sin(t)*r*.45));}
    poly(g,hub,'#A9B4C2');
  }
  function drawBusAt(g,px,py,ux,uy){
    // heading = direction between two look-ahead points, so the coach turns smoothly at corners
    F={x:px,y:py,ux,uy,vx:-uy,vy:ux};
    // soft ground shadow
    poly(g,[W(-BL-1,-BW-.6,0),W(BL+1,-BW-.6,0),W(BL+1.6,BW+1.4,0),W(-BL-.4,BW+1.4,0)],'rgba(0,0,0,.35)');
    // body
    const vis=box(g,-BL,BL,-BW,BW,LIFT,BH,'#F4F6F9',{top:'#FFFFFF'});
    const sideB=vis.includes('left')?BW+.02:vis.includes('right')?-BW-.02:null;
    if(sideB!==null){
      // wheels, skirt, red brand stripe, blue accent, window band with pillars, door
      wheel(g,sideB,-BL+2.3*S);wheel(g,sideB,BL-2.0*S);wheel(g,sideB,BL-3.2*S);
      sidePanel(g,sideB,-BL,BL,LIFT,LIFT+.32*S,'#C9D1DC');
      sidePanel(g,sideB,-BL+.2,BL-.2,1.25*S,1.55*S,'#E4002B');
      sidePanel(g,sideB,-BL+.2,BL-.2,1.62*S,1.7*S,'#41B6E6');
      sidePanel(g,sideB,-BL+.5*S,BL-1.25*S,1.95*S,3.25*S,'#16263A');
      for(let a=-BL+.5*S+1.55*S;a<BL-1.4*S;a+=1.55*S)sidePanel(g,sideB,a-.06*S,a+.06*S,1.95*S,3.25*S,'#E9EDF2');
      sidePanel(g,sideB,-BL+.6*S,BL-5.2*S,2.85*S,3.15*S,'rgba(255,255,255,.18)'); // glass reflection
      if(sideB>0)sidePanel(g,sideB,BL-1.15*S,BL-.35*S,LIFT+.1,3.2*S,'#22344B',{stroke:'#E9EDF2','stroke-width':.4}); // front door
    }
    if(vis.includes('front')){
      endPanel(g,BL+.02,-BW+.35,BW-.35,1.7*S,3.3*S,'#132235');        // windshield
      endPanel(g,BL+.02,-BW+.4,BW-.4,3.35*S,3.6*S,'#FFB547');         // destination sign
      endPanel(g,BL+.02,-BW+.3,-BW+.9,.85*S,1.1*S,'#FFF6D6');endPanel(g,BL+.02,BW-.9,BW-.3,.85*S,1.1*S,'#FFF6D6'); // headlights
    }
    if(vis.includes('back')){
      endPanel(g,-BL-.02,-BW+.5,BW-.5,2.3*S,3.2*S,'#16263A');
      endPanel(g,-BL-.02,-BW+.25,-BW+.7,1.0*S,2.0*S,'#E4002B');endPanel(g,-BL-.02,BW-.7,BW-.25,1.0*S,2.0*S,'#E4002B');
    }
    // roof: AC pod + escape hatches
    box(g,-1.6*S,1.4*S,-BW+.55*S,BW-.55*S,BH,BH+.32*S,'#E2E7EE',{top:'#F7F9FB'});
    [[-4.3*S],[3.4*S]].forEach(([a])=>poly(g,[W(a-.45*S,-.4*S,BH+.01),W(a+.45*S,-.4*S,BH+.01),W(a+.45*S,.4*S,BH+.01),W(a-.45*S,.4*S,BH+.01)],'#D3DAE3'));
  }

  /* =====================================================================
     STATIC CAMERA — fit the whole loop once; on wide screens the city fills
     the section and the route sits right of the text.
     ===================================================================== */
  let bs=1;
  function view(){
    const r=host.getBoundingClientRect(),ar=(r.width||1)/(r.height||1),wide=r.width>900;
    const pts=RP.map(p=>P(p[0],p[1],0)),xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
    const rw=Math.max(...xs)-Math.min(...xs),rh=Math.max(...ys)-Math.min(...ys);
    let w=rw*(wide?1.62:1.2),h=rh*(wide?1.3:1.3);if(w/h>ar)h=w/ar;else w=h*ar;
    const cx=(Math.max(...xs)+Math.min(...xs))/2-(wide?w*.13:0),cy=(Math.max(...ys)+Math.min(...ys))/2-(wide?h*.03:0);
    svg.setAttribute('viewBox',`${(cx-w/2).toFixed(1)} ${(cy-h/2).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`);
    K=Math.max(w/(r.width||1),h/(r.height||1));
    fixed.forEach(f=>f.g.setAttribute('transform',`translate(${f.x} ${f.y}) scale(${K})`));
    bs=Math.max(1,(wide?46:30)*K/(2*BL*C*1.15)); // coach ≈ 46px long on screen (30px on phones)
    cache.clear();if(busNode)busNode.innerHTML='';cur=-1;
  }

  /* ---------- Coach: one cached drawing per heading (16 steps) ---------- */
  const cache=new Map();let cur=-1;
  function variant(i){
    if(cache.has(i))return cache.get(i);
    const t=i/16*Math.PI*2,g=document.createElementNS(NS,'g');
    drawBusAt(g,0,0,Math.cos(t),Math.sin(t));
    g.setAttribute('transform',`scale(${bs.toFixed(3)})`);
    cache.set(i,g);return g;
  }
  function placeBus(d){
    const p=pos(d),a=pos(d-9),b=pos(d+9);
    const t=Math.atan2(b[1]-a[1],b[0]-a[0]),i=((Math.round(t/(Math.PI*2)*16)%16)+16)%16;
    if(i!==cur){cur=i;busNode.replaceChildren(variant(i));}
    const q=P(p[0],p[1],0);
    busNode.setAttribute('transform',`translate(${q[0].toFixed(2)} ${q[1].toFixed(2)})`);
    // keep the coach in the building draw order so nearer buildings cover it
    const L=BL*bs+2,Wd=BW*bs+2,me={bb:[p[0]-L,p[1]-L,p[0]+L,p[1]+L],z0:0,z1:BH*bs};
    if(Math.abs(b[0]-a[0])>Math.abs(b[1]-a[1]))me.bb=[p[0]-L,p[1]-Wd,p[0]+L,p[1]+Wd];else me.bb=[p[0]-Wd,p[1]-L,p[0]+Wd,p[1]+L];
    let slot=sorted.length;for(let k=0;k<sorted.length;k++){if(order(me,sorted[k])<0){slot=k;break;}}
    if(slot!==busSlot||!busNode.parentNode){busSlot=slot;gB.insertBefore(busNode,slot<sorted.length?sorted[slot].node:null);}
  }

  /* ---------- Drive (paused when the map is off screen) ---------- */
  let dist=0,pause=0,lastStop=-1,prev=0,since=9,visible=true,running=false,fc=0;
  const SPEED=55;
  function tick(now){
    if(!visible||document.hidden){running=false;return;}
    const dt=Math.min(.05,(now-(prev||now))/1000);prev=now;
    if(pause>0)pause-=dt;
    else{
      since+=dt;const before=dist;dist+=SPEED*dt*Math.min(1,.25+since/1.6);
      for(let i=0;i<STOPS.length;i++){const sd=i===0?total:STOPS[i].d;if(before<sd&&dist>=sd&&lastStop!==i){dist=sd;pause=2.2;since=0;lastStop=i;break;}}
      if(dist>=total)dist-=total;
    }
    if(pause<=0||fc++%10===0)placeBus(dist);
    requestAnimationFrame(tick);
  }
  const go=()=>{if(reduce||running||!visible||document.hidden)return;running=true;prev=0;requestAnimationFrame(tick);};
  if('IntersectionObserver' in window)new IntersectionObserver(es=>{visible=es[0].isIntersecting;go();},{rootMargin:'100px'}).observe(host);
  document.addEventListener('visibilitychange',go);
  let rz,lastWH='';const refit=()=>{const r=host.getBoundingClientRect(),k=Math.round(r.width)+'x'+Math.round(r.height);if(k===lastWH)return;lastWH=k;clearTimeout(rz);rz=setTimeout(()=>{view();placeBus(dist);},60);};
  if('ResizeObserver' in window)new ResizeObserver(refit).observe(host);else addEventListener('resize',refit);

  /* ---------- Build once ---------- */
  buildFallback();setupRoute();render();view();placeBus(0);go();
};
document.querySelectorAll('#tourMap,[data-gbmap]').forEach(run);
})();
